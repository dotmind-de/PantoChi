import {
  AlertCircle,
  Check,
  Play,
  Plus,
  Settings2,
  Trash2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {motion} from 'motion/react';
import {useMemo, useState} from 'react';
import {CATEGORY_LIST, DIFFICULTY_META} from '../data/wordBank';
import {
  TEAM_EMBLEMS,
  TEAM_PALETTE,
  createDefaultConfig,
  createDefaultTeams,
  toPersianDigits,
  validateGameSetup,
} from '../game/engine';
import type {Difficulty, GameConfig, Team} from '../types/game';
import {CategoryIcon} from './CategoryIcon';

interface GameSetupViewProps {
  initialCategoryId?: string;
  onStartMatch: (teams: Team[], config: GameConfig) => void;
  onCancel: () => void;
}

const TIMER_PRESETS = [45, 60, 90, 120, 180];
const ROUND_PRESETS = [1, 2, 3, 4, 5, 7, 10];

export function GameSetupView({initialCategoryId, onStartMatch, onCancel}: GameSetupViewProps) {
  const [teams, setTeams] = useState<Team[]>(() => createDefaultTeams(2));
  const [config, setConfig] = useState<GameConfig>(() => {
    const base = createDefaultConfig();
    if (initialCategoryId && CATEGORY_LIST.some((c) => c.id === initialCategoryId)) {
      return {...base, selectedCategoryIds: [initialCategoryId]};
    }
    return base;
  });
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  const selectedCount = config.selectedCategoryIds.length;

  const updateTeamCount = (nextCount: number) => {
    const clamped = Math.max(2, Math.min(6, nextCount));
    setTeams((prev) => {
      if (clamped === prev.length) return prev;
      if (clamped < prev.length) return prev.slice(0, clamped);
      const defaults = createDefaultTeams(clamped);
      return [...prev, ...defaults.slice(prev.length)];
    });
    setValidationErrors([]);
  };

  const updateTeamField = (index: number, patch: Partial<Team>) => {
    setTeams((prev) => prev.map((t, i) => (i === index ? {...t, ...patch} : t)));
    setValidationErrors([]);
  };

  const toggleCategory = (catId: string) => {
    setConfig((prev) => {
      const exists = prev.selectedCategoryIds.includes(catId);
      const next = exists
        ? prev.selectedCategoryIds.filter((id) => id !== catId)
        : [...prev.selectedCategoryIds, catId];
      return {...prev, selectedCategoryIds: next};
    });
    setValidationErrors([]);
  };

  const selectAllCategories = () => {
    setConfig((prev) => ({...prev, selectedCategoryIds: CATEGORY_LIST.map((c) => c.id)}));
    setValidationErrors([]);
  };

  const clearAllCategories = () => {
    setConfig((prev) => ({...prev, selectedCategoryIds: []}));
  };

  const updateDifficultyPoints = (level: Difficulty, delta: number) => {
    setConfig((prev) => ({
      ...prev,
      pointsByDifficulty: {
        ...prev.pointsByDifficulty,
        [level]: Math.max(1, Math.min(10, prev.pointsByDifficulty[level] + delta)),
      },
    }));
  };

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    const result = validateGameSetup(teams, config);
    if (!result.valid) {
      setValidationErrors(result.errors);
      return;
    }
    onStartMatch(teams, config);
  };

  const liveValidation = useMemo(() => validateGameSetup(teams, config), [teams, config]);

  return (
    <motion.div
      initial={{opacity: 0, y: 10}}
      animate={{opacity: 1, y: 0}}
      transition={{duration: 0.2}}
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 pb-28 md:pb-12"
    >
      <form onSubmit={handleLaunch} className="space-y-8" noValidate>
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white">تنظیمات مسابقه و تعریف تیم‌ها</h1>
            <p className="text-sm text-slate-400 mt-1">
              تعداد تیم‌ها، قوانین نوبت، ارزش سطوح سه‌گانه و دسته‌بندی کلمات را برای دورهمی خود تنظیم کنید
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] px-4 rounded-xl border border-white/10 text-slate-300 hover:bg-white/5 text-sm font-medium transition-colors cursor-pointer"
            >
              بازگشت
            </button>
            <button
              type="submit"
              data-start="true"
              className="inline-flex items-center gap-2 min-h-[44px] px-6 rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0D101B] font-bold text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>شروع مسابقه</span>
            </button>
          </div>
        </div>

        {/* Validation Alert */}
        {validationErrors.length > 0 && (
          <div
            role="alert"
            className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-4 space-y-1.5 text-rose-200"
          >
            <div className="flex items-center gap-2 font-bold text-sm text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>لطفاً موارد زیر را پیش از شروع اصلاح کنید:</span>
            </div>
            <ul className="list-disc list-inside text-xs sm:text-sm space-y-1">
              {validationErrors.map((err, idx) => (
                <li key={idx}>{err}</li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Column (7 cols): Teams Builder + Category Selector */}
          <div className="lg:col-span-7 space-y-8">
            {/* Teams Section */}
            <section className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-5 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Users className="w-5 h-5 text-teal-400" aria-hidden="true" />
                  <h2 className="text-lg font-bold text-white">تعریف تیم‌ها</h2>
                </div>

                {/* Team Count Segmented Selector */}
                <div className="flex items-center gap-1 p-1 rounded-xl bg-[#0D101B] border border-white/[0.08]">
                  {[2, 3, 4, 5, 6].map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => updateTeamCount(cnt)}
                      aria-label={`${toPersianDigits(cnt)} تیم`}
                      className={`min-h-[36px] min-w-[38px] px-2.5 rounded-lg text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                        teams.length === cnt
                          ? 'bg-teal-500 text-[#0D101B]'
                          : 'text-slate-300 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      {toPersianDigits(cnt)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3.5">
                {teams.map((team, idx) => (
                  <div
                    key={team.id}
                    className="rounded-xl bg-[#0D101B] border border-white/[0.08] p-4 space-y-3"
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{backgroundColor: `${team.color}25`}}
                      >
                        <CategoryIcon name={team.emblem} color={team.color} className="w-5 h-5" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <label htmlFor={`team-name-${idx}`} className="sr-only">
                          نام تیم {toPersianDigits(idx + 1)}
                        </label>
                        <input
                          id={`team-name-${idx}`}
                          type="text"
                          value={team.name}
                          maxLength={40}
                          onChange={(e) => updateTeamField(idx, {name: e.target.value})}
                          placeholder={`نام تیم ${toPersianDigits(idx + 1)}`}
                          className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#151A2C] border border-white/10 text-sm font-semibold text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400"
                        />
                      </div>
                      {teams.length > 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            setTeams((prev) => prev.filter((_, i) => i !== idx))
                          }
                          aria-label={`حذف تیم ${team.name || idx + 1}`}
                          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-rose-400 hover:bg-white/5 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    {/* Color + Emblem pickers */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-1.5">
                        {TEAM_PALETTE.map((swatch) => (
                          <button
                            key={swatch.color}
                            type="button"
                            onClick={() => updateTeamField(idx, {color: swatch.color})}
                            aria-label={`رنگ ${swatch.name} برای تیم ${idx + 1}`}
                            className={`w-7 h-7 rounded-full flex items-center justify-center transition-transform cursor-pointer ${
                              team.color === swatch.color ? 'scale-110 ring-2 ring-white' : 'opacity-70 hover:opacity-100'
                            }`}
                            style={{backgroundColor: swatch.color}}
                          >
                            {team.color === swatch.color && <Check className="w-3.5 h-3.5 text-[#0D101B]" />}
                          </button>
                        ))}
                      </div>

                      <div className="flex items-center gap-1">
                        {TEAM_EMBLEMS.map((emb) => (
                          <button
                            key={emb}
                            type="button"
                            onClick={() => updateTeamField(idx, {emblem: emb})}
                            aria-label={`نشان ${emb} برای تیم ${idx + 1}`}
                            className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                              team.emblem === emb
                                ? 'bg-white/15 text-white'
                                : 'text-slate-500 hover:text-slate-200 hover:bg-white/5'
                            }`}
                          >
                            <CategoryIcon name={emb} className="w-4 h-4" />
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {teams.length < 6 && (
                <button
                  type="button"
                  onClick={() => updateTeamCount(teams.length + 1)}
                  className="w-full min-h-[44px] rounded-xl border border-dashed border-white/15 hover:border-teal-400/50 text-xs sm:text-sm font-medium text-slate-300 hover:text-teal-300 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>افزودن تیم جدید ({toPersianDigits(teams.length)} از ۶)</span>
                </button>
              )}
            </section>

            {/* Category Multi-Selection */}
            <section className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-white">
                    انتخاب موضوعات بازی ({toPersianDigits(selectedCount)} از {toPersianDigits(CATEGORY_LIST.length)})
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    موضوعات فعال در طول مسابقه قابل انتخاب یا قرعه‌کشی خواهند بود
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={selectAllCategories}
                    className="min-h-[36px] px-3 rounded-lg bg-white/[0.05] hover:bg-white/10 text-xs font-medium text-teal-300 transition-colors cursor-pointer"
                  >
                    انتخاب همه
                  </button>
                  <button
                    type="button"
                    onClick={clearAllCategories}
                    className="min-h-[36px] px-3 rounded-lg bg-white/[0.05] hover:bg-white/10 text-xs font-medium text-slate-300 transition-colors cursor-pointer"
                  >
                    پاک کردن
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {CATEGORY_LIST.map((cat) => {
                  const active = config.selectedCategoryIds.includes(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => toggleCategory(cat.id)}
                      aria-pressed={active}
                      className={`min-h-[48px] px-3.5 py-2.5 rounded-xl border text-right flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                        active
                          ? 'bg-teal-500/10 border-teal-500/50 text-white'
                          : 'bg-[#0D101B] border-white/[0.08] text-slate-400 hover:text-slate-200 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <CategoryIcon
                          name={cat.iconName}
                          color={active ? cat.accentColor : '#64748B'}
                          className="w-4 h-4 shrink-0"
                        />
                        <span className="text-sm font-medium truncate">{cat.name}</span>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 ${
                          active ? 'bg-teal-500 text-[#0D101B]' : 'border border-white/20'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Right Column (5 cols): Rules, Timer, Scoring & Modes */}
          <div className="lg:col-span-5 space-y-6">
            <section className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-5 sm:p-6 space-y-6">
              <div className="flex items-center gap-2.5">
                <Settings2 className="w-5 h-5 text-amber-400" aria-hidden="true" />
                <h2 className="text-lg font-bold text-white">قوانین و زمان‌بندی مسابقه</h2>
              </div>

              {/* Rounds */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-200">تعداد دورهای مسابقه</span>
                  <span className="text-sm font-bold text-teal-400 tabular-nums">
                    {toPersianDigits(config.rounds)} دور
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1.5">
                  {ROUND_PRESETS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setConfig((prev) => ({...prev, rounds: r}))}
                      className={`min-h-[40px] rounded-xl text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                        config.rounds === r
                          ? 'bg-teal-500 text-[#0D101B]'
                          : 'bg-[#0D101B] border border-white/[0.08] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {toPersianDigits(r)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Turn Timer */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-200">زمان هر نوبت اجرا</span>
                  <span className="text-sm font-bold text-amber-400 tabular-nums">
                    {toPersianDigits(config.turnDurationSec)} ثانیه
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {TIMER_PRESETS.map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => setConfig((prev) => ({...prev, turnDurationSec: sec}))}
                      className={`min-h-[40px] rounded-xl text-xs font-bold tabular-nums transition-colors cursor-pointer ${
                        config.turnDurationSec === sec
                          ? 'bg-amber-500 text-[#0D101B]'
                          : 'bg-[#0D101B] border border-white/[0.08] text-slate-300 hover:border-white/25'
                      }`}
                    >
                      {toPersianDigits(sec)}ث
                    </button>
                  ))}
                </div>
              </div>

              {/* 3-Level Scoring Values */}
              <div className="space-y-3 pt-2 border-t border-white/[0.08]">
                <div>
                  <h3 className="text-sm font-semibold text-white">امتیاز سه سطح سختی کلمات</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    سطح انتخابی هر مرحله امتیاز پایه آن نوبت را تعیین می‌کند
                  </p>
                </div>
                <div className="space-y-2">
                  {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => (
                    <div
                      key={level}
                      className="flex items-center justify-between rounded-xl bg-[#0D101B] border border-white/[0.08] px-3.5 py-2.5"
                    >
                      <div>
                        <span className="text-sm font-semibold text-white">
                          {DIFFICULTY_META[level].label}
                        </span>
                        <span className="text-xs text-slate-400 mr-2">
                          ({DIFFICULTY_META[level].shortLabel})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => updateDifficultyPoints(level, -1)}
                          aria-label={`کاهش امتیاز سطح ${DIFFICULTY_META[level].label}`}
                          className="w-8 h-8 rounded-lg bg-[#151A2C] hover:bg-white/10 text-white font-bold cursor-pointer"
                        >
                          −
                        </button>
                        <span className="w-12 text-center text-sm font-bold text-teal-400 tabular-nums">
                          {toPersianDigits(config.pointsByDifficulty[level])} امـ
                        </span>
                        <button
                          type="button"
                          onClick={() => updateDifficultyPoints(level, 1)}
                          aria-label={`افزایش امتیاز سطح ${DIFFICULTY_META[level].label}`}
                          className="w-8 h-8 rounded-lg bg-[#151A2C] hover:bg-white/10 text-white font-bold cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Fouls & Swaps Rules */}
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/[0.08]">
                <div className="rounded-xl bg-[#0D101B] border border-white/[0.08] p-3.5 space-y-2">
                  <label htmlFor="max-fouls-select" className="block text-xs text-slate-300 font-medium">
                    سقف خطا در هر نوبت
                  </label>
                  <select
                    id="max-fouls-select"
                    value={config.maxFoulsPerTurn}
                    onChange={(e) => setConfig((prev) => ({...prev, maxFoulsPerTurn: Number(e.target.value)}))}
                    className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#151A2C] border border-white/10 text-sm text-white tabular-nums"
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {toPersianDigits(n)} خطا (−{toPersianDigits(config.foulPenaltyPoints)} امتیاز)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="rounded-xl bg-[#0D101B] border border-white/[0.08] p-3.5 space-y-2">
                  <label htmlFor="max-swaps-select" className="block text-xs text-slate-300 font-medium">
                    تعداد مجاز تعویض کلمه
                  </label>
                  <select
                    id="max-swaps-select"
                    value={config.maxSwapsPerTurn}
                    onChange={(e) => setConfig((prev) => ({...prev, maxSwapsPerTurn: Number(e.target.value)}))}
                    className="w-full min-h-[40px] px-2.5 rounded-lg bg-[#151A2C] border border-white/10 text-sm text-white tabular-nums"
                  >
                    {[0, 1, 2, 3].map((n) => (
                      <option key={n} value={n}>
                        {n === 0 ? 'بدون تعویض' : `${toPersianDigits(n)} بار (−۱ امتیاز)`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Feature Toggles */}
              <div className="space-y-2.5 pt-2 border-t border-white/[0.08]">
                <label className="flex items-center justify-between gap-3 rounded-xl bg-[#0D101B] border border-white/[0.08] px-4 py-3 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-white">امتیاز ویژه سرعت (رکورد زمانی)</p>
                    <p className="text-xs text-slate-400">
                      حدس زیر {toPersianDigits(config.speedBonusThresholdSec)} ثانیه بدون خطا = +{toPersianDigits(config.speedBonusPoints)} امتیاز اضافه
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.speedBonusEnabled}
                    onChange={(e) => setConfig((prev) => ({...prev, speedBonusEnabled: e.target.checked}))}
                    className="w-5 h-5 accent-teal-500 rounded"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-xl bg-[#0D101B] border border-white/[0.08] px-4 py-3 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-white">امکان انتخاب کلمه توسط تیم حریف</p>
                    <p className="text-xs text-slate-400">
                      در نوبت هر تیم، حریف می‌تواند کلمه دلخواه خود را وارد کند
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.opponentPicksWord}
                    onChange={(e) => setConfig((prev) => ({...prev, opponentPicksWord: e.target.checked}))}
                    className="w-5 h-5 accent-teal-500 rounded"
                  />
                </label>

                <label className="flex items-center justify-between gap-3 rounded-xl bg-[#0D101B] border border-white/[0.08] px-4 py-3 cursor-pointer">
                  <div className="flex items-center gap-2.5">
                    {config.soundEnabled ? (
                      <Volume2 className="w-4 h-4 text-teal-400" />
                    ) : (
                      <VolumeX className="w-4 h-4 text-slate-500" />
                    )}
                    <div>
                      <p className="text-sm font-medium text-white">افکت‌های صوتی و لرزش تایمر</p>
                      <p className="text-xs text-slate-400">تیک‌تاک ۱۰ ثانیه آخر، صدای تشویق و هشدار خطا</p>
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={config.soundEnabled}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        soundEnabled: e.target.checked,
                        vibrationEnabled: e.target.checked,
                      }))
                    }
                    className="w-5 h-5 accent-teal-500 rounded"
                  />
                </label>
              </div>

              <button
                type="submit"
                className="w-full min-h-[52px] rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0D101B] font-extrabold text-base flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>
                  {liveValidation.valid
                    ? `شروع بازی با ${toPersianDigits(teams.length)} تیم`
                    : 'بررسی و شروع بازی'}
                </span>
              </button>
            </section>
          </div>
        </div>
      </form>
    </motion.div>
  );
}
