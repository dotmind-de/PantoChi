import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type {
  ActiveMatchState,
  Difficulty,
  MatchResultSummary,
  PublicProfileSummary,
  SpeedRecord,
  WordItem,
} from '../types/game';
import {CATEGORY_LIST} from '../data/wordBank';
import {TEAM_EMBLEMS, TEAM_PALETTE, isValidHexColor, sanitizeUserText} from '../game/engine';
import {OperationType, auth, db, handleFirestoreError} from './firebase';

const VALID_CATEGORY_IDS = new Set(CATEGORY_LIST.map((c) => c.id));
const VALID_DIFFICULTIES = new Set<Difficulty>(['easy', 'medium', 'hard']);
const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const MAX_CUSTOM_WORDS = 200;

function isValidCategory(id: unknown): id is string {
  return typeof id === 'string' && VALID_CATEGORY_IDS.has(id);
}

function isValidDifficulty(diff: unknown): diff is Difficulty {
  return typeof diff === 'string' && VALID_DIFFICULTIES.has(diff as Difficulty);
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

const STORAGE_KEYS = {
  ACTIVE_MATCH: 'adabazi_active_match_v1',
  LOCAL_SPEED_RECORDS: 'adabazi_speed_records_v1',
  LOCAL_MATCH_RESULTS: 'adabazi_match_results_v1',
  CUSTOM_WORDS: 'adabazi_custom_words_v1',
  OFFLINE_QUEUE: 'adabazi_offline_queue_v1',
  LOCAL_STATS: 'adabazi_local_stats_v1',
  PRIVACY_PREFS: 'pantochi_privacy_prefs_v1',
};

export interface PrivacyPreferences {
  noticeAcknowledged: boolean;
  consentTimestamp: number | null;
  cloudSyncConsent: boolean;
  publicLeaderboardOptIn: boolean;
  customDisplayName: string;
}

const DEFAULT_PRIVACY_PREFS: PrivacyPreferences = {
  noticeAcknowledged: false,
  consentTimestamp: null,
  cloudSyncConsent: false,
  publicLeaderboardOptIn: false, // GDPR Art. 25 Privacy by Default
  customDisplayName: '',
};

export interface LocalCumulativeStats {
  gamesPlayed: number;
  totalWordsGuessed: number;
  totalScore: number;
  bestGuessTimeMs: number | null;
}

export type OfflineQueueItem =
  | {type: 'speed_record'; id: string; payload: SpeedRecord}
  | {type: 'match_result'; id: string; payload: MatchResultSummary};

const SEED_COMMUNITY_SPEED_RECORDS: SpeedRecord[] = [
  {
    id: 'seed_sr_1',
    ownerId: 'community_1',
    playerName: 'آرش کاظمی',
    teamName: 'تیم سیمرغ',
    word: 'قورمه‌سبزی',
    categoryId: 'food',
    difficulty: 'easy',
    points: 2,
    durationMs: 4800,
    fouls: 0,
    isPublic: true,
    createdAt: Date.now() - 86400000 * 5,
    source: 'community',
  },
  {
    id: 'seed_sr_2',
    ownerId: 'community_2',
    playerName: 'نگار رضایی',
    teamName: 'تیم فیروزه',
    word: 'مارگزیده از ریسمان سیاه و سفید می‌ترسد',
    categoryId: 'proverbs',
    difficulty: 'hard',
    points: 6,
    durationMs: 11400,
    fouls: 0,
    isPublic: true,
    createdAt: Date.now() - 86400000 * 4,
    source: 'community',
  },
  {
    id: 'seed_sr_3',
    ownerId: 'community_3',
    playerName: 'پارسا احمدی',
    teamName: 'تیم خورشید',
    word: 'ضربه برگردان قیچی',
    categoryId: 'sports',
    difficulty: 'medium',
    points: 4,
    durationMs: 6300,
    fouls: 0,
    isPublic: true,
    createdAt: Date.now() - 86400000 * 3,
    source: 'community',
  },
  {
    id: 'seed_sr_4',
    ownerId: 'community_4',
    playerName: 'مهسا شریفی',
    teamName: 'تیم طوفان',
    word: 'جدایی نادر از سیمین',
    categoryId: 'cinema',
    difficulty: 'easy',
    points: 2,
    durationMs: 5600,
    fouls: 0,
    isPublic: true,
    createdAt: Date.now() - 86400000 * 2,
    source: 'community',
  },
  {
    id: 'seed_sr_5',
    ownerId: 'community_5',
    playerName: 'کیانوش مرادی',
    teamName: 'تیم آرش',
    word: 'تلاش برای جمع کردن چادر مسافرتی فنری',
    categoryId: 'actions',
    difficulty: 'hard',
    points: 6,
    durationMs: 13900,
    fouls: 0,
    isPublic: true,
    createdAt: Date.now() - 86400000,
    source: 'community',
  },
];

const SEED_COMMUNITY_MATCHES: MatchResultSummary[] = [
  {
    id: 'seed_mr_1',
    ownerId: 'community_1',
    winnerTeamName: 'تیم سیمرغ',
    winnerScore: 28,
    teamCount: 4,
    rounds: 4,
    totalGuessed: 14,
    fastestGuessMs: 4800,
    isPublic: true,
    createdAt: Date.now() - 86400000 * 4,
    source: 'community',
  },
  {
    id: 'seed_mr_2',
    ownerId: 'community_2',
    winnerTeamName: 'تیم فیروزه',
    winnerScore: 22,
    teamCount: 2,
    rounds: 3,
    totalGuessed: 10,
    fastestGuessMs: 6300,
    isPublic: true,
    createdAt: Date.now() - 86400000 * 2,
    source: 'community',
  },
  {
    id: 'seed_mr_3',
    ownerId: 'community_3',
    winnerTeamName: 'تیم خورشید',
    winnerScore: 34,
    teamCount: 3,
    rounds: 5,
    totalGuessed: 18,
    fastestGuessMs: 7100,
    isPublic: true,
    createdAt: Date.now() - 86400000,
    source: 'community',
  },
];

const SEED_COMMUNITY_PROFILES: PublicProfileSummary[] = [
  {
    uid: 'community_1',
    displayName: 'آرش کاظمی',
    totalScore: 142,
    gamesPlayed: 8,
    gamesWon: 6,
    totalWordsGuessed: 47,
    bestGuessTimeMs: 4800,
    isPublic: true,
    source: 'community',
  },
  {
    uid: 'community_2',
    displayName: 'نگار رضایی',
    totalScore: 118,
    gamesPlayed: 6,
    gamesWon: 4,
    totalWordsGuessed: 39,
    bestGuessTimeMs: 6100,
    isPublic: true,
    source: 'community',
  },
  {
    uid: 'community_3',
    displayName: 'پارسا احمدی',
    totalScore: 96,
    gamesPlayed: 5,
    gamesWon: 3,
    totalWordsGuessed: 31,
    bestGuessTimeMs: 6300,
    isPublic: true,
    source: 'community',
  },
];

function safeReadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw, (propKey, propVal) => {
      if (FORBIDDEN_JSON_KEYS.has(propKey)) {
        return undefined;
      }
      return propVal;
    });
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJSON<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota exceptions gracefully
  }
}

