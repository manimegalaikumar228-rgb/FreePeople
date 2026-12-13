import "dotenv/config";
import crypto from "crypto";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import {
  GoogleGenAI,
  ThinkingLevel,
  Type,
  type GenerateContentParameters,
  type GenerateContentResponse,
} from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const PRIMARY_MODEL = "gemini-4-hydrogen";
const FALLBACK_MODEL = "gemini-3.5-flash-lite";

const VISITOR_LIMIT = Math.max(1, Number(process.env.AI_VISITOR_LIMIT || 3));
const DAILY_LIMIT = Math.max(1, Number(process.env.AI_DAILY_LIMIT || 25));
const VISITOR_COOKIE_NAME = "fp_demo_vid";

interface QuotaSnapshot {
  configured: boolean;
  remainingVisitor: number;
  visitorLimit: number;
  remainingDaily: number;
  dailyLimit: number;
  exhaustedReason: "none" | "api_key_missing" | "visitor_limit" | "daily_limit";
}

// In-memory showcase rate-limit store (resets automatically per UTC day)
let currentUtcDay = new Date().toISOString().slice(0, 10);
let dailyUsed = 0;
const visitorCounts = new Map<string, number>();
const ipCounts = new Map<string, number>();

function resetDailyCountersIfNeeded() {
  const today = new Date().toISOString().slice(0, 10);
  if (today !== currentUtcDay) {
    currentUtcDay = today;
    dailyUsed = 0;
    visitorCounts.clear();
    ipCounts.clear();
  }
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const result: Record<string, string> = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

function getNormalizedIp(req: express.Request): string {
  const raw = req.ip || req.socket.remoteAddress || "unknown";
  return raw.replace(/^::ffff:/, "");
}

function ensureVisitorIdentity(
  req: express.Request,
  res: express.Response
): { cookieId: string; ip: string } {
  const cookies = parseCookies(req.headers.cookie);
  let cookieId = cookies[VISITOR_COOKIE_NAME];
  if (!cookieId || cookieId.length > 64) {
    cookieId = crypto.randomUUID();
    res.cookie(VISITOR_COOKIE_NAME, cookieId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      maxAge: 24 * 60 * 60 * 1000,
      path: "/",
    });
  }
  return { cookieId, ip: getNormalizedIp(req) };
}

