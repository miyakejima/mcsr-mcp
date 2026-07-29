import type { UserProfile, Match, VersusStats, LeaderboardEntry, WeeklyRaceEntry, SeasonHistoryEntry } from "./types.js";
export interface GetMatchesParams {
    count?: number;
    season?: number;
    before?: number;
    after?: number;
    excludeDecay?: boolean;
}
export declare const api: {
    getUser(identifier: string, season?: number): Promise<UserProfile>;
    getUserMatches(identifier: string, params?: GetMatchesParams): Promise<Match[]>;
    getUserSeasons(identifier: string): Promise<SeasonHistoryEntry[]>;
    getVersus(id1: string, id2: string, season?: number): Promise<VersusStats>;
    getVersusMatches(id1: string, id2: string, params?: Omit<GetMatchesParams, "excludeDecay">): Promise<Match[]>;
    getLeaderboard(season?: number, count?: number, offset?: number): Promise<LeaderboardEntry[]>;
    getMatch(matchId: number): Promise<Match>;
    getWeeklyRace(): Promise<WeeklyRaceEntry[]>;
};
//# sourceMappingURL=api.d.ts.map