export function sanitizeDocId(raw: string): string {
  const cleaned = String(raw ?? '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 100);
  return cleaned.length > 0 ? cleaned : `id_${Date.now()}`;
}

function clampString(val: string, maxLen: number, fallback: string): string {
  const cleaned = sanitizeUserText(val, maxLen);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function loadPrivacyPreferences(): PrivacyPreferences {
  const raw = safeReadJSON<Partial<PrivacyPreferences>>(STORAGE_KEYS.PRIVACY_PREFS, DEFAULT_PRIVACY_PREFS);
  return {
    noticeAcknowledged: Boolean(raw.noticeAcknowledged),
    consentTimestamp:
      typeof raw.consentTimestamp === 'number' && Number.isFinite(raw.consentTimestamp) && raw.consentTimestamp > 0
        ? Math.round(raw.consentTimestamp)
        : null,
    cloudSyncConsent: Boolean(raw.cloudSyncConsent),
    publicLeaderboardOptIn: Boolean(raw.publicLeaderboardOptIn),
    customDisplayName: sanitizeUserText(String(raw.customDisplayName ?? ''), 40),
  };
}

export function savePrivacyPreferences(prefs: PrivacyPreferences): PrivacyPreferences {
  const sanitized: PrivacyPreferences = {
    noticeAcknowledged: Boolean(prefs.noticeAcknowledged),
    consentTimestamp: prefs.consentTimestamp ?? Date.now(),
    cloudSyncConsent: Boolean(prefs.cloudSyncConsent),
    publicLeaderboardOptIn: Boolean(prefs.publicLeaderboardOptIn),
    customDisplayName: sanitizeUserText(prefs.customDisplayName, 40),
  };
  safeWriteJSON(STORAGE_KEYS.PRIVACY_PREFS, sanitized);
  return sanitized;
}

// --- Local Persistence (with runtime schema validation) ---

export function loadActiveMatch(): ActiveMatchState | null {
  const raw = safeReadJSON<unknown>(STORAGE_KEYS.ACTIVE_MATCH, null);
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<ActiveMatchState>;
  if (
    typeof candidate.matchId !== 'string' ||
    !Array.isArray(candidate.teams) ||
    candidate.teams.length < 2 ||
    candidate.teams.length > 6 ||
    !candidate.config ||
    typeof candidate.config !== 'object'
  ) {
    return null;
  }

  const validPhases = new Set(['handoff', 'preview', 'playing', 'paused', 'turn_result', 'gameover']);
  if (typeof candidate.phase !== 'string' || !validPhases.has(candidate.phase)) {
    return null;
  }

  const sanitizedTeams = candidate.teams.map((t, idx) => ({
    id: typeof t?.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(t.id) ? t.id : `team_${idx + 1}`,
    name: clampString(String(t?.name ?? ''), 40, `تیم ${idx + 1}`),
    color: isValidHexColor(t?.color) ? t.color : TEAM_PALETTE[idx % TEAM_PALETTE.length].color,
    emblem: typeof t?.emblem === 'string' && TEAM_EMBLEMS.includes(t.emblem) ? t.emblem : TEAM_EMBLEMS[idx % TEAM_EMBLEMS.length],
    members: Array.isArray(t?.members)
      ? t.members.slice(0, 12).map((m) => clampString(String(m), 40, 'بازیکن'))
      : [],
    score: clampInt(t?.score, 0, 5000, 0),
    correctCount: clampInt(t?.correctCount, 0, 500, 0),
    failedCount: clampInt(t?.failedCount, 0, 500, 0),
    foulCount: clampInt(t?.foulCount, 0, 500, 0),
    bestGuessTimeMs:
      typeof t?.bestGuessTimeMs === 'number' && Number.isFinite(t.bestGuessTimeMs) && t.bestGuessTimeMs >= 500
        ? clampInt(t.bestGuessTimeMs, 500, 300000, 500)
        : null,
  }));

  const selectedCats = Array.isArray(candidate.config.selectedCategoryIds)
    ? candidate.config.selectedCategoryIds.filter((c): c is string => isValidCategory(c))
    : [];

  return {
    ...candidate,
    matchId: sanitizeDocId(candidate.matchId),
    teams: sanitizedTeams,
    currentRound: clampInt(candidate.currentRound, 1, 20, 1),
    currentTeamIndex: clampInt(candidate.currentTeamIndex, 0, sanitizedTeams.length - 1, 0),
    config: {
      ...candidate.config,
      rounds: clampInt(candidate.config.rounds, 1, 15, 3),
      turnDurationSec: clampInt(candidate.config.turnDurationSec, 30, 240, 90),
      maxFoulsPerTurn: clampInt(candidate.config.maxFoulsPerTurn, 1, 10, 3),
      foulPenaltyPoints: clampInt(candidate.config.foulPenaltyPoints, 0, 5, 1),
      maxSwapsPerTurn: clampInt(candidate.config.maxSwapsPerTurn, 0, 5, 2),
      swapPenaltyPoints: clampInt(candidate.config.swapPenaltyPoints, 0, 5, 1),
      selectedCategoryIds: selectedCats.length > 0 ? selectedCats : CATEGORY_LIST.map((c) => c.id),
    },
    usedWords: Array.isArray(candidate.usedWords)
      ? candidate.usedWords.filter((w): w is string => typeof w === 'string').slice(0, 500)
      : [],
    turnHistory: Array.isArray(candidate.turnHistory) ? candidate.turnHistory.slice(0, 300) : [],
  } as ActiveMatchState;
}

export function saveActiveMatch(match: ActiveMatchState | null): void {
  if (!match) {
    localStorage.removeItem(STORAGE_KEYS.ACTIVE_MATCH);
  } else {
    safeWriteJSON(STORAGE_KEYS.ACTIVE_MATCH, match);
  }
}

export function loadCustomWords(): WordItem[] {
  const raw = safeReadJSON<unknown>(STORAGE_KEYS.CUSTOM_WORDS, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is WordItem => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const text = sanitizeUserText(String(item.text ?? ''), 80);
      return {
        id: sanitizeDocId(String(item.id ?? '')),
        text,
        categoryId: isValidCategory(item.categoryId) ? item.categoryId : CATEGORY_LIST[0].id,
        difficulty: isValidDifficulty(item.difficulty) ? item.difficulty : 'medium',
        isCustom: true,
      };
    })
    .filter((item) => item.text.length >= 2)
    .slice(0, MAX_CUSTOM_WORDS);
}

export function saveCustomWords(words: WordItem[]): void {
  safeWriteJSON(STORAGE_KEYS.CUSTOM_WORDS, words.slice(0, MAX_CUSTOM_WORDS));
}

export function loadLocalStats(): LocalCumulativeStats {
  const raw = safeReadJSON<Partial<LocalCumulativeStats>>(STORAGE_KEYS.LOCAL_STATS, {});
  const rawBest =
    typeof raw.bestGuessTimeMs === 'number' && Number.isFinite(raw.bestGuessTimeMs) && raw.bestGuessTimeMs >= 500
      ? clampInt(raw.bestGuessTimeMs, 500, 300000, 500)
      : null;
  return {
    gamesPlayed: clampInt(raw.gamesPlayed, 0, 100000, 0),
    totalWordsGuessed: clampInt(raw.totalWordsGuessed, 0, 500000, 0),
    totalScore: clampInt(raw.totalScore, 0, 1000000, 0),
    bestGuessTimeMs: rawBest,
  };
}

export function updateLocalStats(delta: {
  gamesPlayed?: number;
  wordsGuessed?: number;
  score?: number;
  guessTimeMs?: number | null;
}): LocalCumulativeStats {
  const current = loadLocalStats();
  const nextBest =
    delta.guessTimeMs && delta.guessTimeMs > 0
      ? current.bestGuessTimeMs === null
        ? delta.guessTimeMs
        : Math.min(current.bestGuessTimeMs, delta.guessTimeMs)
      : current.bestGuessTimeMs;
  const updated: LocalCumulativeStats = {
    gamesPlayed: current.gamesPlayed + (delta.gamesPlayed ?? 0),
    totalWordsGuessed: current.totalWordsGuessed + (delta.wordsGuessed ?? 0),
    totalScore: current.totalScore + (delta.score ?? 0),
    bestGuessTimeMs: nextBest,
  };
  safeWriteJSON(STORAGE_KEYS.LOCAL_STATS, updated);
  return updated;
}

export function loadLocalSpeedRecords(): SpeedRecord[] {
  const raw = safeReadJSON<unknown>(STORAGE_KEYS.LOCAL_SPEED_RECORDS, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((r): r is Partial<SpeedRecord> => Boolean(r && typeof r === 'object'))
    .map((r) => ({
      id: sanitizeDocId(String(r.id ?? '')),
      ownerId: sanitizeDocId(String(r.ownerId ?? 'local_user')),
      playerName: clampString(String(r.playerName ?? ''), 60, 'بازیکن'),
      teamName: clampString(String(r.teamName ?? ''), 60, 'تیم ۱'),
      word: clampString(String(r.word ?? ''), 100, 'کلمه'),
      categoryId: isValidCategory(r.categoryId) ? r.categoryId : CATEGORY_LIST[0].id,
      difficulty: isValidDifficulty(r.difficulty) ? r.difficulty : 'easy',
      points: clampInt(r.points, 1, 12, 2),
      durationMs: clampInt(r.durationMs, 500, 300000, 10000),
      fouls: clampInt(r.fouls, 0, 10, 0),
      isPublic: Boolean(r.isPublic ?? true),
      createdAt: clampInt(r.createdAt, 0, Date.now() + 86400000, Date.now()),
      source: (r.source === 'online' || r.source === 'community' ? r.source : 'local') as SpeedRecord['source'],
      pendingSync: Boolean(r.pendingSync),
    }))
    .slice(0, 150);
}

export function saveLocalSpeedRecord(record: SpeedRecord): SpeedRecord[] {
  const existing = loadLocalSpeedRecords().filter((r) => r.id !== record.id);
  const next = [record, ...existing].slice(0, 150);
  safeWriteJSON(STORAGE_KEYS.LOCAL_SPEED_RECORDS, next);
  return next;
}

export function removeLocalSpeedRecord(id: string): SpeedRecord[] {
  const next = loadLocalSpeedRecords().filter((r) => r.id !== id);
  safeWriteJSON(STORAGE_KEYS.LOCAL_SPEED_RECORDS, next);
  const queue = loadOfflineQueue().filter((q) => q.id !== id);
  safeWriteJSON(STORAGE_KEYS.OFFLINE_QUEUE, queue);
  return next;
}

export function loadLocalMatchResults(): MatchResultSummary[] {
  const raw = safeReadJSON<unknown>(STORAGE_KEYS.LOCAL_MATCH_RESULTS, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((m): m is Partial<MatchResultSummary> => Boolean(m && typeof m === 'object'))
    .map((m) => {
      const rawFastest = clampInt(m.fastestGuessMs, 0, 300000, 0);
      return {
        id: sanitizeDocId(String(m.id ?? '')),
        ownerId: sanitizeDocId(String(m.ownerId ?? 'local_user')),
        winnerTeamName: clampString(String(m.winnerTeamName ?? ''), 60, 'تیم برنده'),
        winnerScore: clampInt(m.winnerScore, 0, 5000, 0),
        teamCount: clampInt(m.teamCount, 2, 6, 2),
        rounds: clampInt(m.rounds, 1, 15, 3),
        totalGuessed: clampInt(m.totalGuessed, 0, 500, 0),
        fastestGuessMs: rawFastest === 0 ? 0 : Math.max(500, rawFastest),
        isPublic: Boolean(m.isPublic ?? true),
        createdAt: clampInt(m.createdAt, 0, Date.now() + 86400000, Date.now()),
        source: (m.source === 'online' || m.source === 'community' ? m.source : 'local') as MatchResultSummary['source'],
        pendingSync: Boolean(m.pendingSync),
      };
    })
    .slice(0, 100);
}

export function saveLocalMatchResult(result: MatchResultSummary): MatchResultSummary[] {
  const existing = loadLocalMatchResults().filter((r) => r.id !== result.id);
  const next = [result, ...existing].slice(0, 100);
  safeWriteJSON(STORAGE_KEYS.LOCAL_MATCH_RESULTS, next);
  return next;
}

export function removeLocalMatchResult(id: string): MatchResultSummary[] {
  const next = loadLocalMatchResults().filter((r) => r.id !== id);
  safeWriteJSON(STORAGE_KEYS.LOCAL_MATCH_RESULTS, next);
  const queue = loadOfflineQueue().filter((q) => q.id !== id);
  safeWriteJSON(STORAGE_KEYS.OFFLINE_QUEUE, queue);
  return next;
}

export function loadOfflineQueue(): OfflineQueueItem[] {
  const raw = safeReadJSON<unknown>(STORAGE_KEYS.OFFLINE_QUEUE, []);
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (item): item is OfflineQueueItem =>
        Boolean(
          item &&
            typeof item === 'object' &&
            ((item as OfflineQueueItem).type === 'speed_record' ||
              (item as OfflineQueueItem).type === 'match_result') &&
            typeof (item as OfflineQueueItem).id === 'string' &&
            (item as OfflineQueueItem).payload &&
            typeof (item as OfflineQueueItem).payload === 'object',
        ),
    )
    .slice(0, 200);
}

export function enqueueOfflineItem(item: OfflineQueueItem): OfflineQueueItem[] {
  const current = loadOfflineQueue().filter((q) => q.id !== item.id);
  const next = [...current, item].slice(-200);
  safeWriteJSON(STORAGE_KEYS.OFFLINE_QUEUE, next);
  return next;
}

// --- Firestore Online Operations (strictly adhering to firebase-blueprint.json & rules) ---

export async function pushSpeedRecordToCloud(record: SpeedRecord): Promise<boolean> {
  const user = auth.currentUser;
  const prefs = loadPrivacyPreferences();
  if (!user || !user.emailVerified || !prefs.cloudSyncConsent || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    if (prefs.cloudSyncConsent) {
      enqueueOfflineItem({type: 'speed_record', id: record.id, payload: {...record, pendingSync: true}});
    }
    return false;
  }

  const docId = sanitizeDocId(record.id);
  const path = `speed_records/${docId}`;
  const validDifficulty: Difficulty = isValidDifficulty(record.difficulty) ? record.difficulty : 'easy';
  const validCategoryId = isValidCategory(record.categoryId) ? record.categoryId : CATEGORY_LIST[0].id;
  const effectivePublic = Boolean(prefs.publicLeaderboardOptIn);
  const preferredName = prefs.customDisplayName || user.displayName || 'بازیکن پانتوچی';

  try {
    await setDoc(doc(db, 'speed_records', docId), {
      ownerId: user.uid,
      playerName: clampString(record.playerName || preferredName, 60, preferredName),
      teamName: clampString(record.teamName, 60, 'تیم ۱'),
      word: clampString(record.word, 100, 'کلمه'),
      categoryId: validCategoryId,
      difficulty: validDifficulty,
      points: clampInt(record.points, 1, 12, 2),
      durationMs: clampInt(record.durationMs, 500, 300000, 10000),
      fouls: clampInt(record.fouls, 0, 10, 0),
      isPublic: effectivePublic,
      createdAt: serverTimestamp(),
    });
    // Mark local copy as synced
    saveLocalSpeedRecord({
      ...record,
      id: docId,
      ownerId: user.uid,
      categoryId: validCategoryId,
      isPublic: effectivePublic,
      source: 'online',
      pendingSync: false,
    });
    return true;
  } catch (error) {
    enqueueOfflineItem({type: 'speed_record', id: docId, payload: {...record, pendingSync: true}});
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return false;
  }
}

export async function pushMatchResultToCloud(result: MatchResultSummary): Promise<boolean> {
  const user = auth.currentUser;
  const prefs = loadPrivacyPreferences();
  if (!user || !user.emailVerified || !prefs.cloudSyncConsent || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    if (prefs.cloudSyncConsent) {
      enqueueOfflineItem({type: 'match_result', id: result.id, payload: {...result, pendingSync: true}});
    }
    return false;
  }

  const docId = sanitizeDocId(result.id);
  const path = `match_results/${docId}`;
  const rawFastest = clampInt(result.fastestGuessMs, 0, 300000, 0);
  const safeFastest = rawFastest === 0 ? 0 : Math.max(500, rawFastest);
  const effectivePublic = Boolean(prefs.publicLeaderboardOptIn);

  try {
    await setDoc(doc(db, 'match_results', docId), {
      ownerId: user.uid,
      winnerTeamName: clampString(result.winnerTeamName, 60, 'تیم برنده'),
      winnerScore: clampInt(result.winnerScore, 0, 5000, 0),
      teamCount: clampInt(result.teamCount, 2, 6, 2),
      rounds: clampInt(result.rounds, 1, 15, 3),
      totalGuessed: clampInt(result.totalGuessed, 0, 500, 0),
      fastestGuessMs: safeFastest,
      isPublic: effectivePublic,
      createdAt: serverTimestamp(),
    });
    saveLocalMatchResult({
      ...result,
      id: docId,
      ownerId: user.uid,
      fastestGuessMs: safeFastest,
      isPublic: effectivePublic,
      source: 'online',
      pendingSync: false,
    });
    await syncUserPublicProfile();
    return true;
  } catch (error) {
    enqueueOfflineItem({type: 'match_result', id: docId, payload: {...result, pendingSync: true}});
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return false;
  }
}

export async function syncUserPublicProfile(): Promise<void> {
  const user = auth.currentUser;
  const prefs = loadPrivacyPreferences();
  if (!user || !user.emailVerified || !prefs.cloudSyncConsent || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return;
  }

  const stats = loadLocalStats();
  const profileRef = doc(db, 'public_profiles', user.uid);
  const path = `public_profiles/${user.uid}`;
  const effectivePublic = Boolean(prefs.publicLeaderboardOptIn);

  try {
    const existingSnap = await getDoc(profileRef);
    const displayName = clampString(
      prefs.customDisplayName || user.displayName || 'بازیکن پانتوچی',
      60,
      'بازیکن پانتوچی',
    );

    if (existingSnap.exists()) {
      const prev = existingSnap.data();
      const prevBest = typeof prev.bestGuessTimeMs === 'number' && prev.bestGuessTimeMs >= 500 ? Math.round(prev.bestGuessTimeMs) : 0;
      const localBest = stats.bestGuessTimeMs && stats.bestGuessTimeMs >= 500 ? Math.round(stats.bestGuessTimeMs) : 0;
      const rawBest =
        prevBest > 0 && localBest > 0
          ? Math.min(prevBest, localBest)
          : Math.max(prevBest, localBest);
      const bestGuessTimeMs = rawBest === 0 ? 0 : clampInt(rawBest, 500, 300000, 500);
      const gamesPlayed = clampInt(Math.max(Number(prev.gamesPlayed || 0), stats.gamesPlayed), 0, 100000, 0);
      const gamesWon = clampInt(Math.max(Number(prev.gamesWon || 0), stats.gamesPlayed), 0, gamesPlayed, 0);

      await setDoc(
        profileRef,
        {
          uid: user.uid,
          displayName,
          totalScore: clampInt(Math.max(Number(prev.totalScore || 0), stats.totalScore), 0, 1000000, 0),
          gamesPlayed,
          gamesWon,
          totalWordsGuessed: clampInt(Math.max(Number(prev.totalWordsGuessed || 0), stats.totalWordsGuessed), 0, 500000, 0),
          bestGuessTimeMs,
          isPublic: effectivePublic,
          createdAt: prev.createdAt,
          updatedAt: serverTimestamp(),
        },
        {merge: false},
      );
    } else {
      const gamesPlayed = clampInt(stats.gamesPlayed, 0, 100000, 0);
      const localBest = stats.bestGuessTimeMs && stats.bestGuessTimeMs >= 500 ? clampInt(stats.bestGuessTimeMs, 500, 300000, 500) : 0;
      await setDoc(profileRef, {
        uid: user.uid,
        displayName,
        totalScore: clampInt(stats.totalScore, 0, 1000000, 0),
        gamesPlayed,
        gamesWon: gamesPlayed,
        totalWordsGuessed: clampInt(stats.totalWordsGuessed, 0, 500000, 0),
        bestGuessTimeMs: localBest,
        isPublic: effectivePublic,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.WRITE, path);
    }
  }
}

export async function flushOfflineSyncQueue(): Promise<{synced: number; remaining: number}> {
  const user = auth.currentUser;
  const prefs = loadPrivacyPreferences();
  if (!user || !user.emailVerified || !prefs.cloudSyncConsent || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return {synced: 0, remaining: loadOfflineQueue().length};
  }

  const queue = loadOfflineQueue();
  if (queue.length === 0) return {synced: 0, remaining: 0};

  let synced = 0;
  const remaining: OfflineQueueItem[] = [];

  for (const item of queue) {
    try {
      if (item.type === 'speed_record') {
        const ok = await pushSpeedRecordToCloud(item.payload);
        if (ok) synced += 1;
        else remaining.push(item);
      } else {
        const ok = await pushMatchResultToCloud(item.payload);
        if (ok) synced += 1;
        else remaining.push(item);
      }
    } catch {
      remaining.push(item);
    }
  }

  safeWriteJSON(STORAGE_KEYS.OFFLINE_QUEUE, remaining);
  return {synced, remaining: remaining.length};
}

// --- GDPR Data Subject Rights: Rectification (Art. 16), Consent Withdrawal (Art. 7(3)), Portability (Art. 15/20), Erasure (Art. 17) ---

export async function updateCloudPrivacySettings(params: {
  publicLeaderboardOptIn: boolean;
  customDisplayName?: string;
}): Promise<{updatedDocs: number}> {
  const user = auth.currentUser;
  const current = loadPrivacyPreferences();
  const nextPrefs = savePrivacyPreferences({
    ...current,
    noticeAcknowledged: true,
    consentTimestamp: Date.now(),
    publicLeaderboardOptIn: params.publicLeaderboardOptIn,
    customDisplayName: params.customDisplayName !== undefined ? params.customDisplayName : current.customDisplayName,
  });

  // Update local speed & match records visibility
  const localSpeed = loadLocalSpeedRecords().map((r) => ({...r, isPublic: nextPrefs.publicLeaderboardOptIn}));
  safeWriteJSON(STORAGE_KEYS.LOCAL_SPEED_RECORDS, localSpeed);
  const localMatches = loadLocalMatchResults().map((m) => ({...m, isPublic: nextPrefs.publicLeaderboardOptIn}));
  safeWriteJSON(STORAGE_KEYS.LOCAL_MATCH_RESULTS, localMatches);

  if (!user || !user.emailVerified || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return {updatedDocs: 0};
  }

  let updatedDocs = 0;
  const profileRef = doc(db, 'public_profiles', user.uid);
  try {
    const snap = await getDoc(profileRef);
    if (snap.exists()) {
      const displayName = clampString(
        nextPrefs.customDisplayName || user.displayName || 'بازیکن پانتوچی',
        60,
        'بازیکن پانتوچی',
      );
      await updateDoc(profileRef, {
        isPublic: nextPrefs.publicLeaderboardOptIn,
        displayName,
        updatedAt: serverTimestamp(),
      });
      updatedDocs += 1;
    }
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.UPDATE, `public_profiles/${user.uid}`);
    }
  }

  try {
    const ownSrSnap = await getDocs(
      query(collection(db, 'speed_records'), where('ownerId', '==', user.uid), limit(100)),
    );
    for (const d of ownSrSnap.docs) {
      if (Boolean(d.data().isPublic) !== nextPrefs.publicLeaderboardOptIn) {
        await updateDoc(d.ref, {isPublic: nextPrefs.publicLeaderboardOptIn});
        updatedDocs += 1;
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.UPDATE, 'speed_records');
    }
  }

  try {
    const ownMrSnap = await getDocs(
      query(collection(db, 'match_results'), where('ownerId', '==', user.uid), limit(100)),
    );
    for (const d of ownMrSnap.docs) {
      if (Boolean(d.data().isPublic) !== nextPrefs.publicLeaderboardOptIn) {
        await updateDoc(d.ref, {isPublic: nextPrefs.publicLeaderboardOptIn});
        updatedDocs += 1;
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.UPDATE, 'match_results');
    }
  }

  return {updatedDocs};
}

export async function exportAllUserData(): Promise<Record<string, unknown>> {
  const user = auth.currentUser;
  const cloudData: {
    profile: Record<string, unknown> | null;
    speedRecords: Record<string, unknown>[];
    matchResults: Record<string, unknown>[];
  } = {
    profile: null,
    speedRecords: [],
    matchResults: [],
  };

  if (user && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      const profSnap = await getDoc(doc(db, 'public_profiles', user.uid));
      if (profSnap.exists()) {
        cloudData.profile = profSnap.data();
      }
    } catch {
      // Ignore offline/unreachable errors during export
    }

    try {
      const srSnap = await getDocs(
        query(collection(db, 'speed_records'), where('ownerId', '==', user.uid), limit(100)),
      );
      cloudData.speedRecords = srSnap.docs.map((d) => ({id: d.id, ...d.data()}));
    } catch {
      // Ignore
    }

    try {
      const mrSnap = await getDocs(
        query(collection(db, 'match_results'), where('ownerId', '==', user.uid), limit(100)),
      );
      cloudData.matchResults = mrSnap.docs.map((d) => ({id: d.id, ...d.data()}));
    } catch {
      // Ignore
    }
  }

  return {
    application: 'Pantochi (پانتوچی)',
    dataController: 'Reza Alami (رضا عالمی) - https://www.dotMind.de',
    regulation: 'EU GDPR (Art. 15 & Art. 20 Data Export)',
    exportedAt: new Date().toISOString(),
    accountSummary: user
      ? {uid: user.uid, displayName: user.displayName || null, emailVerified: user.emailVerified}
      : {mode: 'offline_guest'},
    localData: {
      privacyPreferences: loadPrivacyPreferences(),
      cumulativeStats: loadLocalStats(),
      activeMatch: loadActiveMatch(),
      customWords: loadCustomWords(),
      speedRecords: loadLocalSpeedRecords(),
      matchResults: loadLocalMatchResults(),
      offlineSyncQueue: loadOfflineQueue(),
    },
    cloudData,
  };
}

