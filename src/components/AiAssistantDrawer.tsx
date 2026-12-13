import React, { useState, useRef, useEffect } from 'react';
import { X, Sparkles, Send, Trash2, AlertCircle } from 'lucide-react';
import type { AiQuotaStatus, CaseRecord, TeamMember } from '../types/case';
import {
  AiRequestError,
  getAiLimitNotice,
  isAiExhausted,
  postAiJson,
} from '../utils/aiClient';

interface AiAssistantDrawerProps {
  open: boolean;
  onClose: () => void;
  cases: CaseRecord[];
  teamRoster: TeamMember[];
  activeUser: TeamMember;
  aiQuota: AiQuotaStatus | null;
  onQuotaUpdate: (quota: AiQuotaStatus) => void;
  onSelectCase: (caseId: string) => void;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  isError?: boolean;
}

const STARTER_PROMPTS = [
  'Summarize all escalated or pending approval cases.',
  'Which platform has the most unresolved complaints right now?',
  "Draft a weekly status update for Tariq based on Jan's active caseload.",
];

export const AiAssistantDrawer: React.FC<AiAssistantDrawerProps> = ({
  open,
  onClose,
  cases,
  teamRoster,
  activeUser,
  aiQuota,
  onQuotaUpdate,
  onSelectCase,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  const aiExhausted = isAiExhausted(aiQuota);
  const limitNotice = getAiLimitNotice(aiQuota);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  if (!open) return null;

  const sendQuery = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || loading || aiExhausted) return;

    const userMsg: ChatMessage = {
      id: `m-${Date.now()}-u`,
      role: 'user',
      text: trimmed,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const data = await postAiJson<{ answer: string; quota?: AiQuotaStatus }>(
        '/api/ai/assistant',
        {
          question: trimmed,
          cases,
          teamRoster,
          activeUser,
          history: nextHistory.filter((m) => !m.isError),
        }
      );
      if (data.quota) onQuotaUpdate(data.quota);

      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}-a`,
          role: 'assistant',
          text: data.answer,
        },
      ]);
    } catch (err) {
      if (err instanceof AiRequestError && err.quota) {
        onQuotaUpdate(err.quota);
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}-e`,
          role: 'assistant',
          text:
            err instanceof Error
              ? err.message
              : 'Unable to connect to Gemini AI service.',
          isError: true,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  // Make Case IDs clickable inside assistant replies
  const renderTextWithCaseLinks = (text: string) => {
    const caseIdRegex = /\b((?:UR|CR)-\d{4}-\d{4})\b/g;
    const parts = text.split(caseIdRegex);
    return parts.map((part, idx) => {
      if (/^(?:UR|CR)-\d{4}-\d{4}$/.test(part)) {
        const exists = cases.some((c) => c.id === part);
        if (exists) {
          return (
            <button
              key={idx}
              type="button"
              onClick={() => {
                onSelectCase(part);
                onClose();
              }}
              className="mx-0.5 font-mono font-semibold text-indigo-700 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-900"
            >
              {part}
            </button>
          );
        }
      }
      return <React.Fragment key={idx}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35">
      <div className="fixed inset-0" onClick={onClose} />
      <aside
        className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-white shadow-2xl"
        aria-label="AI Case Assistant"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            <div>
              <h2 className="font-display text-sm font-semibold text-slate-900">
                AI Case Assistant
              </h2>
              <p className="text-[11px] text-slate-500">
                Live context: <span className="font-mono tabular-nums">{cases.length}</span>{' '}
                cases
                {aiQuota && aiQuota.configured && (
                  <>
                    {' · '}
                    <span className="font-mono tabular-nums">
                      {aiQuota.remainingVisitor}/{aiQuota.visitorLimit}
                    </span>{' '}
                    demo requests left
                  </>
                )}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => setMessages([])}
                className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                title="Clear conversation"
                aria-label="Clear conversation"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close AI assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Limit / Missing-Key Banner */}
        {limitNotice && (
          <div className="border-b border-amber-200 bg-amber-50 px-5 py-3 text-xs text-amber-900">
            <div className="flex items-start gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
              <p className="leading-relaxed break-words">{limitNotice}</p>
            </div>
          </div>
        )}

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600 leading-relaxed">
                Ask operational questions across the entire FreePeople docket. Click any
                cited Case ID in a response to jump straight to its record.
              </div>

              <div className="space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Suggested Operational Prompts
                </div>
                {STARTER_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    disabled={loading || aiExhausted}
                    onClick={() => sendQuery(prompt)}
                    className="block w-full rounded-md border border-slate-200 bg-white px-3.5 py-2.5 text-left text-xs font-medium text-slate-800 transition-colors hover:border-slate-300 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-lg px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-line break-words overflow-hidden ${
                    msg.role === 'user'
                      ? 'bg-slate-900 text-white'
                      : msg.isError
                        ? 'border border-rose-200 bg-rose-50 text-rose-800'
                        : 'border border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  {msg.isError && (
                    <div className="mb-1 flex items-center gap-1.5 font-semibold text-rose-900">
                      <AlertCircle className="h-3.5 w-3.5" />
                      <span>Gemini API Error</span>
                    </div>
                  )}
                  {msg.role === 'assistant' && !msg.isError
                    ? renderTextWithCaseLinks(msg.text)
                    : msg.text}
                </div>
              </div>
            ))
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-500">
                Analyzing live case docket...
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendQuery(input);
          }}
          className="border-t border-slate-200 p-4 shrink-0"
        >
          <div className="flex items-end gap-2">
            <textarea
              rows={2}
              value={input}
              disabled={aiExhausted}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendQuery(input);
                }
              }}
              placeholder={
                aiExhausted
                  ? 'Demo AI limit reached — manual case operations remain active.'
                  : 'Ask about escalated cases, platform trends, or team caseloads...'
              }
              className="flex-1 resize-none rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none disabled:cursor-not-allowed disabled:bg-slate-50"
            />
            <button
              type="submit"
              disabled={!input.trim() || loading || aiExhausted}
              className="inline-flex h-9 w-9 items-center justify-center rounded-md bg-slate-900 text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40 shrink-0"
              aria-label="Send message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
};
