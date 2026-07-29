interface FormStats {
    total: number;
    wins: number;
    losses: number;
    forfeits: number;
    winRate: string;
    avgWinTimeMs: number;
    avgWinTime: string;
    avgLossTimeMs: number;
    avgLossTime: string;
    eloDelta: number;
    longestWinStreak: number;
    longestLossStreak: number;
    bySeedType: Record<string, {
        wins: number;
        losses: number;
        winRate: string;
    }>;
    byBastionType: Record<string, {
        wins: number;
        losses: number;
        winRate: string;
    }>;
    byOpponentEloBracket: Record<string, {
        wins: number;
        losses: number;
        winRate: string;
    }>;
}
export declare function handleAnalyzePlayerForm(args: Record<string, unknown>): Promise<{
    player: {
        nickname: string;
        currentElo: number;
        currentRank: number;
        eloTier: string;
    };
    window: string;
    form: FormStats;
    last5Matches: {
        date: string;
        outcome: import("../formatters.js").MatchOutcome;
        opponent: string;
        opponentElo: number | null;
        winnerTime: string;
        eloChange: number;
        seedType: string;
    }[];
    note: string;
}>;
export declare function handleGetRankContext(args: Record<string, unknown>): Promise<{
    player: {
        nickname: string;
        eloRate: number;
        eloRank: number;
        eloTier: string;
    };
    above: {
        rank: number;
        nickname: string;
        eloRate: number;
        gap: number;
        country: string;
    }[];
    below: {
        rank: number;
        nickname: string;
        eloRate: number;
        gap: number;
        country: string;
    }[];
    milestonesAhead: {
        milestone: string;
        eloNeeded: number;
        targetElo: number | undefined;
    }[];
}>;
export declare function handleScoutOpponent(args: Record<string, unknown>): Promise<{
    target: {
        nickname: string;
        eloRate: number;
        eloRank: number;
        eloTier: string;
        country: string;
        seasonBestTime: string;
        seasonWinRate: string;
        currentWinStreak: number;
        twitch: string | null;
    };
    recentForm: {
        total: number;
        wins: number;
        losses: number;
        forfeits: number;
        winRate: string;
        avgWinTimeMs: number;
        avgWinTime: string;
        avgLossTimeMs: number;
        avgLossTime: string;
        eloDelta: number;
        longestWinStreak: number;
        longestLossStreak: number;
        bySeedType: Record<string, {
            wins: number;
            losses: number;
            winRate: string;
        }>;
        byBastionType: Record<string, {
            wins: number;
            losses: number;
            winRate: string;
        }>;
        byOpponentEloBracket: Record<string, {
            wins: number;
            losses: number;
            winRate: string;
        }>;
        window: string;
    };
    headToHead: {
        totalMatches: number;
        myWins: number;
        theirWins: number;
        myWinRate: string;
        note?: undefined;
    } | {
        totalMatches?: undefined;
        myWins?: undefined;
        theirWins?: undefined;
        myWinRate?: undefined;
        note: string;
    } | null;
    recentVods: string[];
}>;
export declare function handleComparePlayers(args: Record<string, unknown>): Promise<{
    player1: {
        nickname: string;
        eloRate: number;
        eloRank: number;
        eloTier: string;
        country: string;
        seasonBestTime: string;
        seasonWins: number;
        seasonPlayed: number;
        seasonWinRate: string;
        recentForm: {
            window: string;
            winRate: string;
            eloDelta: number;
            avgWinTime: string;
            longestWinStreak: number;
        };
    };
    player2: {
        nickname: string;
        eloRate: number;
        eloRank: number;
        eloTier: string;
        country: string;
        seasonBestTime: string;
        seasonWins: number;
        seasonPlayed: number;
        seasonWinRate: string;
        recentForm: {
            window: string;
            winRate: string;
            eloDelta: number;
            avgWinTime: string;
            longestWinStreak: number;
        };
    };
    headToHead: {
        [x: string]: number | {
            wins: number;
            winRate: string;
        };
        totalMatches: number;
    } | null;
    seedBreakdown: {
        [x: string]: Record<string, {
            wins: number;
            losses: number;
            winRate: string;
        }>;
    };
}>;
export declare function handleFindRivals(args: Record<string, unknown>): Promise<{
    player: {
        nickname: string;
        eloRate: number;
        eloRank: number;
    };
    window: string;
    rivalsFound: number;
    rivals: {
        nickname: string;
        wins: number;
        losses: number;
        eloRate: number;
        eloDiff: number;
        totalGames: number;
        winRate: string;
        netLosses: number;
    }[];
    note: string;
}>;
export declare function handleGetPersonalBests(args: Record<string, unknown>): Promise<{
    player: {
        nickname: string;
        eloRate: number;
    };
    filter: string;
    window: string;
    note: string;
    personalBests: {
        rank: number;
        time: string;
        timeMs: number;
        date: string;
        seedType: string;
        bastionType: string;
        seedVariations: string[];
        opponent: string;
        opponentElo: number | null;
        matchId: number;
        isSeasonBest: boolean;
        isAllTimeBest: boolean;
        vod: string | null;
    }[];
}>;
export declare function handleGetEloHistory(args: Record<string, unknown>): Promise<{
    player: {
        nickname: string;
        currentElo?: undefined;
    };
    timeline: never[];
    summary: null;
    window?: undefined;
} | {
    player: {
        nickname: string;
        currentElo: number;
    };
    window: string;
    summary: {
        startElo: number;
        currentElo: number;
        delta: string;
        peakElo: number;
        troughElo: number;
        longestWinStreak: number;
        longestLossStreak: number;
    };
    timeline: {
        date: string;
        eloAfter: number;
        eloBefore: number;
        change: string;
        outcome: "FORFEIT" | "LOSS" | "WIN";
        opponent: string;
        opponentElo: number | null;
        seedType: string;
    }[];
}>;
export declare function handleGetDecayStatus(args: Record<string, unknown>): Promise<{
    player: {
        nickname: string;
        eloRate: number;
        eloRank: number;
        eloTier: string;
    };
    decay: {
        urgency: string;
        decaysAt: string;
        daysRemaining: number;
        hoursRemaining: number;
        daysSinceLastRankedMatch: number;
        lastRankedMatch: string;
    };
    note: string;
}>;
interface SessionData {
    sessionNumber: number;
    start: string;
    end: string;
    durationMinutes: number;
    matchCount: number;
    wins: number;
    losses: number;
    forfeits: number;
    winRate: string;
    eloStart: number | null;
    eloEnd: number | null;
    eloDelta: string | null;
    bestTime: string | null;
    bestTimeMs: number | null;
}
export declare function handleAnalyzeSessionForm(args: Record<string, unknown>): Promise<{
    player: {
        nickname: string;
        eloRate: number;
    };
    config: {
        sessionGapMinutes: number;
        matchesAnalyzed: number;
    };
    sessionsFound: number;
    overallAcrossSessions: {
        wins: number;
        losses: number;
        winRate: string;
    };
    sessions: SessionData[];
}>;
export declare function handleGetCapabilities(_args: Record<string, unknown>): Promise<{
    name: string;
    description: string;
    howToAsk: string;
    capabilities: {
        category: string;
        description: string;
        examples: string[];
    }[];
    tip: string;
}>;
export {};
//# sourceMappingURL=analysis.d.ts.map