export async function deleteAllUserData(): Promise<{deletedCloudDocs: number}> {
  const user = auth.currentUser;
  let deletedCloudDocs = 0;

  if (user && user.emailVerified && (typeof navigator === 'undefined' || navigator.onLine)) {
    try {
      const profRef = doc(db, 'public_profiles', user.uid);
      const profSnap = await getDoc(profRef);
      if (profSnap.exists()) {
        await deleteDoc(profRef);
        deletedCloudDocs += 1;
      }
    } catch (error) {
      if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
        handleFirestoreError(error, OperationType.DELETE, `public_profiles/${user.uid}`);
      }
    }

    try {
      const srSnap = await getDocs(
        query(collection(db, 'speed_records'), where('ownerId', '==', user.uid), limit(100)),
      );
      for (const d of srSnap.docs) {
        await deleteDoc(d.ref);
        deletedCloudDocs += 1;
      }
    } catch (error) {
      if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
        handleFirestoreError(error, OperationType.DELETE, 'speed_records');
      }
    }

    try {
      const mrSnap = await getDocs(
        query(collection(db, 'match_results'), where('ownerId', '==', user.uid), limit(100)),
      );
      for (const d of mrSnap.docs) {
        await deleteDoc(d.ref);
        deletedCloudDocs += 1;
      }
    } catch (error) {
      if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
        handleFirestoreError(error, OperationType.DELETE, 'match_results');
      }
    }
  }

  // Wipe all local browser storage keys for this app
  Object.values(STORAGE_KEYS).forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch {
      // ignore
    }
  });

  return {deletedCloudDocs};
}

