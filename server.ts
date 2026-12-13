import "dotenv/config";
import express from "express";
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

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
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
    // Retry once with gemini-3.5-flash-lite (separate free-tier quota bucket)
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

  // Attempt to unwrap GoogleGenAI JSON error payload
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
        "Gemini API key is invalid or lacks permission. Please verify your key in Settings > Secrets.",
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
      message: `Gemini API free-tier quota exceeded for this key.${retryHint} To increase your quota, select a billing-enabled API key in Settings > Secrets.`,
    };
  }

  // Strip overly long URLs or noisy trace text if present
  const cleanLine = parsedMessage.split("\n")[0].trim();
  return {
    status: parsedCode && parsedCode >= 400 && parsedCode < 600 ? parsedCode : 500,
    message: cleanLine || "Failed to reach Gemini API.",
  };
}

function handleAiError(res: express.Response, err: unknown) {
  const { status, message } = extractReadableError(err);
  res.status(status).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // 1. Dynamic Case Summary
  app.post("/api/ai/summarize", async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: "Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to generate AI summaries.",
        code: "API_KEY_MISSING",
      });
      return;
    }

    const { caseRecord, assignedWorkerName } = req.body ?? {};
    if (!caseRecord || typeof caseRecord !== "object") {
      res.status(400).json({ error: "Missing caseRecord in request body." });
      return;
    }

    try {
      const response = await generateWithFallback(ai, {
        contents: `Case Context:\n${JSON.stringify({ ...caseRecord, assignedWorkerName }, null, 2)}`,
        config: {
          systemInstruction:
            "You are a senior digital user-rights case analyst at FreePeople. Produce a crisp, objective 2-3 sentence legal/operations brief covering: (1) the core platform suspension or moderation dispute, (2) current procedural posture including any evidence or admin review status, and (3) the concrete recommended next action. Use plain prose with no markdown headings or bullet points.",
        },
      });

      const summary = (response.text ?? "").trim();
      if (!summary) {
        res.status(502).json({ error: "Model returned an empty summary." });
        return;
      }
      res.json({ summary });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 2. Outreach Email Drafting (Request Evidence or Contact Platform)
  app.post("/api/ai/draft-outreach", async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: "Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to generate AI outreach drafts.",
        code: "API_KEY_MISSING",
      });
      return;
    }

    const { caseRecord, mode, tone, senderName, senderRole } = req.body ?? {};
    if (!caseRecord || !mode || !tone) {
      res.status(400).json({ error: "Missing required fields: caseRecord, mode, and tone." });
      return;
    }

    const purpose =
      mode === "request_evidence"
        ? `Draft an email to the complainant (${caseRecord.complainantName}) requesting specific supporting documentation, screenshots, appeal confirmation numbers, or account ownership proof needed to advance their ${caseRecord.platform} dispute.`
        : `Draft a formal user-rights mediation and escalation notice to ${caseRecord.platform} Trust & Safety regarding case ${caseRecord.id} on behalf of complainant ${caseRecord.complainantName}, summarizing the moderation/suspension dispute and requesting an expedited human review.`;

    try {
      const response = await generateWithFallback(ai, {
        contents: `${purpose}\n\nRequested Tone: ${tone}\nSender: ${senderName || "FreePeople Case Team"} (${senderRole || "Case Worker"})\n\nCase Record:\n${JSON.stringify(caseRecord, null, 2)}`,
        config: {
          systemInstruction:
            "You draft clear, accurate operational correspondence for FreePeople, a digital user-rights advocacy organization. Return valid JSON with 'subject' and 'body'. Keep the email concise, actionable, and faithful only to facts present in the case record.",
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              subject: {
                type: Type.STRING,
                description: "Concise email subject line referencing the Case ID and platform.",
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
        res.status(502).json({ error: "Model returned an incomplete email draft." });
        return;
      }
      res.json({ subject: parsed.subject, body: parsed.body });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  // 3. Global AI Case Assistant
  app.post("/api/ai/assistant", async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: "Gemini API key is not configured. Add GEMINI_API_KEY in Settings > Secrets to use the AI Case Assistant.",
        code: "API_KEY_MISSING",
      });
      return;
    }

    const { question, cases, teamRoster, activeUser, history } = req.body ?? {};
    if (!question || !Array.isArray(cases)) {
      res.status(400).json({ error: "Missing question or cases context." });
      return;
    }

    const conversationHistory = Array.isArray(history)
      ? history
          .slice(-6)
          .map((m: { role?: string; text?: string }) => `${m.role === "user" ? "User" : "Assistant"}: ${m.text ?? ""}`)
          .join("\n")
      : "";

    try {
      const response = await generateWithFallback(ai, {
        contents: `Active Operator: ${activeUser?.name ?? "Staff"} (${activeUser?.role ?? "Case Worker"})\n\nTeam Roster:\n${JSON.stringify(teamRoster ?? [], null, 2)}\n\nLive Cases Dataset (${cases.length} total):\n${JSON.stringify(cases, null, 2)}\n\n${conversationHistory ? `Recent Conversation:\n${conversationHistory}\n\n` : ""}Current Question: ${question}`,
        config: {
          systemInstruction:
            "You are the FreePeople Internal Operations AI Assistant. Answer operational questions strictly using the live cases dataset and team roster provided. Cite specific Case IDs (e.g., UR-2026-0014), complainant names, platforms, statuses, and assigned workers accurately. Be concise, structured, and actionable for legal/ops staff.",
        },
      });

      const answer = (response.text ?? "").trim();
      if (!answer) {
        res.status(502).json({ error: "Model returned an empty response." });
        return;
      }
      res.json({ answer });
    } catch (err) {
      handleAiError(res, err);
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`FreePeople server listening on http://localhost:${PORT}`);
  });
}

startServer();
