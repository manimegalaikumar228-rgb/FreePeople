export const PLATFORMS = [
  'Instagram',
  'TikTok',
  'X',
  'YouTube',
  'WhatsApp',
  'Facebook',
] as const;

export type SnsPlatform = (typeof PLATFORMS)[number];

export const ACCOUNT_STATUSES = [
  'Available',
  'No information',
  'Not available',
] as const;

export type AccountStatus = (typeof ACCOUNT_STATUSES)[number];

export const CASE_STATUSES = [
  'Under Review',
  'Platform Response Pending',
  'In Mediation',
  'Escalated',
  'Pending Admin Approval',
  'Decision Issued - Upheld',
  'Decision Issued - Overturned',
  'Closed - Resolved',
] as const;

export type CaseStatus = (typeof CASE_STATUSES)[number];

export type UserRole = 'Admin' | 'Case Worker';

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  title: string;
  initials: string;
}

export interface CaseComment {
  id: string;
  authorName: string;
  authorRole: UserRole;
  timestamp: string;
  text: string;
  type?: 'comment' | 'approval_rejection' | 'escalation' | 'system';
}

export interface MediatorDecision {
  outcome: 'Upheld' | 'Overturned' | 'Settled / Resolved';
  notes: string;
  decidedBy: string;
  decidedAt: string;
}

export interface CaseRecord {
  id: string;
  complainantName: string;
  complainantEmail: string;
  platform: SnsPlatform;
  accountStatus: AccountStatus;
  requestDate: string;
  complaintDetails: string;
  evidenceFileName?: string;
  assignedToId: string;
  status: CaseStatus;
  isEscalated: boolean;
  aiSummary?: string;
  mediatorDecision?: MediatorDecision;
  adminReviewNote?: string;
  comments: CaseComment[];
}

export type AppView = 'home' | 'cases' | 'kanban' | 'submit' | 'governance' | 'detail';

export type OutreachTone =
  | 'Formal Legal'
  | 'Urgent Escalation'
  | 'Empathetic Complainant Support';

export const STATUS_STYLES: Record<
  CaseStatus,
  { badge: string; hex: string; shortLabel: string }
> = {
  'Under Review': {
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    hex: '#64748b',
    shortLabel: 'Under Review',
  },
  'Platform Response Pending': {
    badge: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    hex: '#4f46e5',
    shortLabel: 'Platform Pending',
  },
  'In Mediation': {
    badge: 'bg-amber-50 text-amber-700 border-amber-200',
    hex: '#d97706',
    shortLabel: 'In Mediation',
  },
  Escalated: {
    badge: 'bg-rose-50 text-rose-700 border-rose-200',
    hex: '#e11d48',
    shortLabel: 'Escalated',
  },
  'Pending Admin Approval': {
    badge: 'bg-sky-50 text-sky-700 border-sky-200',
    hex: '#0284c7',
    shortLabel: 'Admin Approval',
  },
  'Decision Issued - Upheld': {
    badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    hex: '#059669',
    shortLabel: 'Upheld',
  },
  'Decision Issued - Overturned': {
    badge: 'bg-orange-50 text-orange-700 border-orange-200',
    hex: '#ea580c',
    shortLabel: 'Overturned',
  },
  'Closed - Resolved': {
    badge: 'bg-teal-50 text-teal-800 border-teal-200',
    hex: '#0d9488',
    shortLabel: 'Closed',
  },
};

export const PLATFORM_CONTACT_EMAILS: Record<SnsPlatform, string> = {
  Instagram: 'escalations@support.instagram.com',
  TikTok: 'trust-appeals@tiktok.com',
  X: 'safety-escalations@x.com',
  YouTube: 'creator-policy-appeals@youtube.com',
  WhatsApp: 'escalations@support.whatsapp.com',
  Facebook: 'oversight-escalations@fb.com',
};

export interface AiQuotaStatus {
  configured: boolean;
  remainingVisitor: number;
  visitorLimit: number;
  remainingDaily: number;
  dailyLimit: number;
  exhaustedReason: 'none' | 'api_key_missing' | 'visitor_limit' | 'daily_limit';
}
