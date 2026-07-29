import type { Match, PlayerSummary } from "./types.js";

// ─── Time formatting ───────────────────────────────────────────────────────────

/**
 * Convert milliseconds to mm:ss.ms string (e.g. 422811 → "7:02.811")
 */
export function formatTime(ms: number): string {
  if (!ms || ms <= 0) return "DNF";
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const millis = ms % 1000;
  return `${minutes}:${String(seconds).padStart(2, "0")}.${String(millis).padStart(3, "0")}`;
}

/**
 * Convert milliseconds to human-readable duration (e.g. 208686277 → "58h 2m")
 */
export function formatDuration(ms: number): string {
  const hours = Math.floor(ms / 3_600_000);
  const minutes = Math.floor((ms % 3_600_000) / 60_000);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m`;
}

// ─── ELO tiers ────────────────────────────────────────────────────────────────
// TODO: Verify exact thresholds against https://mcsrranked.com
// These approximate values are based on community knowledge — confirm before publishing

const ELO_TIERS = [
  { label: "Obsidian", min: 2000 },
  { label: "Netherite", min: 1500 },
  { label: "Diamond", min: 1200 },
  { label: "Gold", min: 1000 },
  { label: "Iron", min: 800 },
  { label: "Stone", min: 0 },
] as const;

export function eloTier(elo: number): string {
  for (const tier of ELO_TIERS) {
    if (elo >= tier.min) return tier.label;
  }
  return "Stone";
}

// ─── Date formatting ──────────────────────────────────────────────────────────

export function formatDate(unix: number): string {
  return new Date(unix * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC";
}

// ─── VOD link with timestamp ──────────────────────────────────────────────────

/**
 * Returns a Twitch VOD link with a timestamp offset if the VOD started before the match.
 * e.g. "https://www.twitch.tv/videos/123456?t=45m30s"
 */
export function vodWithTimestamp(vodUrl: string, startsAt: number, matchDate: number): string {
  const offsetSec = Math.max(0, matchDate - startsAt);
  if (offsetSec === 0) return vodUrl;
  const h = Math.floor(offsetSec / 3600);
  const m = Math.floor((offsetSec % 3600) / 60);
  const s = offsetSec % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  if (s > 0 || parts.length === 0) parts.push(`${s}s`);
  return `${vodUrl}?t=${parts.join("")}`;
}

// ─── Match helpers ─────────────────────────────────────────────────────────────

export type MatchOutcome = "WIN" | "LOSS" | "FORFEIT" | "DECAYED";

export function matchOutcome(match: Match, playerUuid: string): MatchOutcome {
  if (match.decayed) return "DECAYED";
  if (match.forfeited) {
    // If the player won by forfeit, still counts as win
    return match.result.uuid === playerUuid ? "WIN" : "FORFEIT";
  }
  return match.result.uuid === playerUuid ? "WIN" : "LOSS";
}

export function getOpponent(match: Match, playerUuid: string): PlayerSummary | undefined {
  return match.players.find((p) => p.uuid !== playerUuid);
}

export function getPlayerEloChange(match: Match, playerUuid: string): number {
  return match.changes.find((c) => c.uuid === playerUuid)?.change ?? 0;
}

// ─── Win rate helper ──────────────────────────────────────────────────────────

export function winRate(wins: number, total: number): string {
  if (total === 0) return "N/A";
  return `${Math.round((wins / total) * 100)}%`;
}

// ─── roleType label ───────────────────────────────────────────────────────────

export function roleLabel(roleType: number): string {
  switch (roleType) {
    case 1: return "Verified Streamer";
    case 2: return "Moderator";
    case 3: return "Developer";
    default: return "";
  }
}
