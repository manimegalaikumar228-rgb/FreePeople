import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { CaseStatus, SnsPlatform } from '../types/case';
import { STATUS_STYLES } from '../types/case';

interface StatusBadgeProps {
  status: CaseStatus;
  compact?: boolean;
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, compact }) => {
  const style = STATUS_STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border font-medium whitespace-nowrap shrink-0 ${
        compact ? 'px-1.5 py-0.5 text-[11px]' : 'px-2 py-0.5 text-xs'
      } ${style.badge}`}
    >
      {status === 'Escalated' && <AlertTriangle className="h-3 w-3 shrink-0" />}
      <span>{status}</span>
    </span>
  );
};

export const EscalatedFlag: React.FC = () => (
  <span className="inline-flex items-center gap-1 rounded-md border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[11px] font-medium text-rose-700 whitespace-nowrap shrink-0">
    <AlertTriangle className="h-3 w-3 shrink-0" />
    <span>Escalated Priority</span>
  </span>
);

export const PlatformLabel: React.FC<{ platform: SnsPlatform }> = ({ platform }) => (
  <span className="text-xs font-medium text-slate-700 whitespace-nowrap shrink-0">
    {platform}
  </span>
);

export function formatDate(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
