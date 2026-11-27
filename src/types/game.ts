export type Difficulty = 'easy' | 'medium' | 'hard';

export type AppTab = 'dashboard' | 'setup' | 'leaderboard' | 'rules';

export type GamePhase =
  | 'handoff'
  | 'preview'
  | 'playing'
  | 'paused'
  | 'turn_result'
  | 'gameover';

export interface CategoryMeta {
  id: string;
  name: string;
  description: string;
  accentColor: string;
  iconName: string;
}

export interface CategoryWordPack extends CategoryMeta {
  words: Record<Difficulty, string[]>;
}

export interface WordItem {
  id: string;
  text: string;
  categoryId: string;
  difficulty: Difficulty;
  isCustom?: boolean;
}

export interface Team {
  id: string;
  name: string;
  color: string;
  emblem: string;
  members: string[];
  score: number;
  correctCount: number;
  failedCount: number;
  foulCount: number;
  bestGuessTimeMs: number | null;
}

export interface GameConfig {
  rounds: number;
  turnDurationSec: number;
  maxFoulsPerTurn: number;
  foulPenaltyPoints: number;
  endTurnOnMaxFouls: boolean;
  maxSwapsPerTurn: number;
  swapPenaltyPoints: number;
  pointsByDifficulty: Record<Difficulty, number>;
  speedBonusEnabled: boolean;
  speedBonusThresholdSec: number;
  speedBonusPoints: number;
  opponentPicksWord: boolean;
  selectedCategoryIds: string[];
  soundEnabled: boolean;
  vibrationEnabled: boolean;
}

export interface TurnLogEntry {
  id: string;
  roundNumber: number;
  isTieBreaker: boolean;
  teamId: string;
  teamName: string;
  actorName: string;
  categoryId: string;
  difficulty: Difficulty;
  word: string;
  outcome: 'guessed' | 'timeout' | 'skipped' | 'max_fouls';
  durationMs: number;
  fouls: number;
  swapsUsed: number;
  basePoints: number;
  speedBonus: number;
  penalties: number;
  netPoints: number;
  timestamp: number;
}

export interface ActiveTurnState {
  categoryId: string;
  difficulty: Difficulty;
  word: string;
  actorName: string;
  swapsUsed: number;
  fouls: number;
  foulReasons: string[];
  remainingMs: number;
  totalMs: number;
  wordVisible: boolean;
  startedAtMs: number | null;
  lastResult?: TurnLogEntry;
}

export interface ActiveMatchState {
  matchId: string;
  config: GameConfig;
  teams: Team[];
  currentRound: number;
  currentTeamIndex: number;
  isTieBreaker: boolean;
  tieBreakerTeamIds: string[];
  phase: GamePhase;
  usedWords: string[];
  turnHistory: TurnLogEntry[];
  activeTurn: ActiveTurnState | null;
  startedAt: number;
  completedAt: number | null;
  syncedToCloud: boolean;
}

export interface SpeedRecord {
  id: string;
  ownerId: string;
  playerName: string;
  teamName: string;
  word: string;
  categoryId: string;
  difficulty: Difficulty;
  points: number;
  durationMs: number;
  fouls: number;
  isPublic: boolean;
  createdAt: number;
  source: 'online' | 'local' | 'community';
  pendingSync?: boolean;
}

export interface MatchResultSummary {
  id: string;
  ownerId: string;
  winnerTeamName: string;
  winnerScore: number;
  teamCount: number;
  rounds: number;
  totalGuessed: number;
  fastestGuessMs: number;
  isPublic: boolean;
  createdAt: number;
  source: 'online' | 'local' | 'community';
  pendingSync?: boolean;
}

export interface PublicProfileSummary {
  uid: string;
  displayName: string;
  totalScore: number;
  gamesPlayed: number;
  gamesWon: number;
  totalWordsGuessed: number;
  bestGuessTimeMs: number;
  isPublic: boolean;
  source: 'online' | 'local' | 'community';
}
