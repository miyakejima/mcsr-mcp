import type { Match, PlayerSummary } from "./types.js";
/**
 * Convert milliseconds to mm:ss.ms string (e.g. 422811 → "7:02.811")
 */
export declare function formatTime(ms: number): string;
/**
 * Convert milliseconds to human-readable duration (e.g. 208686277 → "58h 2m")
 */
export declare function formatDuration(ms: number): string;
export declare function eloTier(elo: number): string;
export declare function formatDate(unix: number): string;
/**
 * Returns a Twitch VOD link with a timestamp offset if the VOD started before the match.
 * e.g. "https://www.twitch.tv/videos/123456?t=45m30s"
 */
export declare function vodWithTimestamp(vodUrl: string, startsAt: number, matchDate: number): string;
export type MatchOutcome = "WIN" | "LOSS" | "FORFEIT" | "DECAYED";
export declare function matchOutcome(match: Match, playerUuid: string): MatchOutcome;
export declare function getOpponent(match: Match, playerUuid: string): PlayerSummary | undefined;
export declare function getPlayerEloChange(match: Match, playerUuid: string): number;
export declare function winRate(wins: number, total: number): string;
export declare function roleLabel(roleType: number): string;
//# sourceMappingURL=formatters.d.ts.map