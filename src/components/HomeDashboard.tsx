import React from 'react';
import {
  ArrowRight,
  Briefcase,
  FolderKanban,
  FilePlus2,
  ShieldCheck,
  AlertTriangle,
  Clock,
  CheckCircle2,
  MessageSquare,
} from 'lucide-react';
import type { AppView, CaseRecord, TeamMember } from '../types/case';
import { StatusBadge, formatDateTime } from './StatusBadge';

interface HomeDashboardProps {
  cases: CaseRecord[];
  activeUser: TeamMember;
  teamRoster: TeamMember[];
  onNavigate: (view: AppView) => void;
  onSelectCase: (caseId: string) => void;
  onFilterNavigate: (statusFilter: string) => void;
}

export const HomeDashboard: React.FC<HomeDashboardProps> = ({
  cases,
  activeUser,
  onNavigate,
  onSelectCase,
  onFilterNavigate,
}) => {
  const firstName = activeUser.name.split(' ')[0];

  const activeCount = cases.filter(
    (c) =>
      c.status !== 'Closed - Resolved' &&
      c.status !== 'Decision Issued - Upheld' &&
      c.status !== 'Decision Issued - Overturned'
  ).length;
  const platformPendingCount = cases.filter(
    (c) => c.status === 'Platform Response Pending'
  ).length;
  const pendingApprovalCount = cases.filter(
    (c) => c.status === 'Pending Admin Approval'
  ).length;
  const escalatedCount = cases.filter(
    (c) => c.status === 'Escalated' || c.isEscalated
  ).length;

  const recentEvents = cases
    .flatMap((c) =>
      c.comments.map((comment) => ({
        ...comment,
        caseId: c.id,
        platform: c.platform,
        complainantName: c.complainantName,
        caseStatus: c.status,
      }))
    )
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 8);

  return (
    <div className="space-y-8">
      {/* Greeting Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            FreePeople Operations Workspace · {activeUser.title}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-900 text-balance">
            Welcome back, {firstName}
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600">
          <span>Active role:</span>
          <span
            className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide ${
              activeUser.role === 'Admin'
                ? 'border-slate-900 bg-slate-900 text-white'
                : 'border-slate-200 bg-white text-slate-700'
            }`}
          >
            {activeUser.role}
          </span>
        </div>
      </div>

      {/* KPI Summary Row */}
      <section aria-label="Operational metrics">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <button
            type="button"
            onClick={() => onNavigate('cases')}
            className="group rounded-lg border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Active Cases</span>
              <Briefcase className="h-4 w-4 text-slate-400 group-hover:text-slate-700" />
            </div>
            <div className="mt-3 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {activeCount}
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Out of <span className="font-mono tabular-nums">{cases.length}</span> total records
            </p>
          </button>

          <button
            type="button"
            onClick={() => onFilterNavigate('Platform Response Pending')}
            className="group rounded-lg border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Pending Platform Response</span>
              <Clock className="h-4 w-4 text-indigo-500" />
            </div>
            <div className="mt-3 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {platformPendingCount}
            </div>
            <p className="mt-1 text-xs text-slate-500">Awaiting SNS trust &amp; safety reply</p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('governance')}
            className="group rounded-lg border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Pending Admin Approval</span>
              <ShieldCheck className="h-4 w-4 text-sky-600" />
            </div>
            <div className="mt-3 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {pendingApprovalCount}
            </div>
            <p className="mt-1 text-xs text-slate-500">Final closure sign-off queue</p>
          </button>

          <button
            type="button"
            onClick={() => onFilterNavigate('Escalated')}
            className="group rounded-lg border border-slate-200 bg-white p-5 text-left transition-colors hover:border-slate-300"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500">
              <span>Escalated Cases</span>
              <AlertTriangle className="h-4 w-4 text-rose-600" />
            </div>
            <div className="mt-3 font-mono text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {escalatedCount}
            </div>
            <p className="mt-1 text-xs text-slate-500">High-priority rights interventions</p>
          </button>
        </div>
      </section>

      {/* Quick Navigation + Recent Activity */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Quick Navigation */}
        <section className="lg:col-span-5 space-y-3" aria-label="Quick navigation">
          <h2 className="font-display text-sm font-semibold text-slate-900">
            Quick Operations
          </h2>
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => onNavigate('cases')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-slate-50"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700">
                  <Briefcase className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">All Cases Directory</div>
                  <div className="text-xs text-slate-500">
                    Search, filter by SNS platform, and inspect status analytics
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('kanban')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-slate-50"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700">
                  <FolderKanban className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">Kanban Pipeline</div>
                  <div className="text-xs text-slate-500">
                    Move active disputes across mediation and closure stages
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('submit')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-slate-50"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-8 w-8 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-700">
                  <FilePlus2 className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">Submit New Case</div>
                  <div className="text-xs text-slate-500">
                    Log a new complainant intake and assign a case advocate
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('governance')}
              className="flex w-full items-center justify-between px-4 py-3.5 text-left transition-colors hover:bg-slate-50"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`flex h-8 w-8 items-center justify-center rounded-md border ${
                    activeUser.role === 'Admin' && pendingApprovalCount > 0
                      ? 'border-sky-200 bg-sky-50 text-sky-700'
                      : 'border-slate-200 bg-slate-50 text-slate-700'
                  }`}
                >
                  <ShieldCheck className="h-4 w-4" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">
                    {activeUser.role === 'Admin'
                      ? 'Review Pending Approvals'
                      : 'Admin Governance Queue'}
                  </div>
                  <div className="text-xs text-slate-500">
                    {pendingApprovalCount} case{pendingApprovalCount === 1 ? '' : 's'} awaiting
                    Operations Lead sign-off
                  </div>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
            </button>
          </div>
        </section>

        {/* Recent Activity Feed */}
        <section className="lg:col-span-7 space-y-3" aria-label="Recent activity">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Recent Team Activity
            </h2>
            <span className="text-xs text-slate-500">Live audit stream</span>
          </div>
          <div className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
            {recentEvents.map((ev) => (
              <div
                key={ev.id}
                className="flex items-start justify-between gap-4 px-4 py-3 hover:bg-slate-50/70 transition-colors"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <span className="mt-0.5 flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-600 shrink-0">
                    {ev.type === 'escalation' ? (
                      <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                    ) : ev.type === 'approval_rejection' ? (
                      <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
                    ) : ev.type === 'system' ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-slate-600" />
                    ) : (
                      <MessageSquare className="h-3.5 w-3.5 text-slate-600" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 text-xs">
                      <span className="font-semibold text-slate-900">{ev.authorName}</span>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <button
                        type="button"
                        onClick={() => onSelectCase(ev.caseId)}
                        className="font-mono font-semibold text-slate-900 underline decoration-slate-300 underline-offset-2 hover:decoration-slate-900"
                      >
                        {ev.caseId}
                      </button>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-600">{ev.platform}</span>
                    </div>
                    <p className="mt-1 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {ev.text}
                    </p>
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1.5 shrink-0">
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums whitespace-nowrap">
                    {formatDateTime(ev.timestamp)}
                  </span>
                  <StatusBadge status={ev.caseStatus} compact />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
