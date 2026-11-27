import {CATEGORY_LIST} from '../data/wordBank';
import type {
  ActiveMatchState,
  Difficulty,
  GameConfig,
  MatchResultSummary,
  SpeedRecord,
  Team,
  TurnLogEntry,
} from '../types/game';

export const TEAM_PALETTE = [
  {color: '#14B8A6', name: 'فیروزه‌ای'},
  {color: '#F59E0B', name: 'زعفرانی'},
  {color: '#EC4899', name: 'ارغوانی'},
  {color: '#3B82F6', name: 'لاجوردی'},
  {color: '#10B981', name: 'زمردی'},
  {color: '#F97316', name: 'نارنجی'},
];

export const TEAM_EMBLEMS = ['Flame', 'Crown', 'Zap', 'Compass', 'Star', 'Shield'];

export const FOUL_REASONS = [
  'صحبت کردن یا تولید صدا',
  'لب‌خوانی کلمه',
  'اشاره مستقیم به اشیا',
  'نوشتن حروف در هوا',
];

const PERSIAN_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
const UNSAFE_TEXT_CHARS = /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;
const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function sanitizeUserText(input: string, maxLen = 100): string {
  return String(input ?? '')
    .replace(UNSAFE_TEXT_CHARS, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

export function isValidHexColor(color: unknown): color is string {
  return typeof color === 'string' && HEX_COLOR_RE.test(color);
}

export function generateSecureId(prefix: string): string {
  const safePrefix = prefix.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 16) || 'id';
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${safePrefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(12);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${safePrefix}_${hex}`;
  }
  return `${safePrefix}_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function toPersianDigits(input: number | string): string {
  return String(input).replace(/\d/g, (d) => PERSIAN_DIGITS[Number(d)] ?? d);
}

export function formatDurationSeconds(ms: number): string {
  const safeMs = Math.max(0, ms);
  const seconds = safeMs / 1000;
  return `${toPersianDigits(seconds.toFixed(1))} ثانیه`;
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  const formatted = `${mins}:${secs.toString().padStart(2, '0')}`;
  return toPersianDigits(formatted);
}

export function countPersianWords(text: string): number {
  return text
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export function createDefaultConfig(): GameConfig {
  return {
    rounds: 3,
    turnDurationSec: 90,
    maxFoulsPerTurn: 3,
    foulPenaltyPoints: 1,
    endTurnOnMaxFouls: true,
    maxSwapsPerTurn: 2,
    swapPenaltyPoints: 1,
    pointsByDifficulty: {
      easy: 2,
      medium: 4,
      hard: 6,
    },
    speedBonusEnabled: true,
    speedBonusThresholdSec: 20,
    speedBonusPoints: 1,
    opponentPicksWord: false,
    selectedCategoryIds: CATEGORY_LIST.map((c) => c.id),
    soundEnabled: true,
    vibrationEnabled: true,
  };
}

export function createDefaultTeams(count = 2): Team[] {
  const defaultNames = ['تیم فیروزه', 'تیم خورشید', 'تیم سیمرغ', 'تیم آرش', 'تیم سپهر', 'تیم طوفان'];
  const clamped = Math.max(2, Math.min(6, count));
  return Array.from({length: clamped}, (_, idx) => ({
    id: `team_${idx + 1}`,
    name: defaultNames[idx] || `تیم ${toPersianDigits(idx + 1)}`,
    color: TEAM_PALETTE[idx % TEAM_PALETTE.length].color,
    emblem: TEAM_EMBLEMS[idx % TEAM_EMBLEMS.length],
    members: [],
    score: 0,
    correctCount: 0,
    failedCount: 0,
    foulCount: 0,
    bestGuessTimeMs: null,
  }));
}

export interface SetupValidationResult {
  valid: boolean;
  errors: string[];
}

export function validateGameSetup(teams: Team[], config: GameConfig): SetupValidationResult {
  const errors: string[] = [];

  if (teams.length < 2 || teams.length > 6) {
    errors.push('تعداد تیم‌ها باید بین ۲ تا ۶ تیم باشد.');
  }

  const normalizedNames = new Set<string>();
  teams.forEach((team, idx) => {
    const trimmed = sanitizeUserText(team.name, 60);
    if (!trimmed) {
      errors.push(`نام تیم ${toPersianDigits(idx + 1)} نمی‌تواند خالی باشد.`);
    } else if (trimmed.length > 40) {
      errors.push(`نام تیم «${trimmed.slice(0, 18)}...» نباید بیش از ۴۰ کاراکتر باشد.`);
    } else if (normalizedNames.has(trimmed)) {
      errors.push(`نام تیم «${trimmed}» تکراری است؛ برای هر تیم نام یکتا انتخاب کنید.`);
    } else {
      normalizedNames.add(trimmed);
    }
  });

  if (config.selectedCategoryIds.length === 0) {
    errors.push('حداقل یک دسته‌بندی موضوعی باید برای بازی انتخاب شود.');
  }

  if (config.rounds < 1 || config.rounds > 10) {
    errors.push('تعداد دورهای بازی باید بین ۱ تا ۱۰ دور باشد.');
  }

  if (config.turnDurationSec < 30 || config.turnDurationSec > 240) {
    errors.push('زمان هر نوبت باید بین ۳۰ تا ۲۴۰ ثانیه باشد.');
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export interface TurnScoreBreakdown {
  basePoints: number;
  speedBonus: number;
  penalties: number;
  netPoints: number;
}

export function calculateTurnScore(params: {
  difficulty: Difficulty;
  outcome: 'guessed' | 'timeout' | 'skipped' | 'max_fouls';
  durationMs: number;
  fouls: number;
  swapsUsed: number;
  config: GameConfig;
}): TurnScoreBreakdown {
  const {difficulty, outcome, durationMs, fouls, swapsUsed, config} = params;
  const foulPenalty = fouls * config.foulPenaltyPoints;
  const swapPenalty = swapsUsed * config.swapPenaltyPoints;

  if (outcome !== 'guessed') {
    const penalties = outcome === 'max_fouls' ? foulPenalty : foulPenalty + swapPenalty;
    return {
      basePoints: 0,
      speedBonus: 0,
      penalties,
      netPoints: -penalties,
    };
  }

  const basePoints = config.pointsByDifficulty[difficulty] ?? 2;
  const qualifiedForSpeedBonus =
    config.speedBonusEnabled &&
    fouls === 0 &&
    durationMs <= config.speedBonusThresholdSec * 1000;
  const speedBonus = qualifiedForSpeedBonus ? config.speedBonusPoints : 0;
  const penalties = foulPenalty + swapPenalty;
  const netPoints = Math.max(0, basePoints + speedBonus - penalties);

  return {
    basePoints,
    speedBonus,
    penalties,
    netPoints,
  };
}

export function createMatchState(teams: Team[], config: GameConfig): ActiveMatchState {
  const sanitizedTeams = teams.slice(0, 6).map((t, idx) => ({
    ...t,
    id: t.id && /^[a-zA-Z0-9_-]{1,64}$/.test(t.id) ? t.id : `team_${idx + 1}`,
    name: sanitizeUserText(t.name, 40) || `تیم ${toPersianDigits(idx + 1)}`,
    color: isValidHexColor(t.color) ? t.color : TEAM_PALETTE[idx % TEAM_PALETTE.length].color,
    emblem: TEAM_EMBLEMS.includes(t.emblem) ? t.emblem : TEAM_EMBLEMS[idx % TEAM_EMBLEMS.length],
    score: 0,
    correctCount: 0,
    failedCount: 0,
    foulCount: 0,
    bestGuessTimeMs: null,
  }));

  return {
    matchId: generateSecureId('match'),
    config: {...config, pointsByDifficulty: {...config.pointsByDifficulty}, selectedCategoryIds: [...config.selectedCategoryIds]},
    teams: sanitizedTeams,
    currentRound: 1,
    currentTeamIndex: 0,
    isTieBreaker: false,
    tieBreakerTeamIds: [],
    phase: 'handoff',
    usedWords: [],
    turnHistory: [],
    activeTurn: null,
    startedAt: Date.now(),
    completedAt: null,
    syncedToCloud: false,
  };
}

export function getRankedTeams(teams: Team[]): Team[] {
  return [...teams].sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
    if (a.foulCount !== b.foulCount) return a.foulCount - b.foulCount;
    const aTime = a.bestGuessTimeMs ?? Number.MAX_SAFE_INTEGER;
    const bTime = b.bestGuessTimeMs ?? Number.MAX_SAFE_INTEGER;
    return aTime - bTime;
  });
}

export function getTiedLeaderIds(teams: Team[]): string[] {
  if (teams.length < 2) return [];
  const maxScore = Math.max(...teams.map((t) => t.score));
  const leaders = teams.filter((t) => t.score === maxScore);
  return leaders.length > 1 ? leaders.map((t) => t.id) : [];
}

export function applyTurnOutcome(
  match: ActiveMatchState,
  entry: TurnLogEntry,
): ActiveMatchState {
  const updatedTeams = match.teams.map((team) => {
    if (team.id !== entry.teamId) return team;
    const nextScore = Math.max(0, team.score + entry.netPoints);
    const isGuessed = entry.outcome === 'guessed';
    const nextBest =
      isGuessed && (team.bestGuessTimeMs === null || entry.durationMs < team.bestGuessTimeMs)
        ? entry.durationMs
        : team.bestGuessTimeMs;
    return {
      ...team,
      score: nextScore,
      correctCount: team.correctCount + (isGuessed ? 1 : 0),
      failedCount: team.failedCount + (isGuessed ? 0 : 1),
      foulCount: team.foulCount + entry.fouls,
      bestGuessTimeMs: nextBest,
    };
  });

  const usedWords = match.usedWords.includes(entry.word)
    ? match.usedWords
    : [...match.usedWords, entry.word];

  return {
    ...match,
    teams: updatedTeams,
    usedWords,
    turnHistory: [...match.turnHistory, entry],
    phase: 'turn_result',
    activeTurn: match.activeTurn
      ? {
          ...match.activeTurn,
          lastResult: entry,
        }
      : null,
  };
}

export function advanceToNextTurn(match: ActiveMatchState): ActiveMatchState {
  // Determine eligible team indices (all teams normally, or tied teams during tie-breaker)
  const eligibleIndices = match.isTieBreaker
    ? match.teams
        .map((t, i) => (match.tieBreakerTeamIds.includes(t.id) ? i : -1))
        .filter((i) => i >= 0)
    : match.teams.map((_, i) => i);

  const posInEligible = eligibleIndices.indexOf(match.currentTeamIndex);
  const hasNextTeamInRound = posInEligible >= 0 && posInEligible < eligibleIndices.length - 1;

  if (hasNextTeamInRound) {
    return {
      ...match,
      currentTeamIndex: eligibleIndices[posInEligible + 1],
      phase: 'handoff',
      activeTurn: null,
    };
  }

  // Round ended!
  if (!match.isTieBreaker && match.currentRound < match.config.rounds) {
    return {
      ...match,
      currentRound: match.currentRound + 1,
      currentTeamIndex: 0,
      phase: 'handoff',
      activeTurn: null,
    };
  }

  // Final round (or tie-breaker round) ended -> check for tie among leaders
  const tiedLeaders = getTiedLeaderIds(
    match.isTieBreaker
      ? match.teams.filter((t) => match.tieBreakerTeamIds.includes(t.id))
      : match.teams,
  );

  if (tiedLeaders.length > 1) {
    const firstTiedIndex = match.teams.findIndex((t) => t.id === tiedLeaders[0]);
    return {
      ...match,
      isTieBreaker: true,
      tieBreakerTeamIds: tiedLeaders,
      currentRound: match.currentRound + 1,
      currentTeamIndex: Math.max(0, firstTiedIndex),
      phase: 'handoff',
      activeTurn: null,
    };
  }

  return {
    ...match,
    phase: 'gameover',
    activeTurn: null,
    completedAt: Date.now(),
  };
}

export function sortSpeedRecords(records: SpeedRecord[]): SpeedRecord[] {
  return [...records].sort((a, b) => {
    if (a.durationMs !== b.durationMs) return a.durationMs - b.durationMs;
    if (b.points !== a.points) return b.points - a.points;
    return b.createdAt - a.createdAt;
  });
}

export function sortMatchResults(results: MatchResultSummary[]): MatchResultSummary[] {
  return [...results].sort((a, b) => {
    if (b.winnerScore !== a.winnerScore) return b.winnerScore - a.winnerScore;
    const aFast = a.fastestGuessMs > 0 ? a.fastestGuessMs : Number.MAX_SAFE_INTEGER;
    const bFast = b.fastestGuessMs > 0 ? b.fastestGuessMs : Number.MAX_SAFE_INTEGER;
    if (aFast !== bFast) return aFast - bFast;
    return b.createdAt - a.createdAt;
  });
}

export function getFastestGuessInMatch(history: TurnLogEntry[]): TurnLogEntry | null {
  const guessed = history.filter((h) => h.outcome === 'guessed' && h.durationMs > 0);
  if (guessed.length === 0) return null;
  return guessed.reduce((best, curr) => (curr.durationMs < best.durationMs ? curr : best));
}
