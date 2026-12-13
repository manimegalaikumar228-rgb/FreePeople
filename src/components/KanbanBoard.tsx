import React, { useState } from 'react';
import { AlertTriangle, Sparkles, GripVertical } from 'lucide-react';
import type { CaseRecord, CaseStatus, TeamMember } from '../types/case';
import { StatusBadge, formatDate } from './StatusBadge';

interface KanbanBoardProps {
  cases: CaseRecord[];
  teamRoster: TeamMember[];
  activeUser: TeamMember;
  onSelectCase: (caseId: string) => void;
  onMoveCaseColumn: (caseId: string, targetColumn: KanbanColumnId) => void;
  onOpenAssistant: () => void;
}

export type KanbanColumnId =
  | 'Under Review'
  | 'Platform Response Pending'
  | 'In Mediation'
  | 'Escalated'
  | 'Pending Admin Approval'
  | 'Closed / Decided';

const KANBAN_COLUMNS: {
  id: KanbanColumnId;
  title: string;
  accentDot: string;
}[] = [
  { id: 'Under Review', title: 'Under Review', accentDot: '#64748b' },
  { id: 'Platform Response Pending', title: 'Platform Response Pending', accentDot: '#4f46e5' },
  { id: 'In Mediation', title: 'In Mediation', accentDot: '#d97706' },
  { id: 'Escalated', title: 'Escalated', accentDot: '#e11d48' },
  { id: 'Pending Admin Approval', title: 'Pending Admin Approval', accentDot: '#0284c7' },
  { id: 'Closed / Decided', title: 'Closed / Decided', accentDot: '#0d9488' },
];

export function getColumnForStatus(status: CaseStatus): KanbanColumnId {
  if (
    status === 'Decision Issued - Upheld' ||
    status === 'Decision Issued - Overturned' ||
    status === 'Closed - Resolved'
  ) {
    return 'Closed / Decided';
  }
  return status;
}

export const KanbanBoard: React.FC<KanbanBoardProps> = ({
  cases,
  teamRoster,
  activeUser,
  onSelectCase,
  onMoveCaseColumn,
  onOpenAssistant,
}) => {
  const [draggedCaseId, setDraggedCaseId] = useState<string | null>(null);
  const [dragOverColumn, setDragOverColumn] = useState<KanbanColumnId | null>(null);

  const getWorker = (id: string) => teamRoster.find((m) => m.id === id);

  const handleDrop = (colId: KanbanColumnId) => {
    if (draggedCaseId) {
      const currentCase = cases.find((c) => c.id === draggedCaseId);
      if (currentCase && getColumnForStatus(currentCase.status) !== colId) {
        onMoveCaseColumn(draggedCaseId, colId);
      }
    }
    setDraggedCaseId(null);
    setDragOverColumn(null);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Kanban Pipeline
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Drag cards or use stage selector ·{' '}
            {activeUser.role === 'Case Worker'
              ? 'Case Worker moves to Closed / Decided route through Admin Approval'
              : 'Admin mode: direct escalation and closure enabled'}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAssistant}
          className="inline-flex items-center gap-2 rounded-md border border-slate-900 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Sparkles className="h-3.5 w-3.5" />
          <span>Ask AI</span>
        </button>
      </div>

      {/* Horizontal Columns */}
      <div className="flex gap-4 overflow-x-auto pb-4">
        {KANBAN_COLUMNS.map((col) => {
          const columnCases = cases.filter(
            (c) => getColumnForStatus(c.status) === col.id
          );
          const isOver = dragOverColumn === col.id;

          return (
            <div
              key={col.id}
              onDragOver={(e) => {
                e.preventDefault();
                setDragOverColumn(col.id);
              }}
              onDragLeave={() => setDragOverColumn(null)}
              onDrop={(e) => {
                e.preventDefault();
                handleDrop(col.id);
              }}
              className={`flex w-76 shrink-0 flex-col rounded-lg border transition-colors ${
                isOver
                  ? 'border-slate-900 bg-slate-100/90'
                  : 'border-slate-200 bg-slate-100/60'
              }`}
            >
              {/* Column Header */}
              <div className="flex items-center justify-between border-b border-slate-200 bg-white px-3.5 py-2.5 rounded-t-lg">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="h-2 w-2 rounded-sm shrink-0"
                    style={{ backgroundColor: col.accentDot }}
                  />
                  <h2 className="truncate text-xs font-semibold text-slate-900">
                    {col.title}
                  </h2>
                </div>
                <span className="ml-2 font-mono text-xs font-semibold text-slate-500 tabular-nums shrink-0">
                  {columnCases.length}
                </span>
              </div>

              {/* Cards Stack */}
              <div className="flex-1 space-y-2.5 p-2.5 min-h-[420px]">
                {columnCases.length === 0 ? (
                  <div className="rounded-md border border-dashed border-slate-200 px-3 py-6 text-center text-[11px] text-slate-400">
                    No cases in stage
                  </div>
                ) : (
                  columnCases.map((c) => {
                    const worker = getWorker(c.assignedToId);
                    return (
                      <div
                        key={c.id}
                        draggable
                        onDragStart={() => setDraggedCaseId(c.id)}
                        onDragEnd={() => {
                          setDraggedCaseId(null);
                          setDragOverColumn(null);
                        }}
                        className={`rounded-md border border-slate-200 bg-white p-3 transition-colors hover:border-slate-300 ${
                          draggedCaseId === c.id ? 'opacity-50' : ''
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            <GripVertical className="h-3.5 w-3.5 text-slate-300 cursor-grab shrink-0" />
                            <button
                              type="button"
                              onClick={() => onSelectCase(c.id)}
                              className="font-mono text-xs font-semibold text-slate-900 hover:underline underline-offset-2 truncate"
                            >
                              {c.id}
                            </button>
                          </div>
                          {c.isEscalated && (
                            <span
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-700 shrink-0"
                              title="Escalated priority"
                            >
                              <AlertTriangle className="h-3 w-3" />
                              <span>Urgent</span>
                            </span>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectCase(c.id)}
                          className="mt-2 block text-left w-full"
                        >
                          <div className="text-xs font-semibold text-slate-900 hover:underline">
                            {c.complainantName}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-slate-500">
                            <span className="font-medium text-slate-700">{c.platform}</span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono tabular-nums">
                              {formatDate(c.requestDate)}
                            </span>
                          </div>
                        </button>

                        {col.id === 'Closed / Decided' && (
                          <div className="mt-2">
                            <StatusBadge status={c.status} compact />
                          </div>
                        )}

                        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                          <div
                            className="flex items-center gap-1.5 min-w-0"
                            title={worker?.name}
                          >
                            <span className="flex h-5 w-5 items-center justify-center rounded bg-slate-100 font-mono text-[10px] font-semibold text-slate-700 shrink-0">
                              {worker?.initials ?? '—'}
                            </span>
                            <span className="truncate text-[11px] text-slate-500">
                              {worker?.name.split(' ')[0]}
                            </span>
                          </div>

                          <select
                            value={col.id}
                            onChange={(e) =>
                              onMoveCaseColumn(c.id, e.target.value as KanbanColumnId)
                            }
                            aria-label={`Move case ${c.id} to stage`}
                            className="max-w-[125px] rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[11px] text-slate-700 focus:border-slate-900 focus:outline-none"
                          >
                            {KANBAN_COLUMNS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.title}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
