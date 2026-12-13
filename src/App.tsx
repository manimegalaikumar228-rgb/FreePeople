import React, { useState, useEffect, useCallback } from 'react';
import { Menu, ShieldCheck } from 'lucide-react';
import type {
  AiQuotaStatus,
  AppView,
  CaseRecord,
  CaseStatus,
  MediatorDecision,
  TeamMember,
} from './types/case';
import { TEAM_ROSTER } from './data/seedData';
import {
  generateNextCaseId,
  loadActiveUserId,
  loadCases,
  resetDemoCases,
  saveActiveUserId,
  saveCases,
} from './utils/storage';
import { fetchAiStatus } from './utils/aiClient';
import { Sidebar } from './components/Sidebar';
import { ToastContainer, type ToastItem } from './components/Toast';
import { HomeDashboard } from './components/HomeDashboard';
import { CasesDirectory } from './components/CasesDirectory';
import { KanbanBoard, type KanbanColumnId } from './components/KanbanBoard';
import { SubmitCaseForm } from './components/SubmitCaseForm';
import { CaseDetailsView } from './components/CaseDetailsView';
import { AdminGovernanceView } from './components/AdminGovernanceView';
import { OutreachModal } from './components/OutreachModal';
import { AiAssistantDrawer } from './components/AiAssistantDrawer';

