import React, { useState, useMemo } from 'react';
import {
  Search,
  Sparkles,
  ArrowUpRight,
  AlertTriangle,
  Trash2,
  X,
} from 'lucide-react';
import type {
  CaseRecord,
  CaseStatus,
  SnsPlatform,
  TeamMember,
} from '../types/case';
import {
  CASE_STATUSES,
  PLATFORMS,
  STATUS_STYLES,
} from '../types/case';
import { StatusBadge, formatDate } from './StatusBadge';

interface CasesDirectoryProps {
  cases: CaseRecord[];
  teamRoster: TeamMember[];
  activeUser: TeamMember;
  initialStatusFilter: string;
  onClearInitialStatusFilter: () => void;
  onSelectCase: (caseId: string) => void;
  onOpenAssistant: () => void;
  onBulkUpdateStatus: (caseIds: string[], nextStatus: CaseStatus) => void;
  onBulkDelete: (caseIds: string[]) => void;
}

type DirectoryTab = 'table' | 'tiles' | 'my_cases';

export const CasesDirectory: React.FC<CasesDirectoryProps> = ({
  cases,
  teamRoster,
  activeUser,
  initialStatusFilter,
  onClearInitialStatusFilter,
  onSelectCase,
  onOpenAssistant,
  onBulkUpdateStatus,
  onBulkDelete,
}) => {
  const [activeTab, setActiveTab] = useState<DirectoryTab>('table');
  const [searchQuery, setSearchQuery] = useState('');
  const [platformFilter, setPlatformFilter] = useState<string>('ALL');
  const [statusFilter, setStatusFilter] = useState<string>(initialStatusFilter || 'ALL');
  const [hoveredStatus, setHoveredStatus] = useState<CaseStatus | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatusTarget, setBulkStatusTarget] = useState<CaseStatus>('Under Review');

  const isAdmin = activeUser.role === 'Admin';

  const getWorker = (id: string) => teamRoster.find((m) => m.id === id);

  // Sync external filter trigger
  React.useEffect(() => {
    if (initialStatusFilter) {
      setStatusFilter(initialStatusFilter);
      onClearInitialStatusFilter();
    }
  }, [initialStatusFilter, onClearInitialStatusFilter]);

  const filteredCases = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cases.filter((c) => {
      if (activeTab === 'my_cases' && c.assignedToId !== activeUser.id) return false;
      if (platformFilter !== 'ALL' && c.platform !== platformFilter) return false;
      if (statusFilter !== 'ALL') {
        if (statusFilter === 'Escalated') {
          if (c.status !== 'Escalated' && !c.isEscalated) return false;
        } else if (c.status !== statusFilter) {
          return false;
        }
      }
      if (q) {
        const hay = `${c.id} ${c.complainantName} ${c.complainantEmail} ${c.platform} ${c.complaintDetails}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cases, activeTab, activeUser.id, platformFilter, statusFilter, searchQuery]);

  // Analytics counts
  const statusCounts = useMemo(() => {
    return CASE_STATUSES.map((st) => ({
      status: st,
      count: cases.filter((c) => c.status === st).length,
      hex: STATUS_STYLES[st].hex,
    })).filter((s) => s.count > 0);
  }, [cases]);

  const platformCounts = useMemo(() => {
    const maxCount = Math.max(
      1,
      ...PLATFORMS.map((p) => cases.filter((c) => c.platform === p).length)
    );
    return PLATFORMS.map((p) => {
      const count = cases.filter((c) => c.platform === p).length;
      return {
        platform: p,
        count,
        pct: Math.round((count / maxCount) * 100),
      };
    });
  }, [cases]);

  // SVG Donut calculation
  const donutSegments = useMemo(() => {
    const total = cases.length || 1;
    const radius = 56;
    const circumference = 2 * Math.PI * radius;
    let cumulativeOffset = 0;

    return statusCounts.map((item) => {
      const fraction = item.count / total;
      const strokeLength = fraction * circumference;
      const segment = {
        ...item,
        circumference,
        strokeLength,
        offset: -cumulativeOffset,
      };
      cumulativeOffset += strokeLength;
      return segment;
    });
  }, [cases.length, statusCounts]);

  const hoveredItem = hoveredStatus
    ? statusCounts.find((s) => s.status === hoveredStatus)
    : null;

  const toggleSelection = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleAllVisible = () => {
    const visibleIds = filteredCases.map((c) => c.id);
    const allSelected =
      visibleIds.length > 0 && visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleIds);
    }
  };

  const hasActiveFilters =
    searchQuery.trim() !== '' || platformFilter !== 'ALL' || statusFilter !== 'ALL';

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Cases Directory
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Operational docket across all 6 monitored SNS platforms ·{' '}
            <span className="font-mono tabular-nums">{cases.length}</span> total records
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

      {/* Top Analytics Card */}
      <section
        className="rounded-lg border border-slate-200 bg-white p-5"
        aria-label="Case Analytics"
      >
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          {/* Donut Chart: Cases by Status */}
          <div className="lg:col-span-7 flex flex-col sm:flex-row items-center gap-6">
            <div className="relative h-40 w-40 shrink-0">
              <svg viewBox="0 0 144 144" className="h-full w-full -rotate-90">
                <circle
                  cx="72"
                  cy="72"
                  r="56"
                  fill="none"
                  stroke="#f1f5f9"
                  strokeWidth="16"
                />
                {donutSegments.map((seg) => {
                  const isActive =
                    statusFilter === seg.status || hoveredStatus === seg.status;
                  return (
                    <circle
                      key={seg.status}
                      cx="72"
                      cy="72"
                      r="56"
                      fill="none"
                      stroke={seg.hex}
                      strokeWidth={isActive ? 20 : 16}
                      strokeDasharray={`${Math.max(0, seg.strokeLength - 1.5)} ${
                        seg.circumference
                      }`}
                      strokeDashoffset={seg.offset}
                      className="cursor-pointer transition-all duration-150"
                      onMouseEnter={() => setHoveredStatus(seg.status)}
                      onMouseLeave={() => setHoveredStatus(null)}
                      onClick={() =>
                        setStatusFilter((prev) =>
                          prev === seg.status ? 'ALL' : seg.status
                        )
                      }
                    />
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                  {hoveredItem ? hoveredItem.count : cases.length}
                </span>
                <span className="text-[11px] font-medium text-slate-500 leading-tight max-w-[84px] truncate">
                  {hoveredItem ? STATUS_STYLES[hoveredItem.status].shortLabel : 'Total Cases'}
                </span>
              </div>
            </div>

            <div className="flex-1 w-full">
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-xs font-semibold text-slate-900">
                  Cases by Status
                </h2>
                {statusFilter !== 'ALL' && (
                  <button
                    type="button"
                    onClick={() => setStatusFilter('ALL')}
                    className="text-[11px] font-medium text-slate-500 hover:text-slate-900"
                  >
                    Clear filter
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                {statusCounts.map((item) => {
                  const selected = statusFilter === item.status;
                  return (
                    <button
                      key={item.status}
                      type="button"
                      onMouseEnter={() => setHoveredStatus(item.status)}
                      onMouseLeave={() => setHoveredStatus(null)}
                      onClick={() =>
                        setStatusFilter((prev) =>
                          prev === item.status ? 'ALL' : item.status
                        )
                      }
                      className={`flex items-center justify-between rounded-md px-2 py-1.5 text-left text-xs transition-colors ${
                        selected
                          ? 'bg-slate-900 text-white'
                          : 'hover:bg-slate-50 text-slate-700'
                      }`}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <span
                          className="h-2.5 w-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: item.hex }}
                        />
                        <span className="truncate">{item.status}</span>
                      </span>
                      <span
                        className={`ml-2 font-mono text-xs font-semibold tabular-nums shrink-0 ${
                          selected ? 'text-white' : 'text-slate-900'
                        }`}
                      >
                        {item.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Platform Breakdown */}
          <div className="lg:col-span-5 lg:border-l lg:border-slate-200 lg:pl-6">
            <div className="mb-2.5 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-slate-900">
                Breakdown by SNS Platform
              </h2>
              {platformFilter !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setPlatformFilter('ALL')}
                  className="text-[11px] font-medium text-slate-500 hover:text-slate-900"
                >
                  All platforms
                </button>
              )}
            </div>
            <div className="space-y-2">
              {platformCounts.map((item) => {
                const selected = platformFilter === item.platform;
                return (
                  <button
                    key={item.platform}
                    type="button"
                    onClick={() =>
                      setPlatformFilter((prev) =>
                        prev === item.platform ? 'ALL' : item.platform
                      )
                    }
                    className={`flex w-full items-center gap-3 rounded-md px-2 py-1 text-xs transition-colors ${
                      selected ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <span className="w-20 text-left font-medium text-slate-700 truncate">
                      {item.platform}
                    </span>
                    <div className="flex-1 h-2 rounded-sm bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-sm transition-all ${
                          selected ? 'bg-slate-900' : 'bg-slate-600'
                        }`}
                        style={{ width: `${item.pct}%` }}
                      />
                    </div>
                    <span className="w-6 text-right font-mono font-semibold text-slate-900 tabular-nums">
                      {item.count}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Sub-navigation Tabs + Filter Bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Segmented Sub-navigation */}
        <div
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 self-start"
          role="tablist"
          aria-label="Case view mode"
        >
          {(
            [
              { id: 'table', label: 'Table' },
              { id: 'tiles', label: 'Tiles' },
              {
                id: 'my_cases',
                label: `My Cases (${
                  cases.filter((c) => c.assignedToId === activeUser.id).length
                })`,
              },
            ] as { id: DirectoryTab; label: string }[]
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search & Filters */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px] sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search ID, complainant, details..."
              className="w-full rounded-md border border-slate-200 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <select
            value={platformFilter}
            onChange={(e) => setPlatformFilter(e.target.value)}
            aria-label="Filter by platform"
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-slate-900 focus:outline-none"
          >
            <option value="ALL">All Platforms</option>
            {PLATFORMS.map((p: SnsPlatform) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by case status"
            className="rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-slate-900 focus:outline-none"
          >
            <option value="ALL">All Statuses</option>
            {CASE_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setPlatformFilter('ALL');
                setStatusFilter('ALL');
              }}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900"
            >
              <X className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Admin Bulk Action Bar */}
      {isAdmin && selectedIds.length > 0 && activeTab !== 'tiles' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-300 bg-slate-100 px-4 py-2.5">
          <div className="text-xs font-semibold text-slate-900">
            <span className="font-mono tabular-nums">{selectedIds.length}</span> case
            {selectedIds.length === 1 ? '' : 's'} selected (Admin bulk controls)
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={bulkStatusTarget}
              onChange={(e) => setBulkStatusTarget(e.target.value as CaseStatus)}
              aria-label="Bulk status target"
              className="rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-800"
            >
              {CASE_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                onBulkUpdateStatus(selectedIds, bulkStatusTarget);
                setSelectedIds([]);
              }}
              className="rounded-md bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Apply Status
            </button>
            <button
              type="button"
              onClick={() => {
                onBulkDelete(selectedIds);
                setSelectedIds([]);
              }}
              className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-white px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete Records</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs font-medium text-slate-600 hover:text-slate-900 px-1.5"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Results View */}
      {filteredCases.length === 0 ? (
        <div className="rounded-lg border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-900">No matching cases</p>
          <p className="mt-1 text-xs text-slate-500">
            Adjust your platform, status, or search filter to view records.
          </p>
        </div>
      ) : activeTab === 'tiles' ? (
        /* Clean Minimalist Tiles View (No stock gradient images, no badge sandwich) */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filteredCases.map((c) => {
            const worker = getWorker(c.assignedToId);
            return (
              <div
                key={c.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => onSelectCase(c.id)}
                      className="font-mono text-sm font-semibold text-slate-900 hover:underline underline-offset-2 text-left"
                    >
                      {c.id}
                    </button>
                    <StatusBadge status={c.status} compact />
                  </div>

                  <div className="mt-3">
                    <div className="text-sm font-semibold text-slate-900">
                      {c.complainantName}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">{c.platform}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{formatDate(c.requestDate)}</span>
                      {c.isEscalated && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                            <AlertTriangle className="h-3 w-3" />
                            Escalated
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <p className="mt-3 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                    {c.complaintDetails}
                  </p>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="flex h-6 w-6 items-center justify-center rounded bg-slate-100 font-mono text-[10px] font-semibold text-slate-700 shrink-0">
                      {worker?.initials ?? '—'}
                    </span>
                    <span className="truncate text-xs text-slate-600">
                      {worker?.name ?? 'Unassigned'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectCase(c.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-slate-900 hover:text-indigo-700 whitespace-nowrap shrink-0"
                  >
                    <span>View Case</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* High-Density Table View (Table & My Cases) */
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                {isAdmin && (
                  <th className="w-10 px-4 py-3">
                    <input
                      type="checkbox"
                      aria-label="Select all visible cases"
                      checked={
                        filteredCases.length > 0 &&
                        filteredCases.every((c) => selectedIds.includes(c.id))
                      }
                      onChange={toggleAllVisible}
                      className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                    />
                  </th>
                )}
                <th className="px-4 py-3 whitespace-nowrap">Case ID</th>
                <th className="px-4 py-3 whitespace-nowrap">Complainant</th>
                <th className="px-4 py-3 whitespace-nowrap">Platform</th>
                <th className="px-4 py-3 whitespace-nowrap">Account</th>
                <th className="px-4 py-3 whitespace-nowrap">Status</th>
                <th className="px-4 py-3 whitespace-nowrap">Assigned To</th>
                <th className="px-4 py-3 text-right whitespace-nowrap">Submitted</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-xs">
              {filteredCases.map((c) => {
                const worker = getWorker(c.assignedToId);
                return (
                  <tr
                    key={c.id}
                    className="group transition-colors hover:bg-slate-50/80"
                  >
                    {isAdmin && (
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          aria-label={`Select case ${c.id}`}
                          checked={selectedIds.includes(c.id)}
                          onChange={() => toggleSelection(c.id)}
                          className="h-3.5 w-3.5 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                        />
                      </td>
                    )}
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onSelectCase(c.id)}
                          className="font-mono font-semibold text-slate-900 hover:underline underline-offset-2"
                        >
                          {c.id}
                        </button>
                        {c.isEscalated && c.status !== 'Escalated' && (
                          <span title="Escalated Priority">
                            <AlertTriangle className="h-3.5 w-3.5 text-rose-600 shrink-0" />
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => onSelectCase(c.id)}
                        className="text-left font-medium text-slate-900 hover:underline underline-offset-2"
                      >
                        {c.complainantName}
                      </button>
                      <div className="text-[11px] text-slate-500">{c.complainantEmail}</div>
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-700 whitespace-nowrap">
                      {c.platform}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {c.accountStatus}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={c.status} />
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded bg-slate-100 font-mono text-[10px] font-semibold text-slate-700 shrink-0">
                          {worker?.initials ?? '—'}
                        </span>
                        <span className="text-slate-700">{worker?.name ?? 'Unassigned'}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-slate-500 tabular-nums whitespace-nowrap">
                      {formatDate(c.requestDate)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
