import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL = "gemini-4-hydrogen";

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

function handleAiError(res: express.Response, err: unknown) {
  const message = err instanceof Error ? err.message : "Failed to reach Gemini API.";
  const status = message.includes("API_KEY_INVALID") || message.includes("PERMISSION_DENIED")
    ? 403
    : message.includes("RESOURCE_EXHAUSTED")
      ? 429
      : 500;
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
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Case Context:\n${JSON.stringify({ ...caseRecord, assignedWorkerName }, null, 2)}`,
        config: {
          systemInstruction:
            "You are a senior digital user-rights case analyst at FreePeople. Produce a crisp, objective 2-3 sentence legal/operations brief covering: (1) the core platform suspension or moderation dispute, (2) current procedural posture including any evidence or admin review status, and (3) the concrete recommended next action. Use plain prose with no markdown headings or bullet points.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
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
      const response = await ai.models.generateContent({
        model: MODEL,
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
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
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
      const response = await ai.models.generateContent({
        model: MODEL,
        contents: `Active Operator: ${activeUser?.name ?? "Staff"} (${activeUser?.role ?? "Case Worker"})\n\nTeam Roster:\n${JSON.stringify(teamRoster ?? [], null, 2)}\n\nLive Cases Dataset (${cases.length} total):\n${JSON.stringify(cases, null, 2)}\n\n${conversationHistory ? `Recent Conversation:\n${conversationHistory}\n\n` : ""}Current Question: ${question}`,
        config: {
          systemInstruction:
            "You are the FreePeople Internal Operations AI Assistant. Answer operational questions strictly using the live cases dataset and team roster provided. Cite specific Case IDs (e.g., UR-2026-0014), complainant names, platforms, statuses, and assigned workers accurately. Be concise, structured, and actionable for legal/ops staff.",
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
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
