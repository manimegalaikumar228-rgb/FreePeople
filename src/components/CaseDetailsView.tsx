import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  UserCheck,
  Mail,
  Send,
  AlertTriangle,
  Pencil,
  CheckCircle2,
  XCircle,
  Sparkles,
  FileText,
  Trash2,
  X,
  RefreshCw,
  MessageSquare,
  ShieldAlert,
} from 'lucide-react';
import type {
  AccountStatus,
  AiQuotaStatus,
  CaseRecord,
  CaseStatus,
  MediatorDecision,
  SnsPlatform,
  TeamMember,
} from '../types/case';
import { ACCOUNT_STATUSES, CASE_STATUSES, PLATFORMS } from '../types/case';
import {
  AiRequestError,
  getAiLimitNotice,
  isAiExhausted,
  postAiJson,
} from '../utils/aiClient';
import {
  EscalatedFlag,
  StatusBadge,
  formatDate,
  formatDateTime,
} from './StatusBadge';

interface CaseDetailsViewProps {
  caseRecord: CaseRecord;
  teamRoster: TeamMember[];
  activeUser: TeamMember;
  aiQuota: AiQuotaStatus | null;
  onQuotaUpdate: (quota: AiQuotaStatus) => void;
  onBack: () => void;
  onReassign: (caseId: string, nextWorkerId: string) => void;
  onOpenOutreach: (mode: 'request_evidence' | 'contact_platform') => void;
  onToggleEscalate: (caseId: string) => void;
  onUpdateCaseData: (caseId: string, updates: Partial<CaseRecord>) => void;
  onDeleteCase: (caseId: string) => void;
  onApproveClosure: (caseId: string) => void;
  onRejectClosure: (caseId: string, rejectionReason: string) => void;
  onSubmitMediatorDecision: (
    caseId: string,
    outcome: MediatorDecision['outcome'],
    notes: string
  ) => void;
  onAddComment: (caseId: string, text: string) => void;
  onSaveAiSummary: (caseId: string, summary: string) => void;
}

