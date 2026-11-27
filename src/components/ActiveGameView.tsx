import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Eye,
  EyeOff,
  Home,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Shuffle,
  SkipForward,
  Timer,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {AnimatePresence, motion} from 'motion/react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {CATEGORY_LIST, DIFFICULTY_META, getCategoryById, pickRandomWord} from '../data/wordBank';
import {
  FOUL_REASONS,
  advanceToNextTurn,
  applyTurnOutcome,
  calculateTurnScore,
  countPersianWords,
  formatCountdown,
  formatDurationSeconds,
  generateSecureId,
  getFastestGuessInMatch,
  getRankedTeams,
  sanitizeUserText,
  toPersianDigits,
} from '../game/engine';
import {soundEngine} from '../game/sound';
import type {
  ActiveMatchState,
  Difficulty,
  TurnLogEntry,
  WordItem,
} from '../types/game';
import {CategoryIcon} from './CategoryIcon';

interface ActiveGameViewProps {
  match: ActiveMatchState;
  customWords: WordItem[];
  onUpdateMatch: (next: ActiveMatchState) => void;
  onRecordSpeedGuess: (entry: TurnLogEntry) => void;
  onMatchCompleted: (completedMatch: ActiveMatchState) => void;
  onExitToDashboard: () => void;
  onPlayAgain: () => void;
}

