import React, { useState } from 'react';
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ArrowUpRight,
  Lock,
  X,
} from 'lucide-react';
import type { CaseRecord, TeamMember } from '../types/case';
import { StatusBadge, formatDate } from './StatusBadge';

interface AdminGovernanceViewProps {
  cases: CaseRecord[];
  teamRoster: TeamMember[];
  activeUser: TeamMember;
  onSelectCase: (caseId: string) => void;
  onApproveClosure: (caseId: string) => void;
  onRejectClosure: (caseId: string, reason: string) => void;
  onToggleEscalate: (caseId: string) => void;
}

export const AdminGovernanceView: React.FC<AdminGovernanceViewProps> = ({
  cases,
  teamRoster,
  activeUser,
  onSelectCase,
  onApproveClosure,
  onRejectClosure,
  onToggleEscalate,
}) => {
  const isAdmin = activeUser.role === 'Admin';
  const [rejectTargetId, setRejectTargetId] = useState<string | null>(null);
  const [rejectNote, setRejectNote] = useState('');

  const pendingApprovals = cases.filter((c) => c.status === 'Pending Admin Approval');
  const escalatedCases = cases.filter(
    (c) => c.status === 'Escalated' || c.isEscalated
  );

  const getWorker = (id: string) => teamRoster.find((m) => m.id === id);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between border-b border-slate-200 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Admin Governance &amp; Approval Queue
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Dual-control closure sign-off, escalation oversight, and role permissions
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono font-semibold text-sky-700 bg-sky-50 border border-sky-200 rounded-md px-2.5 py-1 tabular-nums">
            {pendingApprovals.length} Pending Approval
          </span>
          <span className="font-mono font-semibold text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-2.5 py-1 tabular-nums">
            {escalatedCases.length} Escalated
          </span>
        </div>
      </div>

      {/* Role Notice for Case Workers */}
      {!isAdmin && (
        <div className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4">
          <Lock className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
          <div className="text-xs text-slate-600 leading-relaxed">
            <span className="font-semibold text-slate-900">Read-only transparency mode.</span>{' '}
            You are viewing the governance queue as{' '}
            <span className="font-semibold text-slate-900">{activeUser.name}</span> (Case
            Worker). Switch to{' '}
            <span className="font-semibold text-slate-900">Tariq Al-Mansoor (Admin)</span>{' '}
            in the bottom-left Role Switcher to approve closures, reject submissions, or
            manage escalations.
          </div>
        </div>
      )}

      {/* Section 1: Pending Admin Approval Queue */}
      <section className="space-y-3" aria-label="Pending Admin Approval Queue">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Pending Admin Approval Queue
          </h2>
          <span className="text-xs text-slate-500">
            Cases submitted by Case Workers for final closure
          </span>
        </div>

        {pendingApprovals.length === 0 ? (
          <div className="rounded-lg border border-slate-200 bg-white px-6 py-10 text-center">
            <ShieldCheck className="mx-auto h-6 w-6 text-teal-600" />
            <p className="mt-2 text-xs font-semibold text-slate-900">
              Approval queue is clear
            </p>
            <p className="mt-1 text-xs text-slate-500">
              No cases are currently awaiting Operations Lead closure sign-off.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingApprovals.map((c) => {
              const worker = getWorker(c.assignedToId);
              return (
                <div
                  key={c.id}
                  className="rounded-lg border border-slate-200 bg-white p-5"
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-2 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => onSelectCase(c.id)}
                          className="font-mono text-sm font-bold text-slate-900 hover:underline"
                        >
                          {c.id}
                        </button>
                        <StatusBadge status={c.status} compact />
                        <span className="text-xs text-slate-500">
                          {c.platform} · {c.complainantName}
                        </span>
                      </div>

                      {c.mediatorDecision ? (
                        <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                            <span>
                              Proposed Outcome:{' '}
                              <strong className="text-slate-900">
                                {c.mediatorDecision.outcome}
                              </strong>
                            </span>
                            <span className="font-mono tabular-nums">
                              Submitted by {c.mediatorDecision.decidedBy} ·{' '}
                              {formatDate(c.mediatorDecision.decidedAt)}
                            </span>
                          </div>
                          <p className="mt-1.5 text-slate-700 leading-relaxed">
                            {c.mediatorDecision.notes}
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-600">
                          Submitted by {worker?.name ?? 'Case Worker'} via pipeline stage
                          transition. Inspect case to verify resolution notes.
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectCase(c.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <span>Inspect Case</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </button>

                      <button
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => onApproveClosure(c.id)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve &amp; Close</span>
                      </button>

                      <button
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => setRejectTargetId(c.id)}
                        className="inline-flex items-center gap-1.5 rounded-md border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>Reject / Send Back</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 2: Escalated Priority Monitor */}
      <section className="space-y-3" aria-label="Escalated Cases">
        <h2 className="font-display text-sm font-semibold text-slate-900">
          Escalated Priority Cases
        </h2>
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-2.5">Case ID</th>
                <th className="px-4 py-2.5">Complainant</th>
                <th className="px-4 py-2.5">Platform</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Assigned</th>
                <th className="px-4 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {escalatedCases.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
                    No escalated cases at this time.
                  </td>
                </tr>
              ) : (
                escalatedCases.map((c) => {
                  const worker = getWorker(c.assignedToId);
                  return (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-mono font-semibold text-slate-900">
                        <button
                          type="button"
                          onClick={() => onSelectCase(c.id)}
                          className="hover:underline"
                        >
                          {c.id}
                        </button>
                      </td>
                      <td className="px-4 py-3 font-medium text-slate-900">
                        {c.complainantName}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{c.platform}</td>
                      <td className="px-4 py-3">
                        <StatusBadge status={c.status} compact />
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {worker?.name ?? 'Unassigned'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onSelectCase(c.id)}
                            className="font-semibold text-slate-900 hover:underline"
                          >
                            Open
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => onToggleEscalate(c.id)}
                              className="inline-flex items-center gap-1 rounded border border-slate-200 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                            >
                              <AlertTriangle className="h-3 w-3 text-rose-600" />
                              <span>Clear Flag</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 3: RBAC Transparency Matrix */}
      <section className="space-y-3" aria-label="Role Permissions Matrix">
        <h2 className="font-display text-sm font-semibold text-slate-900">
          Role-Based Access Control (RBAC) Matrix
        </h2>
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-4 py-2.5">Capability / Action</th>
                <th className="px-4 py-2.5 text-center">Case Worker</th>
                <th className="px-4 py-2.5 text-center">Admin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-slate-700">
              <tr>
                <td className="px-4 py-2.5">
                  View cases, submit intake, reassign, add comments &amp; Gemini outreach
                </td>
                <td className="px-4 py-2.5 text-center font-semibold text-teal-700">
                  Yes
                </td>
                <td className="px-4 py-2.5 text-center font-semibold text-teal-700">
                  Yes
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5">Submit finalized case for closure</td>
                <td className="px-4 py-2.5 text-center text-sky-700 font-medium">
                  Pending Admin Approval
                </td>
                <td className="px-4 py-2.5 text-center font-semibold text-teal-700">
                  Direct Close
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5">
                  Approve &amp; Close or Reject / Send Back queued cases
                </td>
                <td className="px-4 py-2.5 text-center text-slate-400">No</td>
                <td className="px-4 py-2.5 text-center font-semibold text-teal-700">
                  Yes
                </td>
              </tr>
              <tr>
                <td className="px-4 py-2.5">
                  Escalate case priority, bulk status override, edit/delete records
                </td>
                <td className="px-4 py-2.5 text-center text-slate-400">No</td>
                <td className="px-4 py-2.5 text-center font-semibold text-teal-700">
                  Yes
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* Reject Modal */}
      {rejectTargetId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Reject &amp; Return {rejectTargetId}
              </h3>
              <button
                type="button"
                onClick={() => setRejectTargetId(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-3 text-xs text-slate-600">
              Enter required feedback for the Case Worker. The case will return to{' '}
              <strong>Under Review</strong>.
            </p>
            <textarea
              rows={3}
              required
              value={rejectNote}
              onChange={(e) => setRejectNote(e.target.value)}
              placeholder="Specify required follow-up or missing evidence..."
              className="mt-3 w-full rounded-md border border-slate-200 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setRejectTargetId(null);
                  setRejectNote('');
                }}
                className="rounded-md border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rejectNote.trim()}
                onClick={() => {
                  onRejectClosure(rejectTargetId, rejectNote.trim());
                  setRejectTargetId(null);
                  setRejectNote('');
                }}
                className="rounded-md bg-rose-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-800 disabled:opacity-40"
              >
                Return to Case Worker
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
