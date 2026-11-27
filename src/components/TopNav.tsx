import type {User} from 'firebase/auth';
import {BookOpen, Home, LogIn, LogOut, Play, Trophy} from 'lucide-react';
import type {AppTab} from '../types/game';

interface TopNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  user: User | null;
  authLoading: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: {id: AppTab; label: string; icon: React.ComponentType<{className?: string}>}[] = [
  {id: 'dashboard', label: 'داشبورد', icon: Home},
  {id: 'setup', label: 'بازی جدید', icon: Play},
  {id: 'leaderboard', label: 'جدول و رکوردها', icon: Trophy},
  {id: 'rules', label: 'قوانین', icon: BookOpen},
];

export function TopNav({
  activeTab,
  onSelectTab,
  user,
  authLoading,
  onSignIn,
  onSignOut,
}: TopNavProps) {
  return (
    <>
      {/* Desktop 3-Zone Top Bar & Compact Mobile Header */}
      <header className="sticky top-0 z-30 h-[56px] md:h-[68px] bg-[#0D101B]/95 border-b border-white/[0.08] pt-safe">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onSelectTab('dashboard')}
            className="flex items-center gap-2.5 text-right whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-teal-400 rounded-lg"
          >
            <svg
              viewBox="0 0 36 36"
              className="w-8 h-8 shrink-0"
              aria-hidden="true"
            >
              <rect width="36" height="36" rx="9" fill="#151A2C" stroke="#F59E0B" strokeWidth="1.5" />
              <path
                d="M18 6 L24.5 11.5 L29 11.5 L29 22.5 C29 27.5 23.5 31 18 32 C12.5 31 7 27.5 7 22.5 L7 11.5 L11.5 11.5 Z"
                fill="#14B8A6"
                fillOpacity="0.22"
                stroke="#14B8A6"
                strokeWidth="1.5"
                strokeLinejoin="round"
              />
              <circle cx="14" cy="17.5" r="1.7" fill="#F59E0B" />
              <circle cx="22" cy="17.5" r="1.7" fill="#F59E0B" />
              <path d="M13.5 23 Q18 27 22.5 23" fill="none" stroke="#F59E0B" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
            <span className="font-display-brand text-2xl tracking-wide text-white leading-none">
              پانتوچی
            </span>
          </button>

          {/* Zone 2: Desktop Single-Line Navigation Links */}
          <nav aria-label="ناوبری اصلی" className="hidden md:flex items-center gap-7">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive ? 'text-teal-400' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute inset-x-0 -bottom-[17px] h-0.5 bg-teal-400 rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single Primary Account Action */}
          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={onSignOut}
                title={`خروج از حساب ${user.displayName || ''}`}
                aria-label="خروج از حساب کاربری"
                className="inline-flex items-center gap-2 min-h-[40px] px-3.5 py-2 rounded-xl bg-[#151A2C] border border-white/10 hover:border-white/25 text-xs sm:text-sm font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span className="max-w-[110px] truncate">{user.displayName || 'کاربر آنلاین'}</span>
                <LogOut className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={onSignIn}
                className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-teal-500 hover:bg-teal-400 disabled:opacity-60 text-[#0D101B] text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                <span>{authLoading ? 'در حال ورود...' : 'ورود و همگام‌سازی'}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Fixed Bottom Tab Bar (60px + safe-area; combined sticky height ~13% < 15% cap) */}
      <nav
        aria-label="منوی پایین موبایل"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-[#0D101B]/95 border-t border-white/[0.08] pb-safe"
      >
        <div className="grid grid-cols-4 h-[60px]">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 min-h-[44px] transition-colors cursor-pointer ${
                  isActive ? 'text-teal-400' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