export async function deleteCloudSpeedRecord(id: string): Promise<void> {
  const user = auth.currentUser;
  removeLocalSpeedRecord(id);
  if (!user || !user.emailVerified || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return;
  }
  const docId = sanitizeDocId(id);
  const path = `speed_records/${docId}`;
  try {
    await deleteDoc(doc(db, 'speed_records', docId));
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function deleteCloudMatchResult(id: string): Promise<void> {
  const user = auth.currentUser;
  removeLocalMatchResult(id);
  if (!user || !user.emailVerified || (typeof navigator !== 'undefined' && !navigator.onLine)) {
    return;
  }
  const docId = sanitizeDocId(id);
  const path = `match_results/${docId}`;
  try {
    await deleteDoc(doc(db, 'match_results', docId));
  } catch (error) {
    if (error instanceof Error && error.message.toLowerCase().includes('permission')) {
      handleFirestoreError(error, OperationType.DELETE, path);
    }
  }
}

export async function fetchAllLeaderboardData(isOnline: boolean): Promise<{
  speedRecords: SpeedRecord[];
  matchResults: MatchResultSummary[];
  profiles: PublicProfileSummary[];
}> {
  const localSpeed = loadLocalSpeedRecords();
  const localMatches = loadLocalMatchResults();

  let cloudSpeed: SpeedRecord[] = [];
  let cloudMatches: MatchResultSummary[] = [];
  let cloudProfiles: PublicProfileSummary[] = [];

  if (isOnline) {
    try {
      const srQuery = query(
        collection(db, 'speed_records'),
        where('isPublic', '==', true),
        limit(60),
      );
      const srSnap = await getDocs(srQuery);
      cloudSpeed = srSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          playerName: String(data.playerName ?? 'بازیکن'),
          teamName: String(data.teamName ?? 'تیم'),
          word: String(data.word ?? ''),
          categoryId: String(data.categoryId ?? 'cinema'),
          difficulty: (data.difficulty as Difficulty) || 'easy',
          points: Number(data.points ?? 2),
          durationMs: Number(data.durationMs ?? 10000),
          fouls: Number(data.fouls ?? 0),
          isPublic: Boolean(data.isPublic),
          createdAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
          source: 'online',
        };
      });
    } catch {
      // Fallback smoothly to offline data if Firestore is unreachable
    }

    try {
      const mrQuery = query(
        collection(db, 'match_results'),
        where('isPublic', '==', true),
        limit(60),
      );
      const mrSnap = await getDocs(mrQuery);
      cloudMatches = mrSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          winnerTeamName: String(data.winnerTeamName ?? 'تیم برنده'),
          winnerScore: Number(data.winnerScore ?? 0),
          teamCount: Number(data.teamCount ?? 2),
          rounds: Number(data.rounds ?? 3),
          totalGuessed: Number(data.totalGuessed ?? 0),
          fastestGuessMs: Number(data.fastestGuessMs ?? 0),
          isPublic: Boolean(data.isPublic),
          createdAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
          source: 'online',
        };
      });
    } catch {
      // Fallback smoothly
    }

    try {
      const profQuery = query(
        collection(db, 'public_profiles'),
        where('isPublic', '==', true),
        limit(50),
      );
      const profSnap = await getDocs(profQuery);
      cloudProfiles = profSnap.docs.map((d) => {
        const data = d.data();
        return {
          uid: d.id,
          displayName: String(data.displayName ?? 'بازیکن'),
          totalScore: Number(data.totalScore ?? 0),
          gamesPlayed: Number(data.gamesPlayed ?? 0),
          gamesWon: Number(data.gamesWon ?? 0),
          totalWordsGuessed: Number(data.totalWordsGuessed ?? 0),
          bestGuessTimeMs: Number(data.bestGuessTimeMs ?? 0),
          isPublic: Boolean(data.isPublic),
          source: 'online',
        };
      });
    } catch {
      // Fallback smoothly
    }

    const currentUser = auth.currentUser;
    if (currentUser && currentUser.emailVerified) {
      try {
        const ownSrQuery = query(
          collection(db, 'speed_records'),
          where('ownerId', '==', currentUser.uid),
          limit(60),
        );
        const ownSrSnap = await getDocs(ownSrQuery);
        const ownSpeed: SpeedRecord[] = ownSrSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? ''),
            playerName: String(data.playerName ?? 'بازیکن'),
            teamName: String(data.teamName ?? 'تیم'),
            word: String(data.word ?? ''),
            categoryId: String(data.categoryId ?? 'cinema'),
            difficulty: (data.difficulty as Difficulty) || 'easy',
            points: Number(data.points ?? 2),
            durationMs: Number(data.durationMs ?? 10000),
            fouls: Number(data.fouls ?? 0),
            isPublic: Boolean(data.isPublic),
            createdAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
            source: 'online',
          };
        });
        cloudSpeed = [...cloudSpeed, ...ownSpeed];
      } catch {
        // Fallback smoothly
      }

      try {
        const ownMrQuery = query(
          collection(db, 'match_results'),
          where('ownerId', '==', currentUser.uid),
          limit(60),
        );
        const ownMrSnap = await getDocs(ownMrQuery);
        const ownMatches: MatchResultSummary[] = ownMrSnap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerId: String(data.ownerId ?? ''),
            winnerTeamName: String(data.winnerTeamName ?? 'تیم برنده'),
            winnerScore: Number(data.winnerScore ?? 0),
            teamCount: Number(data.teamCount ?? 2),
            rounds: Number(data.rounds ?? 3),
            totalGuessed: Number(data.totalGuessed ?? 0),
            fastestGuessMs: Number(data.fastestGuessMs ?? 0),
            isPublic: Boolean(data.isPublic),
            createdAt: data.createdAt?.toMillis ? data.createdAt.toMillis() : Date.now(),
            source: 'online',
          };
        });
        cloudMatches = [...cloudMatches, ...ownMatches];
      } catch {
        // Fallback smoothly
      }
    }
  }

  // Merge deduplicated by ID (cloud > local > seed)
  const srMap = new Map<string, SpeedRecord>();
  SEED_COMMUNITY_SPEED_RECORDS.forEach((r) => srMap.set(r.id, r));
  localSpeed.forEach((r) => srMap.set(r.id, r));
  cloudSpeed.forEach((r) => srMap.set(r.id, r));

  const mrMap = new Map<string, MatchResultSummary>();
  SEED_COMMUNITY_MATCHES.forEach((m) => mrMap.set(m.id, m));
  localMatches.forEach((m) => mrMap.set(m.id, m));
  cloudMatches.forEach((m) => mrMap.set(m.id, m));

  const profMap = new Map<string, PublicProfileSummary>();
  SEED_COMMUNITY_PROFILES.forEach((p) => profMap.set(p.uid, p));
  cloudProfiles.forEach((p) => profMap.set(p.uid, p));

  return {
    speedRecords: Array.from(srMap.values()),
    matchResults: Array.from(mrMap.values()),
    profiles: Array.from(profMap.values()).sort((a, b) => b.totalScore - a.totalScore),
  };
}
