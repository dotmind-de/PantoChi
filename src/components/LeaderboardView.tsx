import type {User} from 'firebase/auth';
import {
  Cloud,
  CloudOff,
  LogIn,
  RefreshCw,
  Search,
  Timer,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import {motion} from 'motion/react';
import {useMemo, useState} from 'react';
import {CATEGORY_LIST, DIFFICULTY_META, getCategoryById} from '../data/wordBank';
import {
  formatDurationSeconds,
  sortMatchResults,
  sortSpeedRecords,
  toPersianDigits,
} from '../game/engine';
import type {
  Difficulty,
  MatchResultSummary,
  PublicProfileSummary,
  SpeedRecord,
} from '../types/game';

interface LeaderboardViewProps {
  user: User | null;
  isOnline: boolean;
  isSyncing: boolean;
  pendingSyncCount: number;
  onSyncNow: () => void;
  onSignIn: () => void;
  speedRecords: SpeedRecord[];
  matchResults: MatchResultSummary[];
  profiles: PublicProfileSummary[];
  onDeleteSpeedRecord: (id: string) => void;
  onDeleteMatchResult: (id: string) => void;
}

type LeaderboardTab = 'speed' | 'matches' | 'players';

export function LeaderboardView({
  user,
  isOnline,
  isSyncing,
  pendingSyncCount,
  onSyncNow,
  onSignIn,
  speedRecords,
  matchResults,
  profiles,
  onDeleteSpeedRecord,
  onDeleteMatchResult,
}: LeaderboardViewProps) {
  const [activeSubTab, setActiveSubTab] = useState<LeaderboardTab>('speed');
  const [difficultyFilter, setDifficultyFilter] = useState<'all' | Difficulty>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'online' | 'local'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredSpeedRecords = useMemo(() => {
    const q = searchQuery.trim();
    return sortSpeedRecords(
      speedRecords.filter((rec) => {
        if (difficultyFilter !== 'all' && rec.difficulty !== difficultyFilter) return false;
        if (categoryFilter !== 'all' && rec.categoryId !== categoryFilter) return false;
        if (sourceFilter === 'online' && rec.source !== 'online') return false;
        if (sourceFilter === 'local' && rec.source !== 'local') return false;
        if (q && !rec.playerName.includes(q) && !rec.teamName.includes(q) && !rec.word.includes(q)) {
          return false;
        }
        return true;
      }),
    );
  }, [speedRecords, difficultyFilter, categoryFilter, sourceFilter, searchQuery]);

  const filteredMatches = useMemo(() => {
    const q = searchQuery.trim();
    return sortMatchResults(
      matchResults.filter((m) => {
        if (sourceFilter === 'online' && m.source !== 'online') return false;
        if (sourceFilter === 'local' && m.source !== 'local') return false;
        if (q && !m.winnerTeamName.includes(q)) return false;
        return true;
      }),
    );
  }, [matchResults, sourceFilter, searchQuery]);

  const filteredProfiles = useMemo(() => {
    const q = searchQuery.trim();
    return profiles.filter((p) => (!q ? true : p.displayName.includes(q)));
  }, [profiles, searchQuery]);

  const canDeleteRecord = (ownerId: string, source: string) => {
    if (source === 'local') return true;
    if (source === 'online' && user && ownerId === user.uid) return true;
    return false;
  };

  return (
    <motion.div
      initial={{opacity: 0, y: 10}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2}}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6 pb-28 md:pb-12"
    >
      {/* Header + Cloud Sync Status Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
            جدول امتیازات و رکوردهای زمانی
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            مشاهده سریع‌ترین حدس‌ها، رتبه‌بندی تیم‌ها و مدیریت نتایج همگام‌شده آنلاین و آفلاین
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {!isOnline ? (
            <div className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-xs sm:text-sm font-medium text-amber-300">
              <CloudOff className="w-4 h-4" />
              <span>آفلاین ({toPersianDigits(pendingSyncCount)} در صف همگام‌سازی)</span>
            </div>
          ) : !user ? (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0D101B] font-bold text-sm transition-colors cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>ورود با گوگل برای ثبت آنلاین</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSyncNow}
              disabled={isSyncing}
              className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#151A2C] border border-white/15 hover:border-teal-400/50 text-sm font-medium text-teal-300 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>
                {isSyncing
                  ? 'در حال همگام‌سازی...'
                  : pendingSyncCount > 0
                    ? `همگام‌سازی (${toPersianDigits(pendingSyncCount)} رکورد جدید)`
                    : 'بروزرسانی دیتابیس آنلاین'}
              </span>
            </button>
          )}
        </div>
      </div>

      {/* Sub-navigation Tabs + Filters */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div
          role="tablist"
          aria-label="بخش‌های جدول امتیازات"
          className="inline-flex p-1 rounded-xl bg-[#151A2C] border border-white/[0.08] self-start overflow-x-auto max-w-full"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'speed'}
            onClick={() => setActiveSubTab('speed')}
            className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
              activeSubTab === 'speed' ? 'bg-teal-500 text-[#0D101B]' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Timer className="w-4 h-4" />
            <span>رکوردهای زمانی</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'matches'}
            onClick={() => setActiveSubTab('matches')}
            className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
              activeSubTab === 'matches' ? 'bg-teal-500 text-[#0D101B]' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Trophy className="w-4 h-4" />
            <span>نتایج مسابقات</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeSubTab === 'players'}
            onClick={() => setActiveSubTab('players')}
            className={`inline-flex items-center gap-2 min-h-[40px] px-4 rounded-lg text-xs sm:text-sm font-bold transition-colors whitespace-nowrap cursor-pointer ${
              activeSubTab === 'players' ? 'bg-teal-500 text-[#0D101B]' : 'text-slate-300 hover:text-white'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>برترین کاربران</span>
          </button>
        </div>

        {/* Search & Filter Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-none sm:w-52">
            <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="جستجوی نام، تیم یا کلمه..."
              aria-label="جستجو در جدول امتیازات"
              className="w-full min-h-[44px] pr-9 pl-3 rounded-xl bg-[#151A2C] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400"
            />
          </div>

          {activeSubTab === 'speed' && (
            <>
              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value as 'all' | Difficulty)}
                aria-label="فیلتر سطح سختی"
                className="min-h-[44px] px-3 rounded-xl bg-[#151A2C] border border-white/10 text-xs sm:text-sm text-white"
              >
                <option value="all">همه سطوح</option>
                <option value="easy">آسان (۲ امـ)</option>
                <option value="medium">متوسط (۴ امـ)</option>
                <option value="hard">سخت (۶ امـ)</option>
              </select>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="فیلتر دسته‌بندی"
                className="min-h-[44px] px-3 rounded-xl bg-[#151A2C] border border-white/10 text-xs sm:text-sm text-white"
              >
                <option value="all">همه موضوعات</option>
                {CATEGORY_LIST.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </>
          )}

          {activeSubTab !== 'players' && (
            <select
              value={sourceFilter}
              onChange={(e) => setSourceFilter(e.target.value as 'all' | 'online' | 'local')}
              aria-label="فیلتر منبع داده"
              className="min-h-[44px] px-3 rounded-xl bg-[#151A2C] border border-white/10 text-xs sm:text-sm text-white"
            >
              <option value="all">همه رکوردها</option>
              <option value="online">فقط آنلاین کلود</option>
              <option value="local">فقط محلی دستگاه</option>
            </select>
          )}
        </div>
      </div>

      {/* TAB 1: SPEED RECORDS */}
      {activeSubTab === 'speed' && (
        <section className="rounded-2xl bg-[#151A2C] border border-white/[0.08] overflow-hidden">
          {filteredSpeedRecords.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              رکوردی با این فیلتر یافت نشد. یک بازی جدید شروع کنید تا رکوردهای سرعتی شما ثبت شوند!
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                    <th className="py-3.5 px-4 font-medium">رتبه</th>
                    <th className="py-3.5 px-4 font-medium">کلمه و دسته‌بندی</th>
                    <th className="py-3.5 px-4 font-medium">بازیکن و تیم</th>
                    <th className="py-3.5 px-4 font-medium">زمان حدس</th>
                    <th className="py-3.5 px-4 font-medium">امتیاز</th>
                    <th className="py-3.5 px-4 font-medium">وضعیت</th>
                    <th className="py-3.5 px-4 font-medium text-left">مدیریت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {filteredSpeedRecords.map((rec, idx) => (
                    <tr key={rec.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4 font-bold tabular-nums text-slate-300">
                        {toPersianDigits(idx + 1)}
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-bold text-white">{rec.word}</p>
                        <p className="text-xs text-slate-400">
                          {getCategoryById(rec.categoryId)?.name || rec.categoryId} · {DIFFICULTY_META[rec.difficulty].label}
                        </p>
                      </td>
                      <td className="py-3.5 px-4">
                        <p className="font-medium text-slate-100">{rec.playerName}</p>
                        <p className="text-xs text-slate-400">{rec.teamName}</p>
                      </td>
                      <td className="py-3.5 px-4 font-extrabold text-amber-400 tabular-nums whitespace-nowrap">
                        {formatDurationSeconds(rec.durationMs)}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-teal-400 tabular-nums whitespace-nowrap">
                        +{toPersianDigits(rec.points)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-400 whitespace-nowrap">
                        {rec.pendingSync ? (
                          <span className="text-amber-300">در انتظار همگام‌سازی</span>
                        ) : rec.source === 'online' ? (
                          <span className="inline-flex items-center gap-1 text-teal-300">
                            <Cloud className="w-3.5 h-3.5" /> آنلاین
                          </span>
                        ) : rec.source === 'local' ? (
                          <span>ذخیره محلی</span>
                        ) : (
                          <span>رکورد جهانی</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-left">
                        {canDeleteRecord(rec.ownerId, rec.source) ? (
                          <button
                            type="button"
                            onClick={() => onDeleteSpeedRecord(rec.id)}
                            aria-label={`حذف رکورد ${rec.word}`}
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/5 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <span className="text-xs text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: MATCH RESULTS */}
      {activeSubTab === 'matches' && (
        <section className="rounded-2xl bg-[#151A2C] border border-white/[0.08] overflow-hidden">
          {filteredMatches.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-400">
              هنوز نتیجه‌ای برای مسابقات ثبت نشده است.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse">
                <thead>
                  <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                    <th className="py-3.5 px-4 font-medium">رتبه</th>
                    <th className="py-3.5 px-4 font-medium">تیم برنده</th>
                    <th className="py-3.5 px-4 font-medium">امتیاز برنده</th>
                    <th className="py-3.5 px-4 font-medium">جزئیات بازی</th>
                    <th className="py-3.5 px-4 font-medium">بهترین زمان</th>
                    <th className="py-3.5 px-4 font-medium">وضعیت</th>
                    <th className="py-3.5 px-4 font-medium text-left">مدیریت</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06] text-sm">
                  {filteredMatches.map((m, idx) => (
                    <tr key={m.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3.5 px-4 font-bold tabular-nums text-slate-300">
                        {toPersianDigits(idx + 1)}
                      </td>
                      <td className="py-3.5 px-4 font-bold text-white">{m.winnerTeamName}</td>
                      <td className="py-3.5 px-4 font-extrabold text-teal-400 tabular-nums">
                        {toPersianDigits(m.winnerScore)} امتیاز
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-300 tabular-nums">
                        {toPersianDigits(m.teamCount)} تیم / {toPersianDigits(m.rounds)} دور / {toPersianDigits(m.totalGuessed)} حدس
                      </td>
                      <td className="py-3.5 px-4 font-semibold text-amber-400 tabular-nums">
                        {m.fastestGuessMs > 0 ? formatDurationSeconds(m.fastestGuessMs) : '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-400">
                        {m.pendingSync
                          ? 'در صف همگام‌سازی'
                          : m.source === 'online'
                            ? 'آنلاین'
                            : m.source === 'local'
                              ? 'محلی'
                              : 'جدول عمومی'}
                      </td>
                      <td className="py-3.5 px-4 text-left">
                        {canDeleteRecord(m.ownerId, m.source) ? (
                          <button
                            type="button"
                            onClick={() => onDeleteMatchResult(m.id)}
                            aria-label={`حذف نتیجه مسابقه ${m.winnerTeamName}`}
                            className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/5 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        ) : (
                          <span className="text-xs text-slate-600">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: TOP PLAYERS */}
      {activeSubTab === 'players' && (
        <section className="rounded-2xl bg-[#151A2C] border border-white/[0.08] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-right border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                  <th className="py-3.5 px-4 font-medium">رتبه</th>
                  <th className="py-3.5 px-4 font-medium">نام بازیکن</th>
                  <th className="py-3.5 px-4 font-medium">مجموع امتیاز</th>
                  <th className="py-3.5 px-4 font-medium">مسابقات</th>
                  <th className="py-3.5 px-4 font-medium">حدس‌های موفق</th>
                  <th className="py-3.5 px-4 font-medium">بهترین رکورد سرعت</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {filteredProfiles.map((p, idx) => (
                  <tr key={p.uid} className="hover:bg-white/[0.02] transition-colors">
                    <td className="py-3.5 px-4 font-bold tabular-nums text-slate-300">
                      {toPersianDigits(idx + 1)}
                    </td>
                    <td className="py-3.5 px-4 font-bold text-white">{p.displayName}</td>
                    <td className="py-3.5 px-4 font-extrabold text-teal-400 tabular-nums">
                      {toPersianDigits(p.totalScore)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-300 tabular-nums">
                      {toPersianDigits(p.gamesPlayed)}
                    </td>
                    <td className="py-3.5 px-4 text-slate-300 tabular-nums">
                      {toPersianDigits(p.totalWordsGuessed)}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-amber-400 tabular-nums">
                      {p.bestGuessTimeMs > 0 ? formatDurationSeconds(p.bestGuessTimeMs) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </motion.div>
  );
}