export const CaseDetailsView: React.FC<CaseDetailsViewProps> = ({
  caseRecord,
  teamRoster,
  activeUser,
  aiQuota,
  onQuotaUpdate,
  onBack,
  onReassign,
  onOpenOutreach,
  onToggleEscalate,
  onUpdateCaseData,
  onDeleteCase,
  onApproveClosure,
  onRejectClosure,
  onSubmitMediatorDecision,
  onAddComment,
  onSaveAiSummary,
}) => {
  const isAdmin = activeUser.role === 'Admin';
  const assignedWorker = teamRoster.find((m) => m.id === caseRecord.assignedToId);
  const aiExhausted = isAiExhausted(aiQuota);
  const limitNotice = getAiLimitNotice(aiQuota);

  // Modals & local UI state
  const [reassignOpen, setReassignOpen] = useState(false);
  const [selectedWorkerId, setSelectedWorkerId] = useState(caseRecord.assignedToId);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [evidenceOpen, setEvidenceOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Admin inline edit state
  const [isEditing, setIsEditing] = useState(false);
  const [editDraft, setEditDraft] = useState({
    complainantName: caseRecord.complainantName,
    complainantEmail: caseRecord.complainantEmail,
    platform: caseRecord.platform,
    accountStatus: caseRecord.accountStatus,
    requestDate: caseRecord.requestDate,
    complaintDetails: caseRecord.complaintDetails,
    evidenceFileName: caseRecord.evidenceFileName ?? '',
    status: caseRecord.status,
  });

  // Mediator Decision state
  const [outcome, setOutcome] = useState<MediatorDecision['outcome']>(
    caseRecord.mediatorDecision?.outcome ?? 'Overturned'
  );
  const [decisionNotes, setDecisionNotes] = useState(
    caseRecord.mediatorDecision?.notes ?? ''
  );

  // Comment composer state
  const [commentText, setCommentText] = useState('');

  // Gemini AI summary state
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryError, setSummaryError] = useState<string | null>(null);

  useEffect(() => {
    setSelectedWorkerId(caseRecord.assignedToId);
    setOutcome(caseRecord.mediatorDecision?.outcome ?? 'Overturned');
    setDecisionNotes(caseRecord.mediatorDecision?.notes ?? '');
    setIsEditing(false);
    setConfirmDelete(false);
    setSummaryError(null);
    setEditDraft({
      complainantName: caseRecord.complainantName,
      complainantEmail: caseRecord.complainantEmail,
      platform: caseRecord.platform,
      accountStatus: caseRecord.accountStatus,
      requestDate: caseRecord.requestDate,
      complaintDetails: caseRecord.complaintDetails,
      evidenceFileName: caseRecord.evidenceFileName ?? '',
      status: caseRecord.status,
    });
  }, [caseRecord]);

  const handleGenerateSummary = async () => {
    if (aiExhausted) return;
    setSummaryLoading(true);
    setSummaryError(null);
    try {
      const data = await postAiJson<{ summary: string; quota?: AiQuotaStatus }>(
        '/api/ai/summarize',
        {
          caseRecord,
          assignedWorkerName: assignedWorker?.name ?? 'Unassigned',
        }
      );
      if (data.quota) onQuotaUpdate(data.quota);
      onSaveAiSummary(caseRecord.id, data.summary);
    } catch (err) {
      if (err instanceof AiRequestError && err.quota) {
        onQuotaUpdate(err.quota);
      }
      setSummaryError(
        err instanceof Error ? err.message : 'Unable to connect to Gemini AI service.'
      );
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCaseData(caseRecord.id, {
      complainantName: editDraft.complainantName.trim(),
      complainantEmail: editDraft.complainantEmail.trim(),
      platform: editDraft.platform,
      accountStatus: editDraft.accountStatus,
      requestDate: editDraft.requestDate,
      complaintDetails: editDraft.complaintDetails.trim(),
      evidenceFileName: editDraft.evidenceFileName.trim() || undefined,
      status: editDraft.status,
    });
    setIsEditing(false);
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;
    onAddComment(caseRecord.id, commentText.trim());
    setCommentText('');
  };

  const handleDecisionSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionNotes.trim()) return;
    onSubmitMediatorDecision(caseRecord.id, outcome, decisionNotes.trim());
  };

  return (
    <div className="space-y-6">
      {/* Top Breadcrumb + Back */}
      <div>
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Cases</span>
        </button>
      </div>

      {/* Header Bar */}
      <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-mono text-xl font-bold tracking-tight text-slate-900">
                {caseRecord.id}
              </h1>
              <StatusBadge status={caseRecord.status} />
              {caseRecord.isEscalated && <EscalatedFlag />}
            </div>
            <p className="text-xs text-slate-500">
              {caseRecord.complainantName} · {caseRecord.platform} · Submitted{' '}
              <span className="font-mono tabular-nums">
                {formatDate(caseRecord.requestDate)}
              </span>
            </p>
          </div>

          {/* Primary Case Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setReassignOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <UserCheck className="h-3.5 w-3.5 text-slate-500" />
              <span>Reassign</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenOutreach('request_evidence')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
            >
              <Mail className="h-3.5 w-3.5 text-slate-500" />
              <span>Request Evidence</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenOutreach('contact_platform')}
              className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              <span>Contact {caseRecord.platform}</span>
            </button>
          </div>
        </div>

        {/* Admin-Only Action Bar */}
        {isAdmin && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-3.5">
            <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <ShieldAlert className="h-3.5 w-3.5 text-slate-700" />
              <span>Admin Governance Controls</span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {caseRecord.status === 'Pending Admin Approval' && (
                <>
                  <button
                    type="button"
                    onClick={() => onApproveClosure(caseRecord.id)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-teal-700 bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 whitespace-nowrap"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Approve &amp; Close</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRejectOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 whitespace-nowrap"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Reject / Send Back</span>
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => onToggleEscalate(caseRecord.id)}
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors ${
                  caseRecord.isEscalated
                    ? 'border-rose-300 bg-rose-50 text-rose-800 hover:bg-rose-100'
                    : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <AlertTriangle className="h-3.5 w-3.5" />
                <span>
                  {caseRecord.isEscalated ? 'Clear Escalation' : 'Escalate Case'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setIsEditing((prev) => !prev)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
              >
                <Pencil className="h-3.5 w-3.5 text-slate-500" />
                <span>{isEditing ? 'Cancel Edit' : 'Edit Case Data'}</span>
              </button>

              {!confirmDelete ? (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Delete</span>
                </button>
              ) : (
                <div className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-2.5 py-1">
                  <span className="text-[11px] font-medium text-rose-800">
                    Delete record?
                  </span>
                  <button
                    type="button"
                    onClick={() => onDeleteCase(caseRecord.id)}
                    className="rounded bg-rose-700 px-2 py-0.5 text-[11px] font-semibold text-white hover:bg-rose-800"
                  >
                    Confirm
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-[11px] font-medium text-slate-600 hover:text-slate-900 px-1"
                  >
                    Cancel
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Admin Rejection Feedback Banner (shown if returned by Admin) */}
      {caseRecord.adminReviewNote && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-xs font-semibold text-amber-900">
                Returned by Admin Review — Action Required
              </h2>
              <p className="mt-1 text-xs text-amber-800 leading-relaxed">
                {caseRecord.adminReviewNote}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main Two-Column Body */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left 7 cols: AI Case Summary, Complaint Details / Inline Edit, Mediator Decision */}
        <div className="lg:col-span-7 space-y-6">
          {/* AI Case Summary Card */}
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-indigo-600 shrink-0" />
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  AI Case Summary
                </h2>
              </div>
              <button
                type="button"
                disabled={summaryLoading || aiExhausted}
                title={limitNotice ?? undefined}
                onClick={handleGenerateSummary}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-3 w-3 ${summaryLoading ? 'animate-spin' : ''}`}
                />
                <span>
                  {summaryLoading
                    ? 'Synthesizing...'
                    : caseRecord.aiSummary
                      ? 'Regenerate'
                      : 'Generate AI Summary'}
                </span>
              </button>
            </div>

            {limitNotice && (
              <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 break-words overflow-hidden leading-relaxed">
                {limitNotice}
              </div>
            )}

            {summaryError && !limitNotice && (
              <div className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800 break-words overflow-hidden leading-relaxed">
                {summaryError}
              </div>
            )}

            {caseRecord.aiSummary ? (
              <p className="mt-3 text-xs leading-relaxed text-slate-700">
                {caseRecord.aiSummary}
              </p>
            ) : (
              <p className="mt-3 text-xs text-slate-500">
                Generate a concise 3-sentence legal and procedural brief synthesizing the
                complaint details, evidence, and comment history.
              </p>
            )}
          </section>

          {/* Complaint Details or Admin Inline Edit Form */}
          {isEditing ? (
            <form
              onSubmit={handleSaveEdit}
              className="rounded-lg border border-slate-300 bg-white p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Edit Core Case Metadata (Admin)
                </h2>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Complainant Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editDraft.complainantName}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, complainantName: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Complainant Email
                  </label>
                  <input
                    type="email"
                    required
                    value={editDraft.complainantEmail}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, complainantEmail: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Platform
                  </label>
                  <select
                    value={editDraft.platform}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        platform: e.target.value as SnsPlatform,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    {PLATFORMS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Account Status
                  </label>
                  <select
                    value={editDraft.accountStatus}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        accountStatus: e.target.value as AccountStatus,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    {ACCOUNT_STATUSES.map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Request Date
                  </label>
                  <input
                    type="date"
                    value={editDraft.requestDate}
                    onChange={(e) =>
                      setEditDraft({ ...editDraft, requestDate: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600">
                    Case Status Override
                  </label>
                  <select
                    value={editDraft.status}
                    onChange={(e) =>
                      setEditDraft({
                        ...editDraft,
                        status: e.target.value as CaseStatus,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    {CASE_STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Evidence Filename
                </label>
                <input
                  type="text"
                  value={editDraft.evidenceFileName}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, evidenceFileName: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-slate-200 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600">
                  Complaint Details
                </label>
                <textarea
                  rows={4}
                  required
                  value={editDraft.complaintDetails}
                  onChange={(e) =>
                    setEditDraft({ ...editDraft, complaintDetails: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-slate-200 px-2.5 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditing(false)}
                  className="rounded-md border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  Save Metadata Changes
                </button>
              </div>
            </form>
          ) : (
            <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-5">
              <div>
                <h2 className="font-display text-sm font-semibold text-slate-900">
                  Complaint Details
                </h2>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-700 whitespace-pre-line">
                  {caseRecord.complaintDetails}
                </p>
              </div>

              {/* Metadata Grid */}
              <div className="grid grid-cols-2 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-3">
                <div>
                  <div className="text-[11px] font-medium text-slate-500">Complainant</div>
                  <div className="mt-0.5 text-xs font-semibold text-slate-900">
                    {caseRecord.complainantName}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-500">Email</div>
                  <div className="mt-0.5 truncate text-xs text-slate-700">
                    {caseRecord.complainantEmail}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-500">Platform</div>
                  <div className="mt-0.5 text-xs font-semibold text-slate-900">
                    {caseRecord.platform}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-500">
                    Account Status
                  </div>
                  <div className="mt-0.5 text-xs font-medium text-slate-800">
                    {caseRecord.accountStatus}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-500">
                    Submission Date
                  </div>
                  <div className="mt-0.5 font-mono text-xs text-slate-800 tabular-nums">
                    {formatDate(caseRecord.requestDate)}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-500">Assigned To</div>
                  <div className="mt-0.5 text-xs font-semibold text-slate-900">
                    {assignedWorker?.name ?? 'Unassigned'}
                  </div>
                </div>
              </div>

              {/* Evidence File Preview Trigger */}
              <div className="border-t border-slate-200 pt-4">
                <div className="text-[11px] font-medium text-slate-500">Evidence File</div>
                {caseRecord.evidenceFileName ? (
                  <button
                    type="button"
                    onClick={() => setEvidenceOpen(true)}
                    className="mt-1.5 inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-900 hover:border-slate-300 hover:bg-slate-100"
                  >
                    <FileText className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                    <span className="font-mono">{caseRecord.evidenceFileName}</span>
                    <span className="text-[11px] text-indigo-700 font-semibold">
                      Preview
                    </span>
                  </button>
                ) : (
                  <p className="mt-1 text-xs text-slate-400">
                    No evidence file attached yet.
                  </p>
                )}
              </div>
            </section>
          )}

          {/* Mediator Decision & Closure Section */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Mediator Decision &amp; Closure
              </h2>
              {caseRecord.mediatorDecision && (
                <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                  Recorded by {caseRecord.mediatorDecision.decidedBy} ·{' '}
                  {formatDate(caseRecord.mediatorDecision.decidedAt)}
                </span>
              )}
            </div>

            <form onSubmit={handleDecisionSubmit} className="space-y-3.5">
              <div>
                <label
                  htmlFor="decision-outcome"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Mediation Outcome
                </label>
                <select
                  id="decision-outcome"
                  value={outcome}
                  onChange={(e) =>
                    setOutcome(e.target.value as MediatorDecision['outcome'])
                  }
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                >
                  <option value="Overturned">Overturned (Account / Content Restored)</option>
                  <option value="Upheld">Upheld (Platform Enforcement Maintained)</option>
                  <option value="Settled / Resolved">Settled / Resolved</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="decision-notes"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Decision Rationale &amp; Resolution Notes
                </label>
                <textarea
                  id="decision-notes"
                  rows={3}
                  required
                  value={decisionNotes}
                  onChange={(e) => setDecisionNotes(e.target.value)}
                  placeholder="Document platform determination, restoration confirmation, or policy rationale..."
                  className="mt-1.5 w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none leading-relaxed"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <p className="text-[11px] text-slate-500">
                  {isAdmin
                    ? 'Admin privilege: submitting closes the case directly.'
                    : 'Case Worker submissions enter Pending Admin Approval for Operations Lead sign-off.'}
                </p>
                <button
                  type="submit"
                  className={`rounded-md px-4 py-2 text-xs font-semibold text-white whitespace-nowrap ${
                    isAdmin
                      ? 'bg-teal-700 hover:bg-teal-800'
                      : 'bg-slate-900 hover:bg-slate-800'
                  }`}
                >
                  {isAdmin
                    ? 'Issue Decision & Close Case'
                    : 'Save Decision & Submit for Admin Approval'}
                </button>
              </div>
            </form>
          </section>
        </div>

        {/* Right 5 cols: Internal Comments & Audit Thread */}
        <div className="lg:col-span-5">
          <section className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-slate-900">
                Internal Comments &amp; Audit Thread
              </h2>
              <span className="font-mono text-xs text-slate-500 tabular-nums">
                {caseRecord.comments.length}
              </span>
            </div>

            <div className="space-y-3 max-h-[540px] overflow-y-auto pr-1">
              {caseRecord.comments.length === 0 ? (
                <p className="text-xs text-slate-400 py-4 text-center">
                  No activity recorded yet.
                </p>
              ) : (
                caseRecord.comments.map((comment) => {
                  const isRejection = comment.type === 'approval_rejection';
                  const isEscalation = comment.type === 'escalation';
                  const isSystem = comment.type === 'system';

                  return (
                    <div
                      key={comment.id}
                      className={`rounded-md border p-3 text-xs ${
                        isRejection
                          ? 'border-amber-200 bg-amber-50'
                          : isEscalation
                            ? 'border-rose-200 bg-rose-50'
                            : isSystem
                              ? 'border-slate-200 bg-slate-50'
                              : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-semibold text-slate-900 truncate">
                            {comment.authorName}
                          </span>
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-600 shrink-0">
                            {comment.authorRole}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                          {formatDateTime(comment.timestamp)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-slate-700 leading-relaxed whitespace-pre-line">
                        {comment.text}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            <form
              onSubmit={handlePostComment}
              className="border-t border-slate-200 pt-4 space-y-2.5"
            >
              <label
                htmlFor="new-comment"
                className="flex items-center gap-1.5 text-xs font-semibold text-slate-700"
              >
                <MessageSquare className="h-3.5 w-3.5 text-slate-500" />
                <span>Add internal note as {activeUser.name}</span>
              </label>
              <textarea
                id="new-comment"
                rows={2}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                placeholder="Write a case update, liaison log, or internal review note..."
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={!commentText.trim()}
                  className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
                >
                  Post Note
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>

      {/* Reassign Modal */}
      {reassignOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Reassign Case {caseRecord.id}
              </h3>
              <button
                type="button"
                onClick={() => setReassignOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 space-y-2">
              {teamRoster.map((member) => (
                <label
                  key={member.id}
                  className={`flex cursor-pointer items-center justify-between rounded-md border p-3 transition-colors ${
                    selectedWorkerId === member.id
                      ? 'border-slate-900 bg-slate-50'
                      : 'border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="reassign-worker"
                      value={member.id}
                      checked={selectedWorkerId === member.id}
                      onChange={() => setSelectedWorkerId(member.id)}
                      className="text-slate-900 focus:ring-slate-900"
                    />
                    <div>
                      <div className="text-xs font-semibold text-slate-900">
                        {member.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {member.title} · {member.role}
                      </div>
                    </div>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-slate-500">
                    {member.initials}
                  </span>
                </label>
              ))}
            </div>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReassignOpen(false)}
                className="rounded-md border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onReassign(caseRecord.id, selectedWorkerId);
                  setReassignOpen(false);
                }}
                className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Confirm Reassignment
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reject / Send Back Modal (Admin Only) */}
      {rejectOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Reject &amp; Return Case {caseRecord.id}
              </h3>
              <button
                type="button"
                onClick={() => setRejectOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-600">
              Provide required feedback for {assignedWorker?.name ?? 'the Case Worker'}.
              This moves the case back to <strong>Under Review</strong> and attaches an
              audit banner.
            </p>
            <textarea
              rows={3}
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Explain missing verification, evidence requirements, or needed mediation follow-up..."
              className="mt-3 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectOpen(false)}
                className="rounded-md border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rejectReason.trim()}
                onClick={() => {
                  onRejectClosure(caseRecord.id, rejectReason.trim());
                  setRejectReason('');
                  setRejectOpen(false);
                }}
                className="rounded-md bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-40"
              >
                Return to Case Worker
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Evidence Preview Modal */}
      {evidenceOpen && caseRecord.evidenceFileName && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-slate-700" />
                <h3 className="font-mono text-xs font-semibold text-slate-900">
                  {caseRecord.evidenceFileName}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEvidenceOpen(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-4 space-y-3 text-xs">
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">Associated Case</span>
                <span className="font-mono font-semibold text-slate-900">
                  {caseRecord.id}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">Complainant</span>
                <span className="font-medium text-slate-900">
                  {caseRecord.complainantName}
                </span>
              </div>
              <div className="flex justify-between border-b border-slate-200 pb-2">
                <span className="text-slate-500">Platform Record</span>
                <span className="font-medium text-slate-900">{caseRecord.platform}</span>
              </div>
              <div>
                <div className="text-slate-500 mb-1">Intake Archive Summary</div>
                <p className="rounded border border-slate-200 bg-white p-3 text-slate-700 leading-relaxed">
                  Verified intake artifact submitted on {formatDate(caseRecord.requestDate)}
                  . Contains complainant-provided documentation supporting:{' '}
                  {caseRecord.complaintDetails.slice(0, 160)}...
                </p>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setEvidenceOpen(false)}
                className="rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
