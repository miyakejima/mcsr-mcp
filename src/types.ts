// All types derived from live MCSR Ranked API responses + OpenAPI spec
// https://docs.mcsrranked.com / https://api.mcsrranked.com

export type UserIdentifier = string; // username or UUID

export interface ApiResponse<T> {
  status: "success" | "error";
  data: T;
}

export interface ApiError {
  error?: string;
  params?: Record<string, string[]>;
}

// ─── Player / User ────────────────────────────────────────────────────────────

export interface PlayerSummary {
  uuid: string;
  nickname: string;
  roleType: number; // 0=normal, 1=?, 2=mod, 3=developer/notable
  eloRate: number;
  eloRank: number;
  country: string;
}

export interface StatBlock {
  bestTime: { ranked: number; casual: number };
  highestWinStreak: { ranked: number; casual: number };
  currentWinStreak: { ranked: number; casual: number };
  playedMatches: { ranked: number; casual: number };
  playtime: { ranked: number; casual: number };
  completionTime: { ranked: number; casual: number };
  forfeits: { ranked: number; casual: number };
  completions: { ranked: number; casual: number };
  wins: { ranked: number; casual: number };
  loses: { ranked: number; casual: number };
}

export interface Achievement {
  id: string;
  date: number;
  data: string[];
  level: number;
  value: number | null;
  goal: number | null;
}

export interface PhaseResult {
  phase: number;
  eloRate: number;
  eloRank: number;
  point: number;
}

export interface SeasonResult {
  last: { eloRate: number; eloRank: number; phasePoint: number };
  highest: number;
  lowest: number;
  phases: PhaseResult[];
}

export interface UserConnections {
  discord?: { id: string; name: string };
  youtube?: { id: string; name: string };
  twitch?: { id: string; name: string };
}

export interface UserProfile extends PlayerSummary {
  statistics: {
    season: StatBlock;
    total: StatBlock;
  };
  achievements: {
    season: Achievement[];
    total: Achievement[];
  };
  timestamp: {
    firstOnline: number;
    lastOnline: number;
    lastRanked: number;
    nextDecay: number;
  };
  seasonResult: SeasonResult;
  connections: UserConnections;
  weeklyRaces: unknown[];
}

// ─── Matches ──────────────────────────────────────────────────────────────────

export interface SeedInfo {
  id: string;
  overworld: string;
  nether: string;
  endTowers: number[];
  variations: string[];
}

export interface MatchResult {
  uuid: string;
  time: number; // milliseconds
}

export interface EloChange {
  uuid: string;
  change: number;
  eloRate: number;
}

export interface VodLink {
  uuid: string;
  url: string;
  startsAt: number; // unix timestamp when stream started
}

export interface MatchRank {
  season: number | null;
  allTime: number | null;
}

export interface Match {
  id: number;
  type: number;
  seed: SeedInfo;
  category: string;
  gameMode: string;
  players: PlayerSummary[];
  spectators: unknown[];
  result: MatchResult;
  forfeited: boolean;
  decayed: boolean;
  rank: MatchRank;
  vod: VodLink[];
  changes: EloChange[];
  beginner: boolean;
  botSource: string | null;
  season: number;
  date: number; // unix timestamp
  seedType: string;
  bastionType: string;
  tag: string | null;
}

// ─── Versus ───────────────────────────────────────────────────────────────────

export interface VersusStats {
  players: PlayerSummary[];
  results: {
    ranked: Record<string, number>; // keys: "total" + each player's uuid
    casual: Record<string, number>;
  };
  changes: Record<string, number>;
}

// ─── Leaderboard ──────────────────────────────────────────────────────────────

export interface LeaderboardEntry {
  uuid: string;
  nickname: string;
  roleType: number;
  eloRate: number;
  eloRank: number;
  country: string;
  seasonResult: {
    eloRate: number;
    eloRank: number;
    phasePoint: number;
  };
}

// ─── Weekly Race ──────────────────────────────────────────────────────────────

export interface WeeklyRaceEntry {
  rank: number;
  player: {
    uuid: string;
    nickname: string;
    roleType: number;
    eloRate: number;
    eloRank: number;
    country: string | null;
  };
  time: number;
  replayExist: boolean;
}

// ─── Season History ───────────────────────────────────────────────────────────

export interface SeasonHistoryEntry {
  season: number;
  eloRate: number;
  eloRank: number;
  phasePoint: number;
}
