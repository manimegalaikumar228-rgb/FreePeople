import React, { useState, useEffect, useCallback } from 'react';
import { X, RefreshCw, Send, Sparkles, AlertCircle } from 'lucide-react';
import type {
  AiQuotaStatus,
  CaseRecord,
  OutreachTone,
  TeamMember,
} from '../types/case';
import { PLATFORM_CONTACT_EMAILS } from '../types/case';
import {
  AiRequestError,
  getAiLimitNotice,
  isAiExhausted,
  postAiJson,
} from '../utils/aiClient';

interface OutreachModalProps {
  open: boolean;
  mode: 'request_evidence' | 'contact_platform';
  caseRecord: CaseRecord;
  activeUser: TeamMember;
  aiQuota: AiQuotaStatus | null;
  onQuotaUpdate: (quota: AiQuotaStatus) => void;
  onClose: () => void;
  onSend: (payload: {
    to: string;
    subject: string;
    body: string;
    mode: 'request_evidence' | 'contact_platform';
  }) => void;
}

const TONES: OutreachTone[] = [
  'Formal Legal',
  'Urgent Escalation',
  'Empathetic Complainant Support',
];

export const OutreachModal: React.FC<OutreachModalProps> = ({
  open,
  mode,
  caseRecord,
  activeUser,
  aiQuota,
  onQuotaUpdate,
  onClose,
  onSend,
}) => {
  const defaultTone: OutreachTone =
    mode === 'request_evidence' ? 'Empathetic Complainant Support' : 'Formal Legal';

  const defaultTo =
    mode === 'request_evidence'
      ? caseRecord.complainantEmail
      : PLATFORM_CONTACT_EMAILS[caseRecord.platform];

  const [to, setTo] = useState(defaultTo);
  const [tone, setTone] = useState<OutreachTone>(defaultTone);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const aiExhausted = isAiExhausted(aiQuota);
  const limitNotice = getAiLimitNotice(aiQuota);

  const generateDraft = useCallback(
    async (selectedTone: OutreachTone) => {
      setLoading(true);
      setError(null);
      try {
        const data = await postAiJson<{
          subject: string;
          body: string;
          quota?: AiQuotaStatus;
        }>('/api/ai/draft-outreach', {
          caseRecord,
          mode,
          tone: selectedTone,
          senderName: activeUser.name,
          senderRole: activeUser.role,
        });
        if (data.quota) onQuotaUpdate(data.quota);
        setSubject(data.subject ?? '');
        setBody(data.body ?? '');
      } catch (err) {
        if (err instanceof AiRequestError && err.quota) {
          onQuotaUpdate(err.quota);
        }
        setError(
          err instanceof Error ? err.message : 'Unable to reach Gemini AI service.'
        );
      } finally {
        setLoading(false);
      }
    },
    [caseRecord, mode, activeUser.name, activeUser.role, onQuotaUpdate]
  );

  useEffect(() => {
    if (!open) return;
    const initialTone: OutreachTone =
      mode === 'request_evidence'
        ? 'Empathetic Complainant Support'
        : 'Formal Legal';
    setTo(
      mode === 'request_evidence'
        ? caseRecord.complainantEmail
        : PLATFORM_CONTACT_EMAILS[caseRecord.platform]
    );
    setTone(initialTone);
    setError(null);
    if (aiExhausted) {
      setSubject(
        `[${caseRecord.id}] ${
          mode === 'request_evidence'
            ? `Additional Evidence Request — ${caseRecord.platform}`
            : `User-Rights Review Notice — ${caseRecord.complainantName}`
        }`
      );
      setBody('');
      return;
    }
    setSubject('');
    setBody('');
    generateDraft(initialTone);
  }, [open, mode, caseRecord, aiExhausted, generateDraft]);

  if (!open) return null;

  const handleToneChange = (nextTone: OutreachTone) => {
    setTone(nextTone);
    if (!aiExhausted) {
      generateDraft(nextTone);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!to.trim() || !subject.trim() || !body.trim()) return;
    onSend({
      to: to.trim(),
      subject: subject.trim(),
      body: body.trim(),
      mode,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col rounded-lg border border-slate-200 bg-white shadow-xl">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 shrink-0">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-indigo-600" />
            <h2 className="font-display text-sm font-semibold text-slate-900">
              {mode === 'request_evidence'
                ? `Request Evidence · ${caseRecord.id}`
                : `Contact ${caseRecord.platform} Trust & Safety · ${caseRecord.id}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {limitNotice && (
            <div className="flex items-start gap-2 rounded-md border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-900 overflow-hidden">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" />
              <div className="min-w-0 flex-1 break-words">
                <p className="font-medium leading-relaxed break-words">{limitNotice}</p>
              </div>
            </div>
          )}

          {error && !limitNotice && (
            <div className="flex items-start gap-2 rounded-md border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-800 overflow-hidden">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1 break-words">
                <p className="font-medium leading-relaxed break-words">{error}</p>
                <p className="mt-1 text-[11px] text-rose-700">
                  You can retry generation or compose the subject and message manually below.
                </p>
              </div>
            </div>
          )}

          {/* Tone Selector + Regenerate */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-600 mr-1">Tone:</span>
              {TONES.map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={loading || aiExhausted}
                  onClick={() => handleToneChange(t)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap disabled:cursor-not-allowed disabled:opacity-50 ${
                    tone === t
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <button
              type="button"
              disabled={loading || aiExhausted}
              title={limitNotice ?? undefined}
              onClick={() => generateDraft(tone)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              <span>{loading ? 'Drafting...' : 'Regenerate'}</span>
            </button>
          </div>

          {/* To Field */}
          <div>
            <label
              htmlFor="outreach-to"
              className="block text-xs font-semibold text-slate-700"
            >
              To
            </label>
            <input
              id="outreach-to"
              type="email"
              required
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          {/* Subject Field */}
          <div>
            <label
              htmlFor="outreach-subject"
              className="block text-xs font-semibold text-slate-700"
            >
              Subject
            </label>
            <input
              id="outreach-subject"
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder={loading ? 'Generating subject...' : 'Enter email subject...'}
              className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          {/* Email Body */}
          <div>
            <label
              htmlFor="outreach-body"
              className="block text-xs font-semibold text-slate-700"
            >
              Email Body
            </label>
            <textarea
              id="outreach-body"
              rows={10}
              required
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder={
                loading
                  ? 'Generating tailored correspondence via Gemini...'
                  : 'Write or edit correspondence...'
              }
              className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          {/* Footer Note + Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
            <p className="text-[11px] text-slate-500">
              {mode === 'contact_platform'
                ? 'Logs audit entry and updates status to Platform Response Pending.'
                : 'Logs evidence request in the case audit thread.'}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-md border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={loading || !subject.trim() || !body.trim()}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Log &amp; Send</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
