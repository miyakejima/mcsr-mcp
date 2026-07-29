import type {
  ApiResponse,
  ApiError,
  UserProfile,
  Match,
  VersusStats,
  LeaderboardEntry,
  WeeklyRaceEntry,
  SeasonHistoryEntry,
} from "./types.js";

const BASE_URL = "https://api.mcsrranked.com";
const RATE_LIMIT_MS = 150; // ~400 req/10min — comfortable under the 500 limit

// ─── Simple request queue ──────────────────────────────────────────────────────

let lastRequestTime = 0;

async function throttle(): Promise<void> {
  const now = Date.now();
  const elapsed = now - lastRequestTime;
  if (elapsed < RATE_LIMIT_MS) {
    await new Promise<void>((r) => setTimeout(r, RATE_LIMIT_MS - elapsed));
  }
  lastRequestTime = Date.now();
}

// ─── Simple LRU-ish cache (30s TTL) ───────────────────────────────────────────

interface CacheEntry {
  data: unknown;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 30_000;

function fromCache<T>(key: string): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.data as T;
}

function toCache(key: string, data: unknown): void {
  // Evict oldest if cache grows too large
  if (cache.size > 200) {
    const oldest = [...cache.entries()].sort((a, b) => a[1].expiresAt - b[1].expiresAt)[0];
    if (oldest) cache.delete(oldest[0]);
  }
  cache.set(key, { data, expiresAt: Date.now() + CACHE_TTL_MS });
}

// ─── Core fetch with retry on 429 ─────────────────────────────────────────────

async function apiFetch<T>(path: string, params?: Record<string, string | number | boolean>): Promise<T> {
  const url = new URL(`${BASE_URL}${path}`);
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) {
        url.searchParams.set(k, String(v));
      }
    }
  }

  const cacheKey = url.toString();
  const cached = fromCache<T>(cacheKey);
  if (cached !== null) return cached;

  await throttle();

  const doFetch = async (): Promise<Response> => {
    const res = await fetch(url.toString(), {
      headers: { "User-Agent": "mcsr-mcp/1.0.0" },
    });
    return res;
  };

  let res = await doFetch();

  // Retry once on 429
  if (res.status === 429) {
    await new Promise<void>((r) => setTimeout(r, 2000));
    res = await doFetch();
  }

  const json = (await res.json()) as ApiResponse<T> | ApiError;

  if (!res.ok || (json as ApiResponse<T>).status === "error") {
    const err = json as ApiResponse<ApiError>;
    const msg = err.data?.error ?? `HTTP ${res.status}`;
    throw new Error(`MCSR API error: ${msg}`);
  }

  const result = (json as ApiResponse<T>).data;
  toCache(cacheKey, result);
  return result;
}

// ─── Typed endpoint wrappers ───────────────────────────────────────────────────

export interface GetMatchesParams {
  count?: number;
  season?: number;
  before?: number;
  after?: number;
  excludeDecay?: boolean;
}

export const api = {
  getUser(identifier: string, season?: number): Promise<UserProfile> {
    return apiFetch<UserProfile>(`/users/${encodeURIComponent(identifier)}`, season ? { season } : undefined);
  },

  getUserMatches(identifier: string, params?: GetMatchesParams): Promise<Match[]> {
    return apiFetch<Match[]>(`/users/${encodeURIComponent(identifier)}/matches`, params as Record<string, string | number | boolean>);
  },

  getUserSeasons(identifier: string): Promise<SeasonHistoryEntry[]> {
    return apiFetch<SeasonHistoryEntry[]>(`/users/${encodeURIComponent(identifier)}/seasons`);
  },

  getVersus(id1: string, id2: string, season?: number): Promise<VersusStats> {
    return apiFetch<VersusStats>(
      `/users/${encodeURIComponent(id1)}/versus/${encodeURIComponent(id2)}`,
      season ? { season } : undefined
    );
  },

  getVersusMatches(
    id1: string,
    id2: string,
    params?: Omit<GetMatchesParams, "excludeDecay">
  ): Promise<Match[]> {
    return apiFetch<Match[]>(
      `/users/${encodeURIComponent(id1)}/versus/${encodeURIComponent(id2)}/matches`,
      params as Record<string, string | number | boolean>
    );
  },

  async getLeaderboard(season?: number, count?: number, offset?: number): Promise<LeaderboardEntry[]> {
    const p: Record<string, number> = {};
    if (season !== undefined) p.season = season;
    if (count !== undefined) p.count = count;
    if (offset !== undefined) p.offset = offset;
    const data = await apiFetch<{ season: unknown; users: LeaderboardEntry[] }>("/leaderboard", Object.keys(p).length ? p : undefined);
    return data.users ?? [];
  },

  getMatch(matchId: number): Promise<Match> {
    return apiFetch<Match>(`/matches/${matchId}`);
  },

  async getWeeklyRace(): Promise<WeeklyRaceEntry[]> {
    const data = await apiFetch<{ endsAt: number; id: string; leaderboard: WeeklyRaceEntry[]; seed: unknown }>("/weekly-race");
    return data.leaderboard ?? [];
  },
};
