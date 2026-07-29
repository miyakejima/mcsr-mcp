export declare function handleGetPlayer(args: Record<string, unknown>): Promise<{
    nickname: string;
    uuid: string;
    country: string;
    role: string | null;
    elo: {
        current: number;
        rank: number;
        tier: string;
    };
    seasonResult: {
        lastElo: number;
        lastRank: number;
        phasePoints: number;
        highestElo: number;
        lowestElo: number;
        phases: import("../types.js").PhaseResult[];
    };
    seasonStats: {
        wins: number;
        losses: number;
        forfeits: number;
        played: number;
        winRate: string;
        completions: number;
        completionRate: string;
        bestTime: string;
        highestWinStreak: number;
        currentWinStreak: number;
        totalPlaytime: string;
    };
    allTimeStats: {
        wins: number;
        losses: number;
        played: number;
        winRate: string;
        bestTime: string;
        highestWinStreak: number;
    };
    connections: {
        twitch: string | null;
        youtube: string | null;
        discord: string | null;
    };
    timestamps: {
        firstSeen: string;
        lastOnline: string;
        nextDecay: string;
    };
}>;
export declare function handleGetPlayerMatches(args: Record<string, unknown>): Promise<{
    player: {
        nickname: string;
        uuid: string;
        eloRate: number;
    };
    matchCount: number;
    matches: {
        matchId: number;
        season: number;
        date: string;
        category: string;
        seedType: string;
        bastionType: string;
        seedVariations: string[];
        players: {
            nickname: string;
            eloRate: number;
            eloRank: number;
            eloTier: string;
            country: string;
        }[];
        result: {
            winner: string;
            winnerTime: string;
            winnerTimeMs: number;
            forfeited: boolean;
            decayed: boolean;
        };
        perspective?: {
            outcome: import("../formatters.js").MatchOutcome | null;
            eloChange: string | null;
            opponent: {
                nickname: string;
                eloRate: number;
                eloRank: number;
                eloTier: string;
            } | null;
        } | undefined;
        eloChanges: {
            nickname: string;
            change: string;
            newElo: number;
        }[];
        vods: {
            player: string;
            url: string;
        }[];
        personalBestRank: {
            season: number | null;
            allTime: number | null;
        };
    }[];
}>;
export declare function handleGetPlayerSeasons(args: Record<string, unknown>): Promise<{
    player: {
        nickname: string;
        eloRate: number;
        eloRank: number;
    };
    currentSeason: import("../types.js").SeasonResult;
    seasonHistory: import("../types.js").SeasonHistoryEntry[];
}>;
export declare function handleGetVersus(args: Record<string, unknown>): Promise<{
    totalMatches: number;
    player1: {
        nickname: string;
        eloRate: number;
        eloRank: number;
        wins: number;
        winRate: string;
    };
    player2: {
        nickname: string;
        eloRate: number;
        eloRank: number;
        wins: number;
        winRate: string;
    };
}>;
export declare function handleGetVersusMatches(args: Record<string, unknown>): Promise<{
    matchCount: number;
    matches: {
        matchId: number;
        season: number;
        date: string;
        category: string;
        seedType: string;
        bastionType: string;
        seedVariations: string[];
        players: {
            nickname: string;
            eloRate: number;
            eloRank: number;
            eloTier: string;
            country: string;
        }[];
        result: {
            winner: string;
            winnerTime: string;
            winnerTimeMs: number;
            forfeited: boolean;
            decayed: boolean;
        };
        perspective?: {
            outcome: import("../formatters.js").MatchOutcome | null;
            eloChange: string | null;
            opponent: {
                nickname: string;
                eloRate: number;
                eloRank: number;
                eloTier: string;
            } | null;
        } | undefined;
        eloChanges: {
            nickname: string;
            change: string;
            newElo: number;
        }[];
        vods: {
            player: string;
            url: string;
        }[];
        personalBestRank: {
            season: number | null;
            allTime: number | null;
        };
    }[];
}>;
export declare function handleGetLeaderboard(args: Record<string, unknown>): Promise<{
    count: number;
    leaderboard: {
        rank: number;
        nickname: string;
        eloRate: number;
        eloTier: string;
        country: string;
        phasePoints: number;
    }[];
}>;
export declare function handleGetMatch(args: Record<string, unknown>): Promise<{
    matchId: number;
    season: number;
    date: string;
    category: string;
    seedType: string;
    bastionType: string;
    seedVariations: string[];
    players: {
        nickname: string;
        eloRate: number;
        eloRank: number;
        eloTier: string;
        country: string;
    }[];
    result: {
        winner: string;
        winnerTime: string;
        winnerTimeMs: number;
        forfeited: boolean;
        decayed: boolean;
    };
    perspective?: {
        outcome: import("../formatters.js").MatchOutcome | null;
        eloChange: string | null;
        opponent: {
            nickname: string;
            eloRate: number;
            eloRank: number;
            eloTier: string;
        } | null;
    } | undefined;
    eloChanges: {
        nickname: string;
        change: string;
        newElo: number;
    }[];
    vods: {
        player: string;
        url: string;
    }[];
    personalBestRank: {
        season: number | null;
        allTime: number | null;
    };
}>;
export declare function handleGetWeeklyRace(_args: Record<string, unknown>): Promise<{
    count: number;
    entries: {
        rank: number;
        nickname: string;
        country: string | null;
        eloRate: number;
        time: string;
        timeMs: number;
    }[];
}>;
//# sourceMappingURL=primitives.d.ts.map