function resolveApiKey(): string | null {
  const raw = process.env.GEMINI_API_KEY || process.env.GOOGLE_API_KEY || "";
  const cleaned = raw.trim().replace(/^['"]|['"]$/g, "");
  if (!cleaned || cleaned === "MY_GEMINI_API_KEY") {
    return null;
  }
  return cleaned;
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = resolveApiKey();
  if (!apiKey) {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function getQuotaSnapshot(cookieId: string, ip: string): QuotaSnapshot {
  resetDailyCountersIfNeeded();
  const configured = resolveApiKey() !== null;
  const usedByCookie = visitorCounts.get(cookieId) ?? 0;
  const usedByIp = ipCounts.get(ip) ?? 0;
  const visitorUsed = Math.max(usedByCookie, usedByIp);

  const remainingVisitor = Math.max(0, VISITOR_LIMIT - visitorUsed);
  const remainingDaily = Math.max(0, DAILY_LIMIT - dailyUsed);

  let exhaustedReason: QuotaSnapshot["exhaustedReason"] = "none";
  if (!configured) {
    exhaustedReason = "api_key_missing";
  } else if (remainingDaily <= 0) {
    exhaustedReason = "daily_limit";
  } else if (remainingVisitor <= 0) {
    exhaustedReason = "visitor_limit";
  }

  return {
    configured,
    remainingVisitor,
    visitorLimit: VISITOR_LIMIT,
    remainingDaily,
    dailyLimit: DAILY_LIMIT,
    exhaustedReason,
  };
}

function consumeQuota(cookieId: string, ip: string): QuotaSnapshot {
  resetDailyCountersIfNeeded();
  dailyUsed += 1;
  visitorCounts.set(cookieId, (visitorCounts.get(cookieId) ?? 0) + 1);
  ipCounts.set(ip, (ipCounts.get(ip) ?? 0) + 1);
  return getQuotaSnapshot(cookieId, ip);
}

function isQuotaError(err: unknown): boolean {
  const raw = err instanceof Error ? err.message : String(err ?? "");
  return raw.includes("RESOURCE_EXHAUSTED") || raw.includes('"code":429');
}

async function generateWithFallback(
  ai: GoogleGenAI,
  params: Omit<GenerateContentParameters, "model">
): Promise<GenerateContentResponse> {
  try {
    return await ai.models.generateContent({
      ...params,
      model: PRIMARY_MODEL,
      config: {
        ...params.config,
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });
  } catch (err) {
    if (!isQuotaError(err)) {
      throw err;
    }
    return await ai.models.generateContent({
      ...params,
      model: FALLBACK_MODEL,
      config: {
        ...params.config,
        thinkingConfig: { thinkingLevel: ThinkingLevel.MINIMAL },
      },
    });
  }
}

function extractReadableError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : "Failed to reach Gemini API.";

  let parsedMessage = raw;
  let parsedCode: number | undefined;
  let parsedStatus: string | undefined;

  const jsonStart = raw.indexOf("{");
  if (jsonStart !== -1) {
    try {
      const obj = JSON.parse(raw.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (obj?.error) {
        parsedCode = obj.error.code;
        parsedStatus = obj.error.status;
        if (obj.error.message) {
          parsedMessage = obj.error.message;
        }
      }
    } catch {
      // Keep raw string if not valid JSON
    }
  }

  if (
    parsedCode === 403 ||
    raw.includes("API_KEY_INVALID") ||
    raw.includes("PERMISSION_DENIED")
  ) {
    return {
      status: 403,
      message:
        "Gemini API key was rejected or lacks permission. Check GEMINI_API_KEY in your server environment (ensure no HTTP referrer restriction is set on a server key).",
    };
  }

  if (
    parsedCode === 429 ||
    parsedStatus === "RESOURCE_EXHAUSTED" ||
    raw.includes("RESOURCE_EXHAUSTED")
  ) {
    const retryMatch = parsedMessage.match(/Please retry in ([^.\n]+)/i);
    const retryHint = retryMatch ? ` Retry available in ${retryMatch[1].trim()}.` : "";
    return {
      status: 429,
      message: `Upstream Gemini API quota exceeded.${retryHint} Verify billing/quota for GEMINI_API_KEY in Settings > Secrets.`,
    };
  }

  const cleanLine = parsedMessage.split("\n")[0].trim();
  return {
    status: parsedCode && parsedCode >= 400 && parsedCode < 600 ? parsedCode : 500,
    message: cleanLine || "Failed to reach Gemini API.",
  };
}

function handleAiError(
  res: express.Response,
  err: unknown,
  quota: QuotaSnapshot
) {
  const { status, message } = extractReadableError(err);
  res.status(status).json({ error: message, quota });
}

// Compact single case object for token efficiency
function compactCase(c: Record<string, unknown>) {
  const comments = Array.isArray(c.comments) ? c.comments.slice(-8) : [];
  return {
    id: c.id,
    complainantName: c.complainantName,
    platform: c.platform,
    accountStatus: c.accountStatus,
    requestDate: c.requestDate,
    status: c.status,
    isEscalated: c.isEscalated,
    assignedToId: c.assignedToId,
    evidenceFileName: c.evidenceFileName,
    complaintDetails:
      typeof c.complaintDetails === "string"
        ? c.complaintDetails.slice(0, 700)
        : "",
    adminReviewNote: c.adminReviewNote,
    mediatorDecision: c.mediatorDecision,
    comments: comments.map((cm: Record<string, unknown>) => ({
      author: cm.authorName,
      role: cm.authorRole,
      type: cm.type,
      text: typeof cm.text === "string" ? cm.text.slice(0, 240) : "",
    })),
  };
}

async function startServer() {
  const app = express();
  app.set("trust proxy", 1);
  app.use(express.json({ limit: "1mb" }));

  // 0. Safe AI Availability & Demo Quota Status
  app.get("/api/ai/status", (req, res) => {
    const { cookieId, ip } = ensureVisitorIdentity(req, res);
    const quota = getQuotaSnapshot(cookieId, ip);
    res.json(quota);
  });

  function guardAiRequest(
    req: express.Request,
    res: express.Response
  ): { ai: GoogleGenAI; cookieId: string; ip: string } | null {
    const { cookieId, ip } = ensureVisitorIdentity(req, res);
    const quota = getQuotaSnapshot(cookieId, ip);

    if (!quota.configured) {
      res.status(503).json({
        error:
          "Gemini API key is not configured on the server. Set GEMINI_API_KEY in your environment variables to enable AI features.",
        code: "API_KEY_MISSING",
        quota,
      });
      return null;
    }

    if (quota.remainingDaily <= 0) {
      res.status(429).json({
        error: `Daily demo AI credit cap (${DAILY_LIMIT}/day) has been reached. Manual case workflows remain active.`,
        code: "DEMO_LIMIT_REACHED",
        quota,
      });
      return null;
    }

    if (quota.remainingVisitor <= 0) {
      res.status(429).json({
        error: `Showcase visitor limit (${VISITOR_LIMIT} AI requests) reached. Manual case workflows remain active.`,
        code: "DEMO_LIMIT_REACHED",
        quota,
      });
      return null;
    }

    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error:
          "Gemini API key is not configured on the server. Set GEMINI_API_KEY in your environment variables to enable AI features.",
        code: "API_KEY_MISSING",
        quota,
      });
      return null;
    }

    return { ai, cookieId, ip };
  }

  // 1. Dynamic Case Summary
  app.post("/api/ai/summarize", async (req, res) => {
    const ctx = guardAiRequest(req, res);
    if (!ctx) return;

    const { caseRecord, assignedWorkerName } = req.body ?? {};
    if (!caseRecord || typeof caseRecord !== "object") {
      res.status(400).json({ error: "Missing caseRecord in request body." });
      return;
    }

    try {
      const compact = {
        ...compactCase(caseRecord as Record<string, unknown>),
        assignedWorkerName,
      };
      const response = await generateWithFallback(ctx.ai, {
        contents: `Case:${JSON.stringify(compact)}`,
        config: {
          systemInstruction:
            "You are a senior digital user-rights case analyst at FreePeople. Produce a crisp, objective 2-3 sentence legal/operations brief covering: (1) the core platform suspension or moderation dispute, (2) current procedural posture including any evidence or admin review status, and (3) the concrete recommended next action. Use plain prose with no markdown headings or bullet points.",
        },
      });

      const summary = (response.text ?? "").trim();
      if (!summary) {
        const quota = getQuotaSnapshot(ctx.cookieId, ctx.ip);
        res.status(502).json({ error: "Model returned an empty summary.", quota });
        return;
      }

      const quota = consumeQuota(ctx.cookieId, ctx.ip);
      res.json({ summary, quota });
    } catch (err) {
      handleAiError(res, err, getQuotaSnapshot(ctx.cookieId, ctx.ip));
    }
  });

  // 2. Outreach Email Drafting (Request Evidence or Contact Platform)
  app.post("/api/ai/draft-outreach", async (req, res) => {
    const ctx = guardAiRequest(req, res);
    if (!ctx) return;

    const { caseRecord, mode, tone, senderName, senderRole } = req.body ?? {};
    if (!caseRecord || !mode || !tone) {
      res
        .status(400)
        .json({ error: "Missing required fields: caseRecord, mode, and tone." });
      return;
    }

    const purpose =
      mode === "request_evidence"
        ? `Draft an email to complainant ${caseRecord.complainantName} requesting specific supporting documentation, screenshots, appeal confirmation numbers, or account ownership proof needed to advance their ${caseRecord.platform} dispute.`
        : `Draft a formal user-rights mediation and escalation notice to ${caseRecord.platform} Trust & Safety regarding case ${caseRecord.id} on behalf of complainant ${caseRecord.complainantName}, summarizing the moderation/suspension dispute and requesting expedited human review.`;

    try {
      const compact = compactCase(caseRecord as Record<string, unknown>);
      const response = await generateWithFallback(ctx.ai, {
        contents: `${purpose}\nTone:${tone}\nSender:${senderName || "FreePeople Case Team"} (${senderRole || "Case Worker"})\nCase:${JSON.stringify(compact)}`,
        config: {
          systemInstruction:
            "You draft clear, concise operational correspondence for FreePeople, a digital user-rights advocacy organization. Return valid JSON with 'subject' and 'body'. Keep the email actionable and faithful only to facts in the case record.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: {
                type: Type.STRING,
                description: "Concise email subject line referencing Case ID and platform.",
              },
              body: {
                type: Type.STRING,
                description: "Complete plain-text email body ready to edit and send.",
              },
            },
            required: ["subject", "body"],
          },
        },
      });

      const raw = (response.text ?? "{}").trim();
      const parsed = JSON.parse(raw) as { subject?: string; body?: string };
      if (!parsed.subject || !parsed.body) {
        const quota = getQuotaSnapshot(ctx.cookieId, ctx.ip);
        res
          .status(502)
          .json({ error: "Model returned an incomplete email draft.", quota });
        return;
      }

      const quota = consumeQuota(ctx.cookieId, ctx.ip);
      res.json({ subject: parsed.subject, body: parsed.body, quota });
    } catch (err) {
      handleAiError(res, err, getQuotaSnapshot(ctx.cookieId, ctx.ip));
    }
  });

  // 3. Global AI Case Assistant (Token-Compacted Docket)
  app.post("/api/ai/assistant", async (req, res) => {
    const ctx = guardAiRequest(req, res);
    if (!ctx) return;

    const { question, cases, teamRoster, activeUser, history } = req.body ?? {};
    if (!question || typeof question !== "string" || !Array.isArray(cases)) {
      res.status(400).json({ error: "Missing question or cases context." });
      return;
    }

    const boundedQuestion = question.trim().slice(0, 600);
    const workerMap = new Map<string, string>();
    if (Array.isArray(teamRoster)) {
      for (const m of teamRoster) {
        if (m && typeof m.id === "string" && typeof m.name === "string") {
          workerMap.set(m.id, `${m.name} (${m.role ?? "Staff"})`);
        }
      }
    }

    // Compact docket payload to cut input token usage significantly
    const compactCases = cases.map((c: Record<string, unknown>) => ({
      id: c.id,
      complainant: c.complainantName,
      platform: c.platform,
      status: c.status,
      escalated: Boolean(c.isEscalated),
      date: c.requestDate,
      assigned:
        typeof c.assignedToId === "string"
          ? workerMap.get(c.assignedToId) ?? c.assignedToId
          : "Unassigned",
      summary:
        typeof c.complaintDetails === "string"
          ? c.complaintDetails.slice(0, 220)
          : "",
      decision: (c.mediatorDecision as Record<string, unknown> | undefined)?.outcome,
      adminNote: c.adminReviewNote,
      notesCount: Array.isArray(c.comments) ? c.comments.length : 0,
    }));

    const conversationHistory = Array.isArray(history)
      ? history
          .slice(-4)
          .map(
            (m: { role?: string; text?: string }) =>
              `${m.role === "user" ? "U" : "A"}:${(m.text ?? "").slice(0, 300)}`
          )
          .join("\n")
      : "";

    try {
      const response = await generateWithFallback(ctx.ai, {
        contents: `Operator:${activeUser?.name ?? "Staff"} (${activeUser?.role ?? "Case Worker"})\nCases(${compactCases.length}):${JSON.stringify(compactCases)}\n${conversationHistory ? `History:\n${conversationHistory}\n` : ""}Q:${boundedQuestion}`,
        config: {
          systemInstruction:
            "You are the FreePeople Internal Operations AI Assistant. Answer operational questions strictly using the live cases dataset provided. Cite specific Case IDs (e.g., UR-2026-0014), complainant names, platforms, statuses, and assigned workers accurately. Keep answers concise and actionable.",
        },
      });

      const answer = (response.text ?? "").trim();
      if (!answer) {
        const quota = getQuotaSnapshot(ctx.cookieId, ctx.ip);
        res.status(502).json({ error: "Model returned an empty response.", quota });
        return;
      }

      const quota = consumeQuota(ctx.cookieId, ctx.ip);
      res.json({ answer, quota });
    } catch (err) {
      handleAiError(res, err, getQuotaSnapshot(ctx.cookieId, ctx.ip));
    }
  });

  const distDir = path.resolve(__dirname, "dist");
  const isProd = process.env.NODE_ENV === "production";

  if (!isProd) {
    try {
      const { createServer: createViteServer } = await import("vite");
      const vite = await createViteServer({
        server: { middlewareMode: true },
        appType: "spa",
      });
      app.use(vite.middlewares);
    } catch {
      if (fs.existsSync(distDir)) {
        app.use(express.static(distDir));
        app.get("/{*path}", (_req, res) => {
          res.sendFile(path.join(distDir, "index.html"));
        });
      }
    }
  } else {
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(
      `FreePeople server listening on http://localhost:${PORT} (AI key: ${resolveApiKey() ? "configured" : "missing"})`
    );
  });
}

startServer();
