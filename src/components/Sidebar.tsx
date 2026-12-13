import React, { useState, useRef, useEffect } from 'react';
import {
  Home,
  FolderKanban,
  Briefcase,
  FilePlus2,
  ShieldCheck,
  Sparkles,
  ChevronUp,
  Check,
  RotateCcw,
  X,
} from 'lucide-react';
import type { AppView, TeamMember } from '../types/case';

interface SidebarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  teamRoster: TeamMember[];
  activeUser: TeamMember;
  onSwitchUser: (userId: string) => void;
  pendingApprovalCount: number;
  onOpenAssistant: () => void;
  onResetDemo: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onNavigate,
  teamRoster,
  activeUser,
  onSwitchUser,
  pendingApprovalCount,
  onOpenAssistant,
  onResetDemo,
  mobileOpen,
  onCloseMobile,
}) => {
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const navItems: {
    id: AppView;
    label: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'cases', label: 'Cases', icon: Briefcase },
    { id: 'kanban', label: 'Kanban Board', icon: FolderKanban },
    { id: 'submit', label: 'Submit Case', icon: FilePlus2 },
    {
      id: 'governance',
      label: 'Admin Governance',
      icon: ShieldCheck,
      badge: pendingApprovalCount,
    },
  ];

  const handleNavClick = (view: AppView) => {
    onNavigate(view);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full w-64 flex-col border-r border-slate-200 bg-white">
      {/* Brand Header */}
      <div className="flex h-14 items-center justify-between border-b border-slate-200 px-5 shrink-0">
        <button
          type="button"
          onClick={() => handleNavClick('home')}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 rounded-md"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-slate-900 text-white shrink-0">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-4 w-4"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M12 3l8 4v5c0 5.25-3.4 9.74-8 11-4.6-1.26-8-5.75-8-11V7l8-4z" />
              <path d="M9 12l2 2 4-4" />
            </svg>
          </span>
          <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            FreePeople
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Primary">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive =
            activeView === item.id || (item.id === 'cases' && activeView === 'detail');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavClick(item.id)}
              className={`group flex w-full items-center justify-between rounded-md px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-white' : 'text-slate-500 group-hover:text-slate-900'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {typeof item.badge === 'number' && item.badge > 0 && (
                <span
                  className={`ml-2 inline-flex min-w-[20px] items-center justify-center rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                    isActive
                      ? 'bg-sky-500/20 text-sky-100'
                      : 'bg-sky-50 text-sky-700 border border-sky-200'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Bottom Utility */}
      <div className="border-t border-slate-200 p-3 space-y-2.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            onOpenAssistant();
            onCloseMobile();
          }}
          className="flex w-full items-center justify-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-900 transition-colors hover:border-slate-300 hover:bg-slate-100 whitespace-nowrap"
        >
          <Sparkles className="h-3.5 w-3.5 text-indigo-600 shrink-0" />
          <span>AI Case Assistant</span>
        </button>

        {/* Active User / Role Switcher */}
        <div className="relative" ref={switcherRef}>
          {switcherOpen && (
            <div className="absolute bottom-full left-0 right-0 z-40 mb-1.5 rounded-lg border border-slate-200 bg-white p-1.5 shadow-lg">
              <div className="px-2.5 py-1.5 text-[11px] font-medium text-slate-500 border-b border-slate-100 mb-1">
                Switch active operator
              </div>
              {teamRoster.map((member) => {
                const selected = member.id === activeUser.id;
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => {
                      onSwitchUser(member.id);
                      setSwitcherOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left transition-colors ${
                      selected ? 'bg-slate-100' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="min-w-0 pr-2">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-semibold text-slate-900">
                          {member.name}
                        </span>
                        <span
                          className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide shrink-0 ${
                            member.role === 'Admin'
                              ? 'bg-slate-900 text-white'
                              : 'bg-slate-200 text-slate-700'
                          }`}
                        >
                          {member.role}
                        </span>
                      </div>
                      <div className="truncate text-[11px] text-slate-500">{member.title}</div>
                    </div>
                    {selected && <Check className="h-3.5 w-3.5 text-slate-900 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => setSwitcherOpen((prev) => !prev)}
            className="flex w-full items-center justify-between rounded-md border border-slate-200 bg-white p-2 text-left transition-colors hover:border-slate-300 hover:bg-slate-50"
            aria-expanded={switcherOpen}
            aria-label="Switch active user and role"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 font-mono text-xs font-semibold text-white shrink-0">
                {activeUser.initials}
              </span>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-semibold text-slate-900">
                    {activeUser.name}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide shrink-0 ${
                      activeUser.role === 'Admin'
                        ? 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {activeUser.role === 'Admin' ? 'ADMIN' : 'CASE WORKER'}
                  </span>
                </div>
              </div>
            </div>
            <ChevronUp
              className={`h-4 w-4 text-slate-400 shrink-0 transition-transform ${
                switcherOpen ? 'rotate-180' : ''
              }`}
            />
          </button>
        </div>

        {/* Subtle Demo Data Reset */}
        <div className="flex items-center justify-between px-1 pt-0.5">
          <span className="truncate text-[11px] text-slate-400">{activeUser.email}</span>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-400 hover:text-slate-700 whitespace-nowrap shrink-0 ml-2"
              title="Reset local demo dataset"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0 ml-2">
              <button
                type="button"
                onClick={() => {
                  onResetDemo();
                  setConfirmReset(false);
                }}
                className="text-[11px] font-semibold text-rose-600 hover:text-rose-700 whitespace-nowrap"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-[11px] text-slate-400 hover:text-slate-700 whitespace-nowrap"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden lg:block lg:shrink-0">{sidebarContent}</aside>

      {/* Mobile overlay sidebar */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