export default function App() {
  const [cases, setCases] = useState<CaseRecord[]>(() => loadCases());
  const [activeUserId, setActiveUserId] = useState<string>(() =>
    loadActiveUserId(TEAM_ROSTER[0].id)
  );
  const [activeView, setActiveView] = useState<AppView>('home');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [casesStatusFilter, setCasesStatusFilter] = useState<string>('');
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  // Overlays & AI quota state
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [aiQuota, setAiQuota] = useState<AiQuotaStatus | null>(null);
  const [outreachState, setOutreachState] = useState<{
    open: boolean;
    mode: 'request_evidence' | 'contact_platform';
  }>({ open: false, mode: 'request_evidence' });

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const activeUser: TeamMember =
    TEAM_ROSTER.find((u) => u.id === activeUserId) ?? TEAM_ROSTER[0];
  const isAdmin = activeUser.role === 'Admin';

  useEffect(() => {
    saveCases(cases);
  }, [cases]);

  useEffect(() => {
    saveActiveUserId(activeUserId);
  }, [activeUserId]);

  useEffect(() => {
    let active = true;
    fetchAiStatus().then((status) => {
      if (active && status) {
        setAiQuota(status);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const pushToast = useCallback(
    (message: string, variant: ToastItem['variant'] = 'default') => {
      const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4500);
    },
    []
  );

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const handleSwitchUser = (userId: string) => {
    const target = TEAM_ROSTER.find((u) => u.id === userId);
    if (!target) return;
    setActiveUserId(userId);
    pushToast(`Switched active operator to ${target.name} (${target.role}).`);
  };

  const handleResetDemo = () => {
    const fresh = resetDemoCases();
    setCases(fresh);
    setSelectedCaseId(null);
    setActiveView('home');
    pushToast('Demo case dataset restored to initial state.', 'success');
  };

  const handleSelectCase = (caseId: string) => {
    setSelectedCaseId(caseId);
    setActiveView('detail');
  };

  const handleFilterNavigate = (statusFilter: string) => {
    setCasesStatusFilter(statusFilter);
    setActiveView('cases');
  };

  const handleSubmitNewCase = (
    payload: Omit<CaseRecord, 'id' | 'isEscalated' | 'comments'>
  ) => {
    const newId = generateNextCaseId(cases);
    const newCase: CaseRecord = {
      ...payload,
      id: newId,
      isEscalated: payload.status === 'Escalated',
      comments: [
        {
          id: `c-${Date.now()}`,
          authorName: activeUser.name,
          authorRole: activeUser.role,
          timestamp: new Date().toISOString(),
          text: `Case intake logged for ${payload.complainantName} (${payload.platform}). Initial status set to ${payload.status}.`,
          type: 'system',
        },
      ],
    };
    setCases((prev) => [newCase, ...prev]);
    setSelectedCaseId(newId);
    setActiveView('detail');
    pushToast(`Case ${newId} created and assigned.`, 'success');
  };

  const handleMoveCaseColumn = (caseId: string, targetColumn: KanbanColumnId) => {
    setCases((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;

        // Governance Rule: Case Worker cannot escalate
        if (targetColumn === 'Escalated' && !isAdmin) {
          pushToast(
            'Only Admins can escalate a case to high priority.',
            'warning'
          );
          return c;
        }

        // Governance Rule: Case Worker moving to Closed / Decided intercepts to Pending Admin Approval
        if (targetColumn === 'Closed / Decided' && !isAdmin) {
          pushToast(
            'Case submitted for Admin approval before final closure.',
            'warning'
          );
          return {
            ...c,
            status: 'Pending Admin Approval',
            comments: [
              ...c.comments,
              {
                id: `c-${Date.now()}`,
                authorName: activeUser.name,
                authorRole: activeUser.role,
                timestamp: new Date().toISOString(),
                text: 'Moved case toward closure — automatically routed to Pending Admin Approval.',
                type: 'system',
              },
            ],
          };
        }

        const nextStatus: CaseStatus =
          targetColumn === 'Closed / Decided' ? 'Closed - Resolved' : targetColumn;
        const nextEscalated =
          targetColumn === 'Escalated' ? true : c.isEscalated;

        pushToast(`Moved ${caseId} to ${nextStatus}.`);
        return {
          ...c,
          status: nextStatus,
          isEscalated: nextEscalated,
          comments: [
            ...c.comments,
            {
              id: `c-${Date.now()}`,
              authorName: activeUser.name,
              authorRole: activeUser.role,
              timestamp: new Date().toISOString(),
              text: `Pipeline stage updated to ${nextStatus}.`,
              type: targetColumn === 'Escalated' ? 'escalation' : 'system',
            },
          ],
        };
      })
    );
  };

  const handleReassign = (caseId: string, nextWorkerId: string) => {
    const nextWorker = TEAM_ROSTER.find((m) => m.id === nextWorkerId);
    if (!nextWorker) return;
    setCases((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        return {
          ...c,
          assignedToId: nextWorkerId,
          comments: [
            ...c.comments,
            {
              id: `c-${Date.now()}`,
              authorName: activeUser.name,
              authorRole: activeUser.role,
              timestamp: new Date().toISOString(),
              text: `Reassigned case to ${nextWorker.name} (${nextWorker.title}).`,
              type: 'system',
            },
          ],
        };
      })
    );
    pushToast(`Reassigned ${caseId} to ${nextWorker.name}.`, 'success');
  };

  const handleToggleEscalate = (caseId: string) => {
    if (!isAdmin) return;
    setCases((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        const nextEscalated = !c.isEscalated;
        const nextStatus: CaseStatus = nextEscalated
          ? 'Escalated'
          : c.status === 'Escalated'
            ? 'Under Review'
            : c.status;

        pushToast(
          nextEscalated
            ? `${caseId} escalated to high priority.`
            : `Escalation flag cleared on ${caseId}.`,
          nextEscalated ? 'warning' : 'default'
        );

        return {
          ...c,
          isEscalated: nextEscalated,
          status: nextStatus,
          comments: [
            ...c.comments,
            {
              id: `c-${Date.now()}`,
              authorName: activeUser.name,
              authorRole: activeUser.role,
              timestamp: new Date().toISOString(),
              text: nextEscalated
                ? 'Case escalated to high priority by Admin.'
                : 'High-priority escalation cleared by Admin.',
              type: 'escalation',
            },
          ],
        };
      })
    );
  };

  const handleUpdateCaseData = (caseId: string, updates: Partial<CaseRecord>) => {
    if (!isAdmin) return;
    setCases((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        return {
          ...c,
          ...updates,
          isEscalated:
            updates.status === 'Escalated' ? true : c.isEscalated,
          comments: [
            ...c.comments,
            {
              id: `c-${Date.now()}`,
              authorName: activeUser.name,
              authorRole: activeUser.role,
              timestamp: new Date().toISOString(),
              text: 'Core case metadata updated via Admin Edit Mode.',
              type: 'system',
            },
          ],
        };
      })
    );
    pushToast(`Updated metadata for ${caseId}.`, 'success');
  };

  const handleDeleteCase = (caseId: string) => {
    if (!isAdmin) return;
    setCases((prev) => prev.filter((c) => c.id !== caseId));
    setSelectedCaseId(null);
    setActiveView('cases');
    pushToast(`Deleted record ${caseId}.`);
  };

  const handleApproveClosure = (caseId: string) => {
    if (!isAdmin) return;
    setCases((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        return {
          ...c,
          status: 'Closed - Resolved',
          adminReviewNote: undefined,
          comments: [
            ...c.comments,
            {
              id: `c-${Date.now()}`,
              authorName: activeUser.name,
              authorRole: activeUser.role,
              timestamp: new Date().toISOString(),
              text: 'Admin approval granted. Case closed as Closed - Resolved.',
              type: 'system',
            },
          ],
        };
      })
    );
    pushToast(`Approved and closed ${caseId}.`, 'success');
  };

  const handleRejectClosure = (caseId: string, rejectionReason: string) => {
    if (!isAdmin) return;
    setCases((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        return {
          ...c,
          status: 'Under Review',
          adminReviewNote: rejectionReason,
          comments: [
            ...c.comments,
            {
              id: `c-${Date.now()}`,
              authorName: activeUser.name,
              authorRole: activeUser.role,
              timestamp: new Date().toISOString(),
              text: `Admin review rejected closure request: ${rejectionReason}`,
              type: 'approval_rejection',
            },
          ],
        };
      })
    );
    pushToast(`Returned ${caseId} to Case Worker for revision.`, 'warning');
  };

  const handleSubmitMediatorDecision = (
    caseId: string,
    outcome: MediatorDecision['outcome'],
    notes: string
  ) => {
    setCases((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        const nextStatus: CaseStatus = isAdmin
          ? 'Closed - Resolved'
          : 'Pending Admin Approval';

        return {
          ...c,
          status: nextStatus,
          adminReviewNote: isAdmin ? undefined : c.adminReviewNote,
          mediatorDecision: {
            outcome,
            notes,
            decidedBy: activeUser.name,
            decidedAt: new Date().toISOString(),
          },
          comments: [
            ...c.comments,
            {
              id: `c-${Date.now()}`,
              authorName: activeUser.name,
              authorRole: activeUser.role,
              timestamp: new Date().toISOString(),
              text: isAdmin
                ? `Mediator decision issued (${outcome}) and case closed directly by Admin.`
                : `Mediator decision recorded (${outcome}) and submitted to Pending Admin Approval.`,
              type: 'system',
            },
          ],
        };
      })
    );

    pushToast(
      isAdmin
        ? `Decision issued and ${caseId} closed.`
        : `Decision saved. ${caseId} submitted for Admin approval.`,
      'success'
    );
  };

  const handleAddComment = (caseId: string, text: string) => {
    setCases((prev) =>
      prev.map((c) => {
        if (c.id !== caseId) return c;
        return {
          ...c,
          comments: [
            ...c.comments,
            {
              id: `c-${Date.now()}`,
              authorName: activeUser.name,
              authorRole: activeUser.role,
              timestamp: new Date().toISOString(),
              text,
              type: 'comment',
            },
          ],
        };
      })
    );
  };

  const handleSaveAiSummary = (caseId: string, summary: string) => {
    setCases((prev) =>
      prev.map((c) => (c.id === caseId ? { ...c, aiSummary: summary } : c))
    );
    pushToast('AI case brief updated.', 'success');
  };

  const handleSendOutreach = (payload: {
    to: string;
    subject: string;
    body: string;
    mode: 'request_evidence' | 'contact_platform';
  }) => {
    if (!selectedCaseId) return;
    setCases((prev) =>
      prev.map((c) => {
        if (c.id !== selectedCaseId) return c;
        const nextStatus: CaseStatus =
          payload.mode === 'contact_platform' ? 'Platform Response Pending' : c.status;

        return {
          ...c,
          status: nextStatus,
          comments: [
            ...c.comments,
            {
              id: `c-${Date.now()}`,
              authorName: activeUser.name,
              authorRole: activeUser.role,
              timestamp: new Date().toISOString(),
              text: `${
                payload.mode === 'contact_platform'
                  ? `Sent platform escalation notice to ${payload.to}`
                  : `Sent evidence request to ${payload.to}`
              } — Subject: "${payload.subject}"`,
              type: 'system',
            },
          ],
        };
      })
    );
    setOutreachState((prev) => ({ ...prev, open: false }));
    pushToast(
      payload.mode === 'contact_platform'
        ? 'Platform notice logged and status set to Platform Response Pending.'
        : 'Evidence request logged to case thread.',
      'success'
    );
  };

  const handleBulkUpdateStatus = (caseIds: string[], nextStatus: CaseStatus) => {
    if (!isAdmin) return;
    setCases((prev) =>
      prev.map((c) => {
        if (!caseIds.includes(c.id)) return c;
        return {
          ...c,
          status: nextStatus,
          isEscalated: nextStatus === 'Escalated' ? true : c.isEscalated,
          comments: [
            ...c.comments,
            {
              id: `c-${Date.now()}-${c.id}`,
              authorName: activeUser.name,
              authorRole: activeUser.role,
              timestamp: new Date().toISOString(),
              text: `Bulk Admin status override applied: ${nextStatus}.`,
              type: 'system',
            },
          ],
        };
      })
    );
    pushToast(`Updated status on ${caseIds.length} cases to ${nextStatus}.`, 'success');
  };

  const handleBulkDelete = (caseIds: string[]) => {
    if (!isAdmin) return;
    setCases((prev) => prev.filter((c) => !caseIds.includes(c.id)));
    pushToast(`Deleted ${caseIds.length} case record(s).`);
  };

  const pendingApprovalCount = cases.filter(
    (c) => c.status === 'Pending Admin Approval'
  ).length;

  const selectedCase = selectedCaseId
    ? cases.find((c) => c.id === selectedCaseId) ?? null
    : null;

  const breadcrumbLabel =
    activeView === 'home'
      ? 'Operations / Home'
      : activeView === 'cases'
        ? 'Operations / Cases Directory'
        : activeView === 'kanban'
          ? 'Operations / Kanban Pipeline'
          : activeView === 'submit'
            ? 'Operations / Submit Intake Case'
            : activeView === 'governance'
              ? 'Governance / Admin Approval Queue'
              : `Cases / ${selectedCase?.id ?? 'Details'}`;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50 text-slate-900">
      <Sidebar
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view);
          if (view !== 'detail') setSelectedCaseId(null);
        }}
        teamRoster={TEAM_ROSTER}
        activeUser={activeUser}
        onSwitchUser={handleSwitchUser}
        pendingApprovalCount={pendingApprovalCount}
        onOpenAssistant={() => setAssistantOpen(true)}
        onResetDemo={handleResetDemo}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
      />

      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        {/* Top Bar Contract */}
        <header className="flex h-14 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="truncate text-xs font-medium text-slate-500">
              {breadcrumbLabel}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {pendingApprovalCount > 0 && (
              <button
                type="button"
                onClick={() => setActiveView('governance')}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-xs font-medium text-sky-800 hover:bg-sky-100 whitespace-nowrap"
              >
                <ShieldCheck className="h-3.5 w-3.5 text-sky-700" />
                <span className="font-mono tabular-nums">{pendingApprovalCount}</span>
                <span>Pending Approval</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveView('submit')}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              New Case
            </button>
          </div>
        </header>

        {/* Main Scrollable Viewport */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <div className="mx-auto max-w-[1320px]">
            {activeView === 'home' && (
              <HomeDashboard
                cases={cases}
                activeUser={activeUser}
                teamRoster={TEAM_ROSTER}
                onNavigate={setActiveView}
                onSelectCase={handleSelectCase}
                onFilterNavigate={handleFilterNavigate}
              />
            )}

            {activeView === 'cases' && (
              <CasesDirectory
                cases={cases}
                teamRoster={TEAM_ROSTER}
                activeUser={activeUser}
                initialStatusFilter={casesStatusFilter}
                onClearInitialStatusFilter={() => setCasesStatusFilter('')}
                onSelectCase={handleSelectCase}
                onOpenAssistant={() => setAssistantOpen(true)}
                onBulkUpdateStatus={handleBulkUpdateStatus}
                onBulkDelete={handleBulkDelete}
              />
            )}

            {activeView === 'kanban' && (
              <KanbanBoard
                cases={cases}
                teamRoster={TEAM_ROSTER}
                activeUser={activeUser}
                onSelectCase={handleSelectCase}
                onMoveCaseColumn={handleMoveCaseColumn}
                onOpenAssistant={() => setAssistantOpen(true)}
              />
            )}

            {activeView === 'submit' && (
              <SubmitCaseForm
                teamRoster={TEAM_ROSTER}
                activeUser={activeUser}
                onSubmitCase={handleSubmitNewCase}
                onCancel={() => setActiveView('cases')}
              />
            )}

            {activeView === 'governance' && (
              <AdminGovernanceView
                cases={cases}
                teamRoster={TEAM_ROSTER}
                activeUser={activeUser}
                onSelectCase={handleSelectCase}
                onApproveClosure={handleApproveClosure}
                onRejectClosure={handleRejectClosure}
                onToggleEscalate={handleToggleEscalate}
              />
            )}

            {activeView === 'detail' && selectedCase && (
              <CaseDetailsView
                caseRecord={selectedCase}
                teamRoster={TEAM_ROSTER}
                activeUser={activeUser}
                aiQuota={aiQuota}
                onQuotaUpdate={setAiQuota}
                onBack={() => setActiveView('cases')}
                onReassign={handleReassign}
                onOpenOutreach={(mode) => setOutreachState({ open: true, mode })}
                onToggleEscalate={handleToggleEscalate}
                onUpdateCaseData={handleUpdateCaseData}
                onDeleteCase={handleDeleteCase}
                onApproveClosure={handleApproveClosure}
                onRejectClosure={handleRejectClosure}
                onSubmitMediatorDecision={handleSubmitMediatorDecision}
                onAddComment={handleAddComment}
                onSaveAiSummary={handleSaveAiSummary}
              />
            )}

            {activeView === 'detail' && !selectedCase && (
              <div className="rounded-lg border border-slate-200 bg-white p-8 text-center">
                <p className="text-sm font-semibold text-slate-900">
                  Case record not found
                </p>
                <button
                  type="button"
                  onClick={() => setActiveView('cases')}
                  className="mt-3 rounded-md bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white"
                >
                  Return to Cases
                </button>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Gemini Outreach Modal */}
      {selectedCase && (
        <OutreachModal
          open={outreachState.open}
          mode={outreachState.mode}
          caseRecord={selectedCase}
          activeUser={activeUser}
          aiQuota={aiQuota}
          onQuotaUpdate={setAiQuota}
          onClose={() => setOutreachState((prev) => ({ ...prev, open: false }))}
          onSend={handleSendOutreach}
        />
      )}

      {/* Global AI Case Assistant Slide-over */}
      <AiAssistantDrawer
        open={assistantOpen}
        onClose={() => setAssistantOpen(false)}
        cases={cases}
        teamRoster={TEAM_ROSTER}
        activeUser={activeUser}
        aiQuota={aiQuota}
        onQuotaUpdate={setAiQuota}
        onSelectCase={handleSelectCase}
      />

      {/* Toast Notifications */}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