export function ActiveGameView({
  match,
  customWords,
  onUpdateMatch,
  onRecordSpeedGuess,
  onMatchCompleted,
  onExitToDashboard,
  onPlayAgain,
}: ActiveGameViewProps) {
  const activeTeam = match.teams[match.currentTeamIndex] || match.teams[0];
  const availableCategories = useMemo(
    () => CATEGORY_LIST.filter((c) => match.config.selectedCategoryIds.includes(c.id)),
    [match.config.selectedCategoryIds],
  );

  const [selectedCategoryId, setSelectedCategoryId] = useState<string>(
    availableCategories[0]?.id || CATEGORY_LIST[0].id,
  );
  const [selectedDifficulty, setSelectedDifficulty] = useState<Difficulty>('medium');
  const [actorName, setActorName] = useState<string>('');
  const [opponentWord, setOpponentWord] = useState<string>('');
  const [opponentWordError, setOpponentWordError] = useState<string>('');
  const [showFoulSheet, setShowFoulSheet] = useState(false);
  const [showExitConfirm, setShowExitConfirm] = useState(false);
  const [trophyImgFailed, setTrophyImgFailed] = useState(false);
  const [speedRecordedForTurnId, setSpeedRecordedForTurnId] = useState<string | null>(null);

  const lastTickSecRef = useRef<number>(-1);
  const completedNotifiedRef = useRef<string | null>(null);

  // Keep selectedCategoryId valid if config changes
  useEffect(() => {
    if (!availableCategories.some((c) => c.id === selectedCategoryId) && availableCategories[0]) {
      setSelectedCategoryId(availableCategories[0].id);
    }
  }, [availableCategories, selectedCategoryId]);

  // Notify parent once when match transitions into gameover
  useEffect(() => {
    if (match.phase === 'gameover' && completedNotifiedRef.current !== match.matchId) {
      completedNotifiedRef.current = match.matchId;
      soundEngine.playVictory(match.config.soundEnabled, match.config.vibrationEnabled);
      onMatchCompleted(match);
    }
  }, [match, onMatchCompleted]);

  // Live countdown timer during 'playing' phase
  useEffect(() => {
    if (match.phase !== 'playing' || !match.activeTurn) {
      lastTickSecRef.current = -1;
      return;
    }

    let lastFrame = performance.now();
    const interval = window.setInterval(() => {
      const now = performance.now();
      const delta = Math.min(250, now - lastFrame);
      lastFrame = now;

      const currentTurn = match.activeTurn;
      if (!currentTurn) return;

      const nextRemaining = Math.max(0, currentTurn.remainingMs - delta);
      const ceilSec = Math.ceil(nextRemaining / 1000);

      if (ceilSec !== lastTickSecRef.current && ceilSec > 0 && ceilSec <= 10) {
        lastTickSecRef.current = ceilSec;
        soundEngine.playTick(ceilSec <= 5, match.config.soundEnabled);
      }

      if (nextRemaining <= 0) {
        window.clearInterval(interval);
        soundEngine.playTimeout(match.config.soundEnabled, match.config.vibrationEnabled);
        finishTurn('timeout', currentTurn.totalMs);
        return;
      }

      onUpdateMatch({
        ...match,
        activeTurn: {
          ...currentTurn,
          remainingMs: nextRemaining,
        },
      });
    }, 100);

    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match.phase, match.activeTurn?.remainingMs, match.activeTurn?.word]);

  // Keyboard shortcut: Escape or P pauses during playing
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (match.phase === 'playing' && (e.key === 'Escape' || e.key.toLowerCase() === 'p')) {
        e.preventDefault();
        togglePause();
      } else if (match.phase === 'paused' && (e.key === 'Escape' || e.key.toLowerCase() === 'p')) {
        e.preventDefault();
        togglePause();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [match]);

  const startTurnPreview = (categoryId: string, difficulty: Difficulty, forcedWord?: string) => {
    let chosenWord = forcedWord ? sanitizeUserText(forcedWord, 80) : '';
    if (!chosenWord) {
      const picked = pickRandomWord({
        categoryId,
        difficulty,
        usedWords: match.usedWords,
        customWords,
      });
      if (!picked) return;
      chosenWord = picked.text;
    }

    const totalMs = match.config.turnDurationSec * 1000;
    const cleanActor = sanitizeUserText(actorName, 40) || `نماینده ${activeTeam.name}`;

    soundEngine.playReveal(match.config.soundEnabled);
    onUpdateMatch({
      ...match,
      phase: 'preview',
      activeTurn: {
        categoryId,
        difficulty,
        word: chosenWord,
        actorName: cleanActor,
        swapsUsed: 0,
        fouls: 0,
        foulReasons: [],
        remainingMs: totalMs,
        totalMs,
        wordVisible: false,
        startedAtMs: null,
      },
    });
    setOpponentWord('');
    setOpponentWordError('');
  };

  const handleRandomPick = () => {
    if (availableCategories.length === 0) return;
    const randCat = availableCategories[Math.floor(Math.random() * availableCategories.length)];
    const levels: Difficulty[] = ['easy', 'medium', 'hard'];
    const randDiff = levels[Math.floor(Math.random() * levels.length)];
    setSelectedCategoryId(randCat.id);
    setSelectedDifficulty(randDiff);
    startTurnPreview(randCat.id, randDiff);
  };

  const handleOpponentSubmit = () => {
    const cleaned = sanitizeUserText(opponentWord, 80);
    if (cleaned.length < 2) {
      setOpponentWordError('لطفاً کلمه پیشنهادی تیم حریف را وارد کنید.');
      return;
    }
    startTurnPreview(selectedCategoryId, selectedDifficulty, cleaned);
  };

  const handleSwapWord = () => {
    const turn = match.activeTurn;
    if (!turn || turn.swapsUsed >= match.config.maxSwapsPerTurn) return;

    const picked = pickRandomWord({
      categoryId: turn.categoryId,
      difficulty: turn.difficulty,
      usedWords: [...match.usedWords, turn.word],
      customWords,
    });
    if (!picked) return;

    soundEngine.playReveal(match.config.soundEnabled);
    onUpdateMatch({
      ...match,
      usedWords: match.usedWords.includes(turn.word) ? match.usedWords : [...match.usedWords, turn.word],
      activeTurn: {
        ...turn,
        word: picked.text,
        swapsUsed: turn.swapsUsed + 1,
        wordVisible: true,
      },
    });
  };

  const handleStartTimer = () => {
    const turn = match.activeTurn;
    if (!turn) return;
    soundEngine.playTick(true, match.config.soundEnabled);
    onUpdateMatch({
      ...match,
      phase: 'playing',
      activeTurn: {
        ...turn,
        wordVisible: true,
        startedAtMs: Date.now(),
      },
    });
  };

  const togglePause = () => {
    if (!match.activeTurn) return;
    if (match.phase === 'playing') {
      onUpdateMatch({
        ...match,
        phase: 'paused',
        activeTurn: {...match.activeTurn, wordVisible: false},
      });
    } else if (match.phase === 'paused') {
      onUpdateMatch({
        ...match,
        phase: 'playing',
      });
    }
  };

  const toggleSound = () => {
    onUpdateMatch({
      ...match,
      config: {
        ...match.config,
        soundEnabled: !match.config.soundEnabled,
      },
    });
  };

  const finishTurn = (
    outcome: 'guessed' | 'timeout' | 'skipped' | 'max_fouls',
    overrideDurationMs?: number,
    overrideFouls?: number,
  ) => {
    const turn = match.activeTurn;
    if (!turn) return;

    const elapsedMs =
      overrideDurationMs ?? Math.max(500, Math.round(turn.totalMs - turn.remainingMs));
    const finalFouls = overrideFouls ?? turn.fouls;

    const breakdown = calculateTurnScore({
      difficulty: turn.difficulty,
      outcome,
      durationMs: elapsedMs,
      fouls: finalFouls,
      swapsUsed: turn.swapsUsed,
      config: match.config,
    });

    const entry: TurnLogEntry = {
      id: generateSecureId('turn'),
      roundNumber: match.currentRound,
      isTieBreaker: match.isTieBreaker,
      teamId: activeTeam.id,
      teamName: activeTeam.name,
      actorName: turn.actorName,
      categoryId: turn.categoryId,
      difficulty: turn.difficulty,
      word: turn.word,
      outcome,
      durationMs: elapsedMs,
      fouls: finalFouls,
      swapsUsed: turn.swapsUsed,
      basePoints: breakdown.basePoints,
      speedBonus: breakdown.speedBonus,
      penalties: breakdown.penalties,
      netPoints: breakdown.netPoints,
      timestamp: Date.now(),
    };

    if (outcome === 'guessed') {
      soundEngine.playSuccess(match.config.soundEnabled, match.config.vibrationEnabled);
      onRecordSpeedGuess(entry);
      setSpeedRecordedForTurnId(entry.id);
    } else if (outcome === 'skipped') {
      soundEngine.playFoul(match.config.soundEnabled, match.config.vibrationEnabled);
    }

    const updatedMatch = applyTurnOutcome(match, entry);
    onUpdateMatch(updatedMatch);
    setShowFoulSheet(false);
  };

  const handleRegisterFoul = (reason: string) => {
    const turn = match.activeTurn;
    if (!turn) return;

    const nextFouls = turn.fouls + 1;
    soundEngine.playFoul(match.config.soundEnabled, match.config.vibrationEnabled);

    if (match.config.endTurnOnMaxFouls && nextFouls >= match.config.maxFoulsPerTurn) {
      finishTurn('max_fouls', Math.max(500, Math.round(turn.totalMs - turn.remainingMs)), nextFouls);
      return;
    }

    onUpdateMatch({
      ...match,
      activeTurn: {
        ...turn,
        fouls: nextFouls,
        foulReasons: [...turn.foulReasons, reason],
      },
    });
    setShowFoulSheet(false);
  };

  const handleNextTurn = () => {
    setActorName('');
    setSpeedRecordedForTurnId(null);
    const nextMatch = advanceToNextTurn(match);
    onUpdateMatch(nextMatch);
  };

  const rankedTeams = useMemo(() => getRankedTeams(match.teams), [match.teams]);
  const fastestGuess = useMemo(() => getFastestGuessInMatch(match.turnHistory), [match.turnHistory]);

  return (
    <div className="min-h-dvh bg-[#0D101B] text-white flex flex-col">
      {/* Compact Game Shell HUD Header (Zero Website Chrome) */}
      <div className="sticky top-0 z-30 bg-[#0D101B]/95 border-b border-white/[0.08] pt-safe">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-3 h-3 rounded-full shrink-0"
              style={{
                backgroundColor:
                  match.phase === 'gameover' ? rankedTeams[0]?.color || '#F59E0B' : activeTeam.color,
              }}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs text-slate-400 tabular-nums">
                {match.phase === 'gameover'
                  ? 'پایان مسابقه'
                  : match.isTieBreaker
                    ? 'دور طلایی (تعیین برنده)'
                    : `دور ${toPersianDigits(match.currentRound)} از ${toPersianDigits(match.config.rounds)}`}
              </p>
              <p className="text-sm font-bold text-white truncate">
                {match.phase === 'gameover' ? 'نتیجه نهایی و رده‌بندی' : `نوبت ${activeTeam.name}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleSound}
              aria-label={match.config.soundEnabled ? 'قطع صدا' : 'وصل صدا'}
              className="w-10 h-10 rounded-xl bg-[#151A2C] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white transition-colors cursor-pointer"
            >
              {match.config.soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            {match.phase !== 'gameover' && (
              <button
                type="button"
                onClick={() => setShowExitConfirm(true)}
                aria-label="خروج از مسابقه"
                className="w-10 h-10 rounded-xl bg-[#151A2C] border border-white/10 flex items-center justify-center text-slate-300 hover:text-rose-400 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Live Scoreboard Strip */}
        {match.phase !== 'gameover' && (
          <div className="max-w-5xl mx-auto px-4 pb-3 overflow-x-auto">
            <div className="flex items-center gap-2 min-w-max">
              {match.teams.map((t, idx) => {
                const isTurn = idx === match.currentTeamIndex;
                return (
                  <div
                    key={t.id}
                    className={`px-3.5 py-1.5 rounded-xl border text-xs flex items-center gap-2.5 transition-colors ${
                      isTurn
                        ? 'bg-[#151A2C] border-teal-400/60 text-white'
                        : 'bg-[#151A2C]/50 border-white/[0.06] text-slate-400'
                    }`}
                  >
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{backgroundColor: t.color}}
                      aria-hidden="true"
                    />
                    <span className="font-semibold max-w-[100px] truncate">{t.name}</span>
                    <span className="font-extrabold text-sm tabular-nums text-white">
                      {toPersianDigits(t.score)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Main Stage Body */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 sm:py-8 flex flex-col justify-center">
        <AnimatePresence mode="wait">
          {/* PHASE 1: TURN HANDOFF & CATEGORY / DIFFICULTY PICKER */}
          {match.phase === 'handoff' && (
            <motion.section
              key="handoff"
              initial={{opacity: 0, y: 12}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: -12}}
              transition={{duration: 0.18}}
              className="space-y-6"
            >
              <div className="rounded-3xl bg-[#151A2C] border border-white/[0.08] p-6 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div
                      className="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0"
                      style={{backgroundColor: `${activeTeam.color}25`}}
                    >
                      <CategoryIcon name={activeTeam.emblem} color={activeTeam.color} className="w-6 h-6" />
                    </div>
                    <div>
                      <p className="text-xs text-slate-400">
                        {match.isTieBreaker ? 'مرحله حساس تساوی‌شکن' : `نوبت اجرای دور ${toPersianDigits(match.currentRound)}`}
                      </p>
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                        {activeTeam.name}
                      </h1>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleRandomPick}
                    className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-amber-500/15 border border-amber-500/40 hover:bg-amber-500/25 text-amber-300 text-sm font-bold transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Shuffle className="w-4 h-4" />
                    <span>انتخاب کاملاً تصادفی</span>
                  </button>
                </div>

                {/* Optional Actor Name (for Speed Record Attribution) */}
                <div className="space-y-1.5">
                  <label htmlFor="actor-name-input" className="block text-xs font-medium text-slate-300">
                    نام بازیکن اجراکننده (اختیاری — برای ثبت رکورد زمانی)
                  </label>
                  <input
                    id="actor-name-input"
                    type="text"
                    value={actorName}
                    maxLength={40}
                    onChange={(e) => setActorName(e.target.value)}
                    placeholder={`مثلاً: سارا (پیش‌فرض: نماینده ${activeTeam.name})`}
                    className="w-full sm:max-w-md min-h-[44px] px-3.5 rounded-xl bg-[#0D101B] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-teal-400"
                  />
                </div>

                {/* Step 1: Select Difficulty (3 Levels = Points!) */}
                <div className="space-y-3">
                  <h2 className="text-sm font-bold text-slate-200">
                    ۱. سطح سختی و امتیاز این مرحله را انتخاب کنید
                  </h2>
                  <div className="grid grid-cols-3 gap-3">
                    {(['easy', 'medium', 'hard'] as Difficulty[]).map((level) => {
                      const active = selectedDifficulty === level;
                      const pts = match.config.pointsByDifficulty[level];
                      return (
                        <button
                          key={level}
                          type="button"
                          onClick={() => setSelectedDifficulty(level)}
                          aria-pressed={active}
                          className={`rounded-2xl p-4 border text-center transition-all cursor-pointer ${
                            active
                              ? 'bg-teal-500/15 border-teal-400 text-white'
                              : 'bg-[#0D101B] border-white/[0.08] text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <p className="text-xs text-slate-400">{DIFFICULTY_META[level].shortLabel}</p>
                          <p className="text-base sm:text-lg font-extrabold mt-0.5">
                            {DIFFICULTY_META[level].label}
                          </p>
                          <p
                            className="text-sm font-bold tabular-nums mt-1"
                            style={{color: DIFFICULTY_META[level].color}}
                          >
                            {toPersianDigits(pts)} امتیاز
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Step 2: Select Category */}
                <div className="space-y-3">
                  <h2 className="text-sm font-bold text-slate-200">
                    ۲. دسته‌بندی موضوعی را انتخاب کنید
                  </h2>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5">
                    {availableCategories.map((cat) => {
                      const active = selectedCategoryId === cat.id;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setSelectedCategoryId(cat.id)}
                          aria-pressed={active}
                          className={`min-h-[52px] px-3 py-2.5 rounded-xl border text-right flex items-center gap-2.5 transition-colors cursor-pointer ${
                            active
                              ? 'bg-teal-500/15 border-teal-400 text-white'
                              : 'bg-[#0D101B] border-white/[0.08] text-slate-300 hover:border-white/25'
                          }`}
                        >
                          <CategoryIcon
                            name={cat.iconName}
                            color={cat.accentColor}
                            className="w-4 h-4 shrink-0"
                          />
                          <span className="text-xs sm:text-sm font-medium truncate">{cat.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Optional Opponent Picks Word Input */}
                {match.config.opponentPicksWord && (
                  <div className="rounded-2xl bg-[#0D101B] border border-amber-500/30 p-4 space-y-3">
                    <label htmlFor="opponent-word-input" className="block text-xs font-bold text-amber-300">
                      حالت پیشنهادی تیم حریف: کلمه دلخواه خود را بنویسید (بدون آنکه اجراکننده ببیند)
                    </label>
                    <div className="flex flex-col sm:flex-row gap-2.5">
                      <input
                        id="opponent-word-input"
                        type="text"
                        value={opponentWord}
                        maxLength={80}
                        onChange={(e) => {
                          setOpponentWord(e.target.value);
                          setOpponentWordError('');
                        }}
                        placeholder="کلمه پیشنهادی تیم حریف..."
                        className="flex-1 min-h-[44px] px-3.5 rounded-xl bg-[#151A2C] border border-white/10 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                      />
                      <button
                        type="button"
                        onClick={handleOpponentSubmit}
                        className="min-h-[44px] px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0D101B] font-bold text-sm transition-colors whitespace-nowrap cursor-pointer"
                      >
                        تأیید کلمه حریف
                      </button>
                    </div>
                    {opponentWordError && <p className="text-xs text-rose-400">{opponentWordError}</p>}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => startTurnPreview(selectedCategoryId, selectedDifficulty)}
                  className="w-full min-h-[54px] rounded-2xl bg-teal-500 hover:bg-teal-400 text-[#0D101B] font-extrabold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Eye className="w-5 h-5" />
                  <span>دریافت کلمه این نوبت ({toPersianDigits(match.config.pointsByDifficulty[selectedDifficulty])} امتیاز)</span>
                </button>
              </div>
            </motion.section>
          )}

          {/* PHASE 2: SECRET WORD PREVIEW */}
          {match.phase === 'preview' && match.activeTurn && (
            <motion.section
              key="preview"
              initial={{opacity: 0, scale: 0.98}}
              animate={{opacity: 1, scale: 1}}
              exit={{opacity: 0, scale: 0.98}}
              transition={{duration: 0.18}}
              className="max-w-xl mx-auto w-full rounded-3xl bg-[#151A2C] border border-white/[0.08] p-6 sm:p-8 text-center space-y-6"
            >
              <div className="space-y-1">
                <p className="text-xs text-slate-400">
                  {getCategoryById(match.activeTurn.categoryId)?.name} / سطح {DIFFICULTY_META[match.activeTurn.difficulty].label} ({toPersianDigits(match.config.pointsByDifficulty[match.activeTurn.difficulty])} امتیاز)
                </p>
                <h1 className="text-xl sm:text-2xl font-extrabold text-white">
                  گوشی را به دست {match.activeTurn.actorName} بدهید
                </h1>
              </div>

              {/* Secret Reveal Card */}
              <div className="rounded-2xl bg-[#0D101B] border border-white/10 p-8 min-h-[180px] flex flex-col items-center justify-center gap-4">
                {match.activeTurn.wordVisible ? (
                  <>
                    <p className="text-3xl sm:text-4xl font-extrabold text-amber-400 leading-snug">
                      {match.activeTurn.word}
                    </p>
                    <p className="text-xs text-slate-400 tabular-nums">
                      راهنمای اجرا: {toPersianDigits(countPersianWords(match.activeTurn.word))} کلمه / زمان {toPersianDigits(match.config.turnDurationSec)} ثانیه
                    </p>
                  </>
                ) : (
                  <>
                    <EyeOff className="w-10 h-10 text-slate-500" aria-hidden="true" />
                    <p className="text-sm text-slate-300">
                      مطمئن شوید اعضای تیمتان صفحه‌نمایش را نمی‌بینند
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateMatch({
                          ...match,
                          activeTurn: match.activeTurn
                            ? {...match.activeTurn, wordVisible: true}
                            : null,
                        })
                      }
                      className="min-h-[44px] px-6 rounded-xl bg-white/10 hover:bg-white/15 text-white font-bold text-sm transition-colors cursor-pointer"
                    >
                      نمایش کلمه مخفی
                    </button>
                  </>
                )}
              </div>

              {/* Swap & Start Controls */}
              <div className="space-y-3">
                {match.activeTurn.wordVisible && match.config.maxSwapsPerTurn > 0 && (
                  <button
                    type="button"
                    disabled={match.activeTurn.swapsUsed >= match.config.maxSwapsPerTurn}
                    onClick={handleSwapWord}
                    className="w-full min-h-[44px] rounded-xl border border-white/15 hover:bg-white/5 disabled:opacity-40 text-sm font-medium text-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 text-amber-400" />
                    <span>
                      تعویض کلمه (باقی‌مانده: {toPersianDigits(match.config.maxSwapsPerTurn - match.activeTurn.swapsUsed)} · جریمه −{toPersianDigits(match.config.swapPenaltyPoints)} امتیاز)
                    </span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={!match.activeTurn.wordVisible}
                  onClick={handleStartTimer}
                  className="w-full min-h-[56px] rounded-2xl bg-teal-500 hover:bg-teal-400 disabled:opacity-40 text-[#0D101B] font-extrabold text-base sm:text-lg flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>شروع تایمر و اجرای پانتومیم</span>
                </button>
              </div>
            </motion.section>
          )}

          {/* PHASE 3: LIVE STAGE (PLAYING / PAUSED) */}
          {(match.phase === 'playing' || match.phase === 'paused') && match.activeTurn && (
            <motion.section
              key="playing"
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              className="max-w-xl mx-auto w-full space-y-6"
            >
              {/* Radial Countdown Timer */}
              {(() => {
                const turn = match.activeTurn;
                const progress = Math.max(0, Math.min(1, turn.remainingMs / turn.totalMs));
                const radius = 84;
                const circumference = 2 * Math.PI * radius;
                const dashOffset = circumference * (1 - progress);
                const urgent = turn.remainingMs <= 10000;
                const strokeColor = urgent ? '#F43F5E' : progress < 0.35 ? '#F59E0B' : '#14B8A6';

                return (
                  <div className="rounded-3xl bg-[#151A2C] border border-white/[0.08] p-6 sm:p-8 text-center space-y-6">
                    {/* Timer Circle */}
                    <div className="relative w-48 h-48 mx-auto flex items-center justify-center">
                      <svg viewBox="0 0 200 200" className="w-full h-full -rotate-90" aria-hidden="true">
                        <circle
                          cx="100"
                          cy="100"
                          r={radius}
                          fill="none"
                          stroke="#0D101B"
                          strokeWidth="12"
                        />
                        <circle
                          cx="100"
                          cy="100"
                          r={radius}
                          fill="none"
                          stroke={strokeColor}
                          strokeWidth="12"
                          strokeLinecap="round"
                          strokeDasharray={circumference}
                          strokeDashoffset={dashOffset}
                          style={{transition: 'stroke-dashoffset 100ms linear, stroke 200ms ease'}}
                        />
                      </svg>
                      <div className="absolute inset-0 flex flex-col items-center justify-center">
                        <span
                          className={`text-4xl sm:text-5xl font-extrabold tabular-nums ${
                            urgent ? 'text-rose-400' : 'text-white'
                          }`}
                        >
                          {formatCountdown(turn.remainingMs)}
                        </span>
                        <span className="text-xs text-slate-400 mt-1">
                          {match.phase === 'paused' ? 'متوقف شده' : 'زمان باقی‌مانده'}
                        </span>
                      </div>
                    </div>

                    {/* Word Peek / Hide */}
                    <div className="rounded-2xl bg-[#0D101B] border border-white/[0.08] p-4 flex items-center justify-between gap-3">
                      <div className="text-right min-w-0 flex-1">
                        <p className="text-[11px] text-slate-400">
                          {getCategoryById(turn.categoryId)?.name} / {toPersianDigits(match.config.pointsByDifficulty[turn.difficulty])} امتیاز
                        </p>
                        <p className="text-lg sm:text-2xl font-extrabold text-amber-400 truncate mt-0.5">
                          {match.phase === 'paused'
                            ? 'کلمه در حالت توقف مخفی است'
                            : turn.wordVisible
                              ? turn.word
                              : '••••••••••••'}
                        </p>
                      </div>
                      {match.phase === 'playing' && (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateMatch({
                              ...match,
                              activeTurn: {...turn, wordVisible: !turn.wordVisible},
                            })
                          }
                          aria-label={turn.wordVisible ? 'مخفی کردن کلمه' : 'نمایش مجدد کلمه'}
                          className="min-h-[44px] min-w-[44px] rounded-xl bg-[#151A2C] border border-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
                        >
                          {turn.wordVisible ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                        </button>
                      )}
                    </div>

                    {/* Foul Sockets & Utility Row */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-400">خطاها:</span>
                        <div className="flex items-center gap-1.5" aria-label={`${turn.fouls} خطا از ${match.config.maxFoulsPerTurn}`}>
                          {Array.from({length: match.config.maxFoulsPerTurn}).map((_, idx) => (
                            <span
                              key={idx}
                              className={`w-6 h-6 rounded-lg border flex items-center justify-center text-xs font-bold ${
                                idx < turn.fouls
                                  ? 'bg-rose-500/20 border-rose-400 text-rose-300'
                                  : 'bg-[#0D101B] border-white/15 text-slate-600'
                              }`}
                            >
                              {idx < turn.fouls ? '✕' : '·'}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setShowFoulSheet(true)}
                          disabled={match.phase === 'paused'}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-rose-500/15 border border-rose-500/35 hover:bg-rose-500/25 disabled:opacity-40 text-rose-300 text-xs sm:text-sm font-bold transition-colors cursor-pointer"
                        >
                          <AlertTriangle className="w-4 h-4" />
                          <span>ثبت خطا</span>
                        </button>

                        <button
                          type="button"
                          onClick={togglePause}
                          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-xl bg-[#0D101B] border border-white/15 hover:border-white/30 text-slate-200 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                        >
                          {match.phase === 'paused' ? (
                            <>
                              <Play className="w-4 h-4 text-teal-400" />
                              <span>ادامه</span>
                            </>
                          ) : (
                            <>
                              <Pause className="w-4 h-4 text-amber-400" />
                              <span>توقف</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Bottom Thumb-Zone Primary Play Controls */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <button
                  type="button"
                  disabled={match.phase === 'paused'}
                  onClick={() => finishTurn('guessed')}
                  className="sm:col-span-2 min-h-[60px] rounded-2xl bg-teal-500 hover:bg-teal-400 disabled:opacity-40 text-[#0D101B] font-extrabold text-lg flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-6 h-6" />
                  <span>حدس درست! (+امتیاز)</span>
                </button>

                <button
                  type="button"
                  disabled={match.phase === 'paused'}
                  onClick={() => finishTurn('skipped')}
                  className="min-h-[60px] rounded-2xl bg-[#151A2C] border border-white/15 hover:border-rose-400/40 disabled:opacity-40 text-slate-200 hover:text-rose-300 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <SkipForward className="w-5 h-5" />
                  <span>انصراف / رد کردن</span>
                </button>
              </div>
            </motion.section>
          )}

          {/* PHASE 4: TURN RESULT SUMMARY */}
          {match.phase === 'turn_result' && match.activeTurn?.lastResult && (
            <motion.section
              key="turn_result"
              initial={{opacity: 0, scale: 0.97}}
              animate={{opacity: 1, scale: 1}}
              exit={{opacity: 0}}
              transition={{duration: 0.2}}
              className="max-w-xl mx-auto w-full rounded-3xl bg-[#151A2C] border border-white/[0.08] p-6 sm:p-8 text-center space-y-6"
            >
              {(() => {
                const res = match.activeTurn.lastResult;
                const won = res.outcome === 'guessed';
                return (
                  <>
                    <div
                      className={`w-16 h-16 mx-auto rounded-2xl flex items-center justify-center ${
                        won ? 'bg-teal-500/20 text-teal-400' : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {won ? <CheckCircle2 className="w-9 h-9" /> : <AlertTriangle className="w-9 h-9" />}
                    </div>

                    <div className="space-y-1.5">
                      <h1 className="text-2xl sm:text-3xl font-extrabold text-white">
                        {won
                          ? 'آفرین! حدس درست بود'
                          : res.outcome === 'timeout'
                            ? 'زمان این نوبت تمام شد'
                            : res.outcome === 'max_fouls'
                              ? 'نوبت به دلیل سقف خطا سوخت'
                              : 'انصراف از این کلمه'}
                      </h1>
                      <p className="text-base font-bold text-amber-400">
                        کلمه: «{res.word}»
                      </p>
                    </div>

                    {/* Score & Time Breakdown */}
                    <div className="rounded-2xl bg-[#0D101B] border border-white/[0.08] p-5 space-y-3 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">زمان اجرا</span>
                        <span className="font-bold text-white tabular-nums">
                          {formatDurationSeconds(res.durationMs)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400">امتیاز پایه ({DIFFICULTY_META[res.difficulty].label})</span>
                        <span className="font-bold text-teal-400 tabular-nums">
                          +{toPersianDigits(res.basePoints)}
                        </span>
                      </div>
                      {res.speedBonus > 0 && (
                        <div className="flex items-center justify-between">
                          <span className="text-amber-300">جایزه سرعت بدون خطا</span>
                          <span className="font-bold text-amber-400 tabular-nums">
                            +{toPersianDigits(res.speedBonus)}
                          </span>
                        </div>
                      )}
                      {res.penalties > 0 && (
                        <div className="flex items-center justify-between">
                          <span className="text-rose-300">
                            کسر امتیاز (خطا: {toPersianDigits(res.fouls)} / تعویض: {toPersianDigits(res.swapsUsed)})
                          </span>
                          <span className="font-bold text-rose-400 tabular-nums">
                            −{toPersianDigits(res.penalties)}
                          </span>
                        </div>
                      )}
                      <div className="pt-3 border-t border-white/[0.08] flex items-center justify-between text-base">
                        <span className="font-bold text-white">امتیاز خالص این نوبت</span>
                        <span
                          className={`text-xl font-extrabold tabular-nums ${
                            res.netPoints > 0
                              ? 'text-teal-400'
                              : res.netPoints < 0
                                ? 'text-rose-400'
                                : 'text-slate-300'
                          }`}
                        >
                          {res.netPoints > 0 ? `+${toPersianDigits(res.netPoints)}` : toPersianDigits(res.netPoints)}
                        </span>
                      </div>
                    </div>

                    {won && speedRecordedForTurnId === res.id && (
                      <div className="flex items-center justify-center gap-2 text-xs text-teal-300">
                        <Timer className="w-4 h-4" />
                        <span>رکورد زمانی ({formatDurationSeconds(res.durationMs)}) در جدول رکوردها ثبت شد</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleNextTurn}
                      className="w-full min-h-[54px] rounded-2xl bg-teal-500 hover:bg-teal-400 text-[#0D101B] font-extrabold text-base transition-colors cursor-pointer"
                    >
                      ادامه و نوبت تیم بعدی
                    </button>
                  </>
                );
              })()}
            </motion.section>
          )}

          {/* PHASE 5: GAME OVER / VICTORY PODIUM */}
          {match.phase === 'gameover' && (
            <motion.section
              key="gameover"
              initial={{opacity: 0, y: 12}}
              animate={{opacity: 1, y: 0}}
              transition={{duration: 0.25}}
              className="space-y-6 pb-8"
            >
              {/* Victory Banner with Generated Trophy Artwork */}
              <div className="relative overflow-hidden rounded-3xl bg-[#151A2C] border border-amber-500/30 min-h-[250px] flex items-center">
                {!trophyImgFailed ? (
                  <img
                    src="/src/assets/images/victory_trophy_stage_1795698385534.jpg"
                    alt="جام قهرمانی پانتوچی"
                    referrerPolicy="no-referrer"
                    onError={() => setTrophyImgFailed(true)}
                    className="absolute inset-0 w-full h-full object-cover object-center opacity-85"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-l from-[#151A2C] to-[#1D243C]" />
                )}
                <div className="absolute inset-0 bg-gradient-to-l from-[#0D101B]/95 via-[#0D101B]/75 to-[#0D101B]/20" />

                <div className="relative z-10 w-full sm:w-2/3 p-6 sm:p-10 space-y-3">
                  <div className="flex items-center gap-2 text-amber-400 text-sm font-bold">
                    <Trophy className="w-5 h-5" />
                    <span>قهرمان این مسابقه</span>
                  </div>
                  <h1 className="text-3xl sm:text-4xl font-extrabold text-white">
                    {rankedTeams[0]?.name}
                  </h1>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm sm:text-base text-slate-300 tabular-nums">
                    <span>
                      امتیاز نهایی: <strong className="text-teal-400">{toPersianDigits(rankedTeams[0]?.score ?? 0)}</strong>
                    </span>
                    <span className="text-white/25" aria-hidden="true">|</span>
                    <span>{toPersianDigits(rankedTeams[0]?.correctCount ?? 0)} حدس موفق</span>
                    {fastestGuess && (
                      <>
                        <span className="text-white/25" aria-hidden="true">|</span>
                        <span>سریع‌ترین حدس: {formatDurationSeconds(fastestGuess.durationMs)}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Ranked Teams Podium Table */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-7 rounded-2xl bg-[#151A2C] border border-white/[0.08] p-5 sm:p-6 space-y-4">
                  <h2 className="text-lg font-bold text-white">رده‌بندی نهایی تیم‌ها</h2>
                  <div className="divide-y divide-white/[0.06]">
                    {rankedTeams.map((team, idx) => (
                      <div key={team.id} className="py-3.5 flex items-center justify-between gap-4">
                        <div className="flex items-center gap-3.5 min-w-0">
                          <span
                            className={`w-9 h-9 rounded-xl flex items-center justify-center text-sm font-extrabold tabular-nums shrink-0 ${
                              idx === 0
                                ? 'bg-amber-500 text-[#0D101B]'
                                : idx === 1
                                  ? 'bg-slate-300 text-[#0D101B]'
                                  : 'bg-white/10 text-slate-300'
                            }`}
                          >
                            {toPersianDigits(idx + 1)}
                          </span>
                          <div className="min-w-0">
                            <p className="text-base font-bold text-white truncate">{team.name}</p>
                            <p className="text-xs text-slate-400 tabular-nums">
                              حدس درست: {toPersianDigits(team.correctCount)} / خطا: {toPersianDigits(team.foulCount)}
                              {team.bestGuessTimeMs ? ` / بهترین زمان: ${formatDurationSeconds(team.bestGuessTimeMs)}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className="text-xl font-extrabold text-teal-400 tabular-nums shrink-0">
                          {toPersianDigits(team.score)} امتیاز
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Fastest Guess MVP + Actions */}
                <div className="lg:col-span-5 space-y-4">
                  {fastestGuess && (
                    <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-5 space-y-2.5">
                      <div className="flex items-center gap-2 text-amber-400 text-sm font-bold">
                        <Award className="w-5 h-5" />
                        <span>ستاره سرعت مسابقه</span>
                      </div>
                      <p className="text-lg font-extrabold text-white">{fastestGuess.actorName}</p>
                      <p className="text-sm text-slate-300">
                        کلمه «{fastestGuess.word}» را در{' '}
                        <strong className="text-amber-400 tabular-nums">
                          {formatDurationSeconds(fastestGuess.durationMs)}
                        </strong>{' '}
                        برای {fastestGuess.teamName} اجرا کرد!
                      </p>
                    </div>
                  )}

                  <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-5 space-y-3">
                    <button
                      type="button"
                      data-start="true"
                      onClick={onPlayAgain}
                      className="w-full min-h-[50px] rounded-xl bg-teal-500 hover:bg-teal-400 text-[#0D101B] font-extrabold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-4 h-4" />
                      <span>مسابقه مجدد با همین تیم‌ها</span>
                    </button>
                    <button
                      type="button"
                      onClick={onExitToDashboard}
                      className="w-full min-h-[48px] rounded-xl border border-white/15 hover:bg-white/5 text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <Home className="w-4 h-4" />
                      <span>بازگشت به داشبورد</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Match Turn History */}
              {match.turnHistory.length > 0 && (
                <div className="rounded-2xl bg-[#151A2C] border border-white/[0.08] p-5 sm:p-6 space-y-3">
                  <h2 className="text-base font-bold text-white">تاریخچه کامل نوبت‌های این بازی</h2>
                  <div className="divide-y divide-white/[0.06]">
                    {match.turnHistory.map((turn) => (
                      <div key={turn.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                        <div className="min-w-0">
                          <p className="font-semibold text-white truncate">
                            {turn.word} <span className="text-xs font-normal text-slate-400">({turn.teamName})</span>
                          </p>
                          <p className="text-xs text-slate-400 tabular-nums">
                            دور {toPersianDigits(turn.roundNumber)} / {DIFFICULTY_META[turn.difficulty].label} / {formatDurationSeconds(turn.durationMs)}
                          </p>
                        </div>
                        <span
                          className={`font-bold tabular-nums shrink-0 ${
                            turn.netPoints > 0
                              ? 'text-teal-400'
                              : turn.netPoints < 0
                                ? 'text-rose-400'
                                : 'text-slate-400'
                          }`}
                        >
                          {turn.netPoints > 0 ? `+${toPersianDigits(turn.netPoints)}` : toPersianDigits(turn.netPoints)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </main>

      {/* Foul Reason Bottom Sheet / Modal */}
      {showFoulSheet && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="foul-dialog-title"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#151A2C] border border-white/10 p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 id="foul-dialog-title" className="text-lg font-bold text-rose-300">
                ثبت خطای اجراکننده
              </h2>
              <button
                type="button"
                onClick={() => setShowFoulSheet(false)}
                aria-label="بستن پنجره خطا"
                className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-slate-300">
              هر خطا {toPersianDigits(match.config.foulPenaltyPoints)} امتیاز کسر می‌کند و رسیدن به {toPersianDigits(match.config.maxFoulsPerTurn)} خطا نوبت را متوقف می‌سازد.
            </p>
            <div className="space-y-2">
              {FOUL_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => handleRegisterFoul(reason)}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#0D101B] border border-white/10 hover:border-rose-400/50 text-right text-sm font-medium text-white transition-colors cursor-pointer"
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Exit Match Confirmation Modal */}
      {showExitConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="exit-confirm-title"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#151A2C] border border-white/10 p-6 space-y-4">
            <h2 id="exit-confirm-title" className="text-lg font-bold text-white">
              خروج به داشبورد؟
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              وضعیت این مسابقه به‌صورت خودکار ذخیره می‌شود و هر زمان می‌توانید آن را از داشبورد ادامه دهید.
            </p>
            <div className="flex items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowExitConfirm(false);
                  onExitToDashboard();
                }}
                className="flex-1 min-h-[44px] rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0D101B] font-bold text-sm cursor-pointer"
              >
                بله، خروج
              </button>
              <button
                type="button"
                onClick={() => setShowExitConfirm(false)}
                className="flex-1 min-h-[44px] rounded-xl border border-white/15 text-slate-200 hover:bg-white/5 text-sm font-medium cursor-pointer"
              >
                ادامه بازی
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
