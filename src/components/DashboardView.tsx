import type {User} from 'firebase/auth';
import {
  Cloud,
  CloudOff,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Timer,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import {motion} from 'motion/react';
import {useMemo, useState} from 'react';
import {CATEGORY_LIST, DIFFICULTY_META, getCategoryById, getWordBankStats} from '../data/wordBank';
import {formatDurationSeconds, sanitizeUserText, sortSpeedRecords, toPersianDigits} from '../game/engine';
import type {LocalCumulativeStats} from '../services/storage';
import type {
  ActiveMatchState,
  Difficulty,
  MatchResultSummary,
  SpeedRecord,
  WordItem,
} from '../types/game';
import {CategoryIcon} from './CategoryIcon';
import {PWAInstallButton} from './PWAInstallButton';

interface DashboardViewProps {
  isOnline: boolean;
  user: User | null;
  pendingSyncCount: number;
  isSyncing: boolean;
  onSyncNow: () => void;
  onSignIn: () => void;
  savedMatch: ActiveMatchState | null;
  onResumeMatch: () => void;
  onDiscardSavedMatch: () => void;
  onStartNewSetup: (preselectedCategoryId?: string) => void;
  onOpenLeaderboard: () => void;
  localStats: LocalCumulativeStats;
  speedRecords: SpeedRecord[];
  matchResults: MatchResultSummary[];
  customWords: WordItem[];
  onAddCustomWord: (word: Omit<WordItem, 'id' | 'isCustom'>) => void;
  onDeleteCustomWord: (id: string) => void;
  onOpenPrivacy: (tab?: 'controls' | 'policy' | 'about') => void;
}

export function DashboardView({
  isOnline,
  user,
  pendingSyncCount,
  isSyncing,
  onSyncNow,
  onSignIn,
  savedMatch,
  onResumeMatch,
  onDiscardSavedMatch,
  onStartNewSetup,
  onOpenLeaderboard,
  localStats,
  speedRecords,
  matchResults,
  customWords,
  onAddCustomWord,
  onDeleteCustomWord,
  onOpenPrivacy,
}: DashboardViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [showAddWordModal, setShowAddWordModal] = useState(false);
  const [newWordText, setNewWordText] = useState('');
  const [newWordCategory, setNewWordCategory] = useState(CATEGORY_LIST[0].id);
  const [newWordDifficulty, setNewWordDifficulty] = useState<Difficulty>('medium');
  const [wordError, setWordError] = useState('');
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const bankStats = useMemo(() => getWordBankStats(customWords), [customWords]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim();
    if (!q) return CATEGORY_LIST;
    return CATEGORY_LIST.filter(
      (cat) => cat.name.includes(q) || cat.description.includes(q),
    );
  }, [searchQuery]);

  const topRecords = useMemo(() => sortSpeedRecords(speedRecords).slice(0, 4), [speedRecords]);
  const recentMatches = useMemo(
    () => [...matchResults].sort((a, b) => b.createdAt - a.createdAt).slice(0, 4),
    [matchResults],
  );

  const bestRecordDisplay = useMemo(() => {
    if (localStats.bestGuessTimeMs && localStats.bestGuessTimeMs > 0) {
      return formatDurationSeconds(localStats.bestGuessTimeMs);
    }
    if (topRecords[0]) {
      return formatDurationSeconds(topRecords[0].durationMs);
    }
    return 'ثبت نشده';
  }, [localStats.bestGuessTimeMs, topRecords]);

  const handleSubmitCustomWord = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeUserText(newWordText, 80);
    if (cleaned.length < 2) {
      setWordError('لطفاً یک کلمه یا عبارت فارسی معتبر (حداقل ۲ حرف) وارد کنید.');
      return;
    }
    if (newWordText.trim().length > 80) {
      setWordError('طول کلمه نباید بیش از ۸۰ کاراکتر باشد.');
      return;
    }
    onAddCustomWord({
      text: cleaned,
      categoryId: newWordCategory,
      difficulty: newWordDifficulty,
    });
    setNewWordText('');
    setWordError('');
    setShowAddWordModal(false);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8 pb-24 md:pb-12">
      {/* Hero Stage Showcase */}
      <motion.section
        initial={{opacity: 0, y: 12}}
        animate={{opacity: 1, y: 0}}
        transition={{duration: 0.25}}
        className="relative overflow-hidden rounded-3xl bg-[#151A2C] border border-white/[0.08] min-h-[300px] sm:min-h-[340px] flex items-center"
      >
        {!heroImgFailed ? (
          <img
            src="/src/assets/images/hero_pantomime_stage_1795698388458.jpg"
            alt="صحنه نمایش پانتومیم پانتوچی"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover object-left opacity-85"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-l from-[#151A2C] via-[#132035] to-[#0D101B]" />
        )}
        {/* Measured scrim ensuring >= 4.5:1 text contrast on right half for RTL */}
        <div className="absolute inset-0 bg-gradient-to-l from-[#0D101B]/95 via-[#0D101B]/80 to-[#0D101B]/25" />

        <div className="relative z-10 w-full lg:w-3/5 p-6 sm:p-10 space-y-5">
          <div className="text-xs sm:text-sm text-teal-400 font-medium flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <span>{toPersianDigits(bankStats.totalWords.toLocaleString('en-US'))} کلمه اختصاصی</span>
            <span className="text-white/25" aria-hidden="true">|</span>
            <span>{toPersianDigits(bankStats.categoryCount)} دسته‌بندی موضوعی</span>
            <span className="text-white/25" aria-hidden="true">|</span>
            <span>آنلاین و آفلاین</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-white leading-tight">
            صحنه را به دست بگیرید، بی‌کلام برنده شوید
          </h1>

          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-xl">
            پانتومیم حرفه‌ای فارسی برای دورهمی‌ها با سه سطح امتیازدهی (۲، ۴ و ۶ امتیازی)، ثبت رکورد سرعتی، قوانین خطا و همگام‌سازی خودکار با دیتابیس ابری.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              data-start="true"
              onClick={() => onStartNewSetup()}
              className="inline-flex items-center justify-center gap-2.5 min-h-[48px] px-6 py-3 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0D101B] font-bold text-sm sm:text-base transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>شروع بازی جدید</span>
            </button>

            <PWAInstallButton />
          </div>

          {/* Ownership Attribution & EU GDPR Trust Line */}
          <div className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-300">
            <span>
              مالکیت اپلیکیشن: <strong className="text-white">رضا عالمی</strong> و وب‌سایت{' '}
              <a
                href="https://www.dotMind.de"
                target="_blank"
                rel="noopener noreferrer"
                className="text-teal-400 hover:text-teal-300 underline font-semibold"
              >
                www.dotMind.de
              </a>
            </span>
            <span className="text-white/25" aria-hidden="true">|</span>
            <button
              type="button"
              onClick={() => onOpenPrivacy('controls')}
              className="inline-flex items-center gap-1 text-slate-300 hover:text-teal-300 transition-colors cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-teal-400" />
              <span>منطبق با GDPR اروپا</span>
            </button>
          </div>
        </div>
      </motion.section>

      {/* Resume Interrupted Match Banner (Only if an unfinished match exists) */}
      {savedMatch && savedMatch.phase !== 'gameover' && (
        <section className="rounded-2xl bg-[#151A2C] border border-amber-500/30 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-bold text-amber-400">
              یک مسابقه ناتمام ذخیره شده دارید
            </h2>
            <p className="text-sm text-slate-300">
              دور {toPersianDigits(savedMatch.currentRound)} از {toPersianDigits(savedMatch.config.rounds)}
              {' | '}
              {savedMatch.teams.map((t) => `${t.name} (${toPersianDigits(t.score)})`).join(' / ')}
            </p>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onResumeMatch}
              className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0D101B] font-bold text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>ادامه مسابقه</span>
            </button>
            <button
              type="button"
              onClick={onDiscardSavedMatch}
              aria-label="حذف مسابقه ناتمام"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-white/10 text-slate-400 hover:text-rose-400 hover:border-rose-400/30 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </section>
      )}

      {/* 4-Column Dashboard KPI Strip */}
      <section aria-label="آمار کلی داشبورد" className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-5 space-y-1.5">
          <p className="text-xs text-slate-400">کل بانک کلمات فعال</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-white tabular-nums">
            {toPersianDigits(bankStats.totalWords.toLocaleString('en-US'))}
          </p>
          <p className="text-xs text-slate-400 tabular-nums">
            آسان {toPersianDigits(bankStats.byDifficulty.easy)} / متوسط {toPersianDigits(bankStats.byDifficulty.medium)} / سخت {toPersianDigits(bankStats.byDifficulty.hard)}
          </p>
        </div>

        <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-5 space-y-1.5">
          <p className="text-xs text-slate-400">سریع‌ترین رکورد زمانی</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-amber-400 tabular-nums">
            {bestRecordDisplay}
          </p>
          <p className="text-xs text-slate-400">
            ثبت دقیق با دهم ثانیه در حالت رکوردی
          </p>
        </div>

        <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-5 space-y-1.5">
          <p className="text-xs text-slate-400">عملکرد ثبت‌شده شما</p>
          <p className="text-2xl sm:text-3xl font-extrabold text-teal-400 tabular-nums">
            {toPersianDigits(localStats.gamesPlayed)} <span className="text-sm font-medium text-slate-300">مسابقه</span>
          </p>
          <p className="text-xs text-slate-400 tabular-nums">
            {toPersianDigits(localStats.totalWordsGuessed)} حدس موفق / {toPersianDigits(localStats.totalScore)} امتیاز
          </p>
        </div>

        <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-5 flex flex-col justify-between gap-2.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-slate-400">دیتابیس ابری</span>
              {isOnline ? (
                <Cloud className="w-4 h-4 text-teal-400" aria-hidden="true" />
              ) : (
                <CloudOff className="w-4 h-4 text-amber-400" aria-hidden="true" />
              )}
            </div>
            <p className="text-sm font-bold text-white">
              {!isOnline
                ? 'حالت آفلاین فعال'
                : user
                  ? 'متصل و همگام'
                  : 'مهمان محلی'}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2">
            {!isOnline ? (
              <span className="text-xs text-amber-300">
                {pendingSyncCount > 0
                  ? `${toPersianDigits(pendingSyncCount)} رکورد در صف همگام‌سازی`
                  : 'بازی بدون اینترنت آماده است'}
              </span>
            ) : !user ? (
              <button
                type="button"
                onClick={onSignIn}
                className="text-xs font-semibold text-teal-400 hover:text-teal-300 transition-colors cursor-pointer"
              >
                ورود با گوگل برای همگام‌سازی ←
              </button>
            ) : (
              <button
                type="button"
                onClick={onSyncNow}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-400 hover:text-teal-300 disabled:opacity-50 transition-colors cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>
                  {isSyncing
                    ? 'در حال همگام‌سازی...'
                    : pendingSyncCount > 0
                      ? `همگام‌سازی (${toPersianDigits(pendingSyncCount)} مورد)`
                      : 'بروزرسانی نتایج آنلاین'}
                </span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main 2-Column Workspace: Category Explorer (8 cols) + Live Records Sidebar (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* 14 Categories Showcase */}
        <section className="lg:col-span-8 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white">
                دسته‌بندی موضوعات ({toPersianDigits(CATEGORY_LIST.length)} دسته)
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
                هر دسته شامل سه سطح آسان (۲ امتیاز)، متوسط (۴ امتیاز) و سخت (۶ امتیاز) است
              </p>
            </div>

            <div className="flex items-center gap-2.5">
              <div className="relative flex-1 sm:w-52">
                <Search className="w-4 h-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="جستجوی موضوع..."
                  aria-label="جستجوی دسته‌بندی موضوعی"
                  className="w-full min-h-[44px] pr-9 pl-3 rounded-xl bg-[#151A2C] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowAddWordModal(true)}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-[#151A2C] border border-white/10 hover:border-teal-400/50 text-xs sm:text-sm font-medium text-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4 text-teal-400" />
                <span>افزودن کلمه</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {filteredCategories.map((cat) => {
              const counts = bankStats.byCategory[cat.id] || {easy: 0, medium: 0, hard: 0, total: 0};
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => onStartNewSetup(cat.id)}
                  className="group text-right rounded-2xl bg-[#151A2C] border border-white/[0.08] hover:border-white/20 p-4 transition-all hover:-translate-y-0.5 flex items-start gap-3.5 cursor-pointer"
                >
                  <div
                    className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                    style={{backgroundColor: `${cat.accentColor}20`}}
                  >
                    <CategoryIcon name={cat.iconName} color={cat.accentColor} className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm sm:text-base font-bold text-white group-hover:text-teal-300 transition-colors truncate">
                        {cat.name}
                      </h3>
                      <span className="text-xs font-semibold text-slate-300 tabular-nums shrink-0">
                        {toPersianDigits(counts.total)} کلمه
                      </span>
                    </div>
                    <p className="text-xs text-slate-400 line-clamp-1">{cat.description}</p>
                    <div className="text-[11px] text-slate-400 tabular-nums pt-0.5">
                      آسان {toPersianDigits(counts.easy)} / متوسط {toPersianDigits(counts.medium)} / سخت {toPersianDigits(counts.hard)}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {filteredCategories.length === 0 && (
            <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-8 text-center text-sm text-slate-400">
              دسته‌بندی با عبارت «{searchQuery}» یافت نشد.
            </div>
          )}

          {/* Custom Words Section (if user added any) */}
          {customWords.length > 0 && (
            <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">
                  کلمات اختصاصی شما ({toPersianDigits(customWords.length)})
                </h3>
                <span className="text-xs text-slate-400">ذخیره‌شده برای بازی آفلاین</span>
              </div>
              <div className="divide-y divide-white/[0.06]">
                {customWords.slice(0, 8).map((cw) => (
                  <div key={cw.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{cw.text}</p>
                      <p className="text-xs text-slate-400">
                        {getCategoryById(cw.categoryId)?.name || cw.categoryId} · {DIFFICULTY_META[cw.difficulty].label}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteCustomWord(cw.id)}
                      aria-label={`حذف کلمه ${cw.text}`}
                      className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-400 hover:bg-white/5 transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Right Sidebar: Top Speed Records + Recent Matches */}
        <aside className="lg:col-span-4 space-y-6">
          {/* Top Speed Records */}
          <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Timer className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <h2 className="text-base font-bold text-white">سریع‌ترین رکوردهای زمانی</h2>
              </div>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="text-xs font-medium text-teal-400 hover:text-teal-300 transition-colors cursor-pointer"
              >
                مشاهده همه
              </button>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {topRecords.map((rec, idx) => (
                <div key={rec.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold tabular-nums shrink-0 ${
                        idx === 0
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-white/[0.05] text-slate-300'
                      }`}
                    >
                      {toPersianDigits(idx + 1)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-white truncate">{rec.word}</p>
                      <p className="text-xs text-slate-400 truncate">
                        {rec.playerName} · {DIFFICULTY_META[rec.difficulty].label}
                      </p>
                    </div>
                  </div>
                  <div className="text-left shrink-0">
                    <p className="text-sm font-bold text-amber-400 tabular-nums">
                      {formatDurationSeconds(rec.durationMs)}
                    </p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      +{toPersianDigits(rec.points)} امتیاز
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Recent Matches */}
          <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-teal-400" aria-hidden="true" />
                <h2 className="text-base font-bold text-white">آخرین مسابقات برتر</h2>
              </div>
              <button
                type="button"
                onClick={onOpenLeaderboard}
                className="text-xs font-medium text-teal-400 hover:text-teal-300 transition-colors cursor-pointer"
              >
                جدول کامل
              </button>
            </div>

            <div className="divide-y divide-white/[0.06]">
              {recentMatches.map((m) => (
                <div key={m.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{m.winnerTeamName}</p>
                    <p className="text-xs text-slate-400 tabular-nums">
                      {toPersianDigits(m.teamCount)} تیم / {toPersianDigits(m.rounds)} دور / {m.source === 'online' ? 'آنلاین' : m.source === 'local' ? 'محلی' : 'جامعه بازیکنان'}
                    </p>
                  </div>
                  <div className="text-left shrink-0">
                    <p className="text-sm font-bold text-teal-400 tabular-nums">
                      {toPersianDigits(m.winnerScore)} امتیاز
                    </p>
                    {m.fastestGuessMs > 0 && (
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        بهترین: {formatDurationSeconds(m.fastestGuessMs)}
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>

      {/* Add Custom Word Modal */}
      {showAddWordModal && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-word-modal-title"
        >
          <form
            onSubmit={handleSubmitCustomWord}
            className="w-full max-w-md rounded-2xl bg-[#151A2C] border border-white/10 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 id="add-word-modal-title" className="text-lg font-bold text-white">
                افزودن کلمه اختصاصی به بانک بازی
              </h2>
              <button
                type="button"
                onClick={() => setShowAddWordModal(false)}
                aria-label="بستن پنجره افزودن کلمه"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <label htmlFor="custom-word-input" className="block text-xs font-medium text-slate-300">
                متن کلمه یا عبارت فارسی
              </label>
              <input
                id="custom-word-input"
                type="text"
                value={newWordText}
                maxLength={80}
                onChange={(e) => {
                  setNewWordText(e.target.value);
                  setWordError('');
                }}
                placeholder="مثلاً: قلیان دوسیب در قهوه‌خانه"
                className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#0D101B] border border-white/15 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-2">
                <label htmlFor="custom-word-category" className="block text-xs font-medium text-slate-300">
                  دسته‌بندی
                </label>
                <select
                  id="custom-word-category"
                  value={newWordCategory}
                  onChange={(e) => setNewWordCategory(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D101B] border border-white/15 text-sm text-white focus:outline-none focus:border-teal-400"
                >
                  {CATEGORY_LIST.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <label htmlFor="custom-word-diff" className="block text-xs font-medium text-slate-300">
                  سطح و امتیاز
                </label>
                <select
                  id="custom-word-diff"
                  value={newWordDifficulty}
                  onChange={(e) => setNewWordDifficulty(e.target.value as Difficulty)}
                  className="w-full min-h-[44px] px-3 rounded-xl bg-[#0D101B] border border-white/15 text-sm text-white focus:outline-none focus:border-teal-400"
                >
                  <option value="easy">آسان (۲ امتیاز)</option>
                  <option value="medium">متوسط (۴ امتیاز)</option>
                  <option value="hard">سخت (۶ امتیاز)</option>
                </select>
              </div>
            </div>

            {wordError && <p className="text-xs text-rose-400">{wordError}</p>}

            <div className="flex items-center gap-3 pt-2">
              <button
                type="submit"
                className="flex-1 min-h-[44px] rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0D101B] font-bold text-sm transition-colors cursor-pointer"
              >
                ذخیره کلمه
              </button>
              <button
                type="button"
                onClick={() => setShowAddWordModal(false)}
                className="min-h-[44px] px-4 rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 text-sm font-medium transition-colors cursor-pointer"
              >
                انصراف
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
