import { api } from "../api.js";
import { formatTime, formatDate, formatDuration, eloTier, vodWithTimestamp, matchOutcome, getOpponent, getPlayerEloChange, roleLabel, winRate, } from "../formatters.js";
// ─── Shared match serializer ───────────────────────────────────────────────────
function serializeMatch(match, perspectiveUuid) {
    const outcome = perspectiveUuid ? matchOutcome(match, perspectiveUuid) : null;
    const opponent = perspectiveUuid ? getOpponent(match, perspectiveUuid) : null;
    const eloChange = perspectiveUuid ? getPlayerEloChange(match, perspectiveUuid) : null;
    return {
        matchId: match.id,
        season: match.season,
        date: formatDate(match.date),
        category: match.category,
        seedType: match.seedType,
        bastionType: match.bastionType,
        seedVariations: match.seed.variations,
        players: match.players.map((p) => ({
            nickname: p.nickname,
            eloRate: p.eloRate,
            eloRank: p.eloRank,
            eloTier: eloTier(p.eloRate),
            country: p.country,
        })),
        result: {
            winner: match.players.find((p) => p.uuid === match.result.uuid)?.nickname ?? "unknown",
            winnerTime: formatTime(match.result.time),
            winnerTimeMs: match.result.time,
            forfeited: match.forfeited,
            decayed: match.decayed,
        },
        ...(perspectiveUuid && {
            perspective: {
                outcome,
                eloChange: eloChange !== null ? (eloChange > 0 ? `+${eloChange}` : String(eloChange)) : null,
                opponent: opponent
                    ? {
                        nickname: opponent.nickname,
                        eloRate: opponent.eloRate,
                        eloRank: opponent.eloRank,
                        eloTier: eloTier(opponent.eloRate),
                    }
                    : null,
            },
        }),
        eloChanges: match.changes.map((c) => ({
            nickname: match.players.find((p) => p.uuid === c.uuid)?.nickname ?? c.uuid,
            change: c.change > 0 ? `+${c.change}` : String(c.change),
            newElo: c.eloRate,
        })),
        vods: match.vod.map((v) => ({
            player: match.players.find((p) => p.uuid === v.uuid)?.nickname ?? v.uuid,
            url: vodWithTimestamp(v.url, v.startsAt, match.date),
        })),
        personalBestRank: {
            season: match.rank.season,
            allTime: match.rank.allTime,
        },
    };
}
function serializeProfile(user) {
    const s = user.statistics.season;
    const t = user.statistics.total;
    return {
        nickname: user.nickname,
        uuid: user.uuid,
        country: user.country,
        role: roleLabel(user.roleType) || null,
        elo: {
            current: user.eloRate,
            rank: user.eloRank,
            tier: eloTier(user.eloRate),
        },
        seasonResult: {
            lastElo: user.seasonResult.last.eloRate,
            lastRank: user.seasonResult.last.eloRank,
            phasePoints: user.seasonResult.last.phasePoint,
            highestElo: user.seasonResult.highest,
            lowestElo: user.seasonResult.lowest,
            phases: user.seasonResult.phases,
        },
        seasonStats: {
            wins: s.wins.ranked,
            losses: s.loses.ranked,
            forfeits: s.forfeits.ranked,
            played: s.playedMatches.ranked,
            winRate: winRate(s.wins.ranked, s.playedMatches.ranked),
            completions: s.completions.ranked,
            completionRate: winRate(s.completions.ranked, s.playedMatches.ranked),
            bestTime: formatTime(s.bestTime.ranked),
            highestWinStreak: s.highestWinStreak.ranked,
            currentWinStreak: s.currentWinStreak.ranked,
            totalPlaytime: formatDuration(s.playtime.ranked),
        },
        allTimeStats: {
            wins: t.wins.ranked,
            losses: t.loses.ranked,
            played: t.playedMatches.ranked,
            winRate: winRate(t.wins.ranked, t.playedMatches.ranked),
            bestTime: formatTime(t.bestTime.ranked),
            highestWinStreak: t.highestWinStreak.ranked,
        },
        connections: {
            twitch: user.connections.twitch?.name ?? null,
            youtube: user.connections.youtube?.name ?? null,
            discord: user.connections.discord?.name ?? null,
        },
        timestamps: {
            firstSeen: formatDate(user.timestamp.firstOnline),
            lastOnline: formatDate(user.timestamp.lastOnline),
            nextDecay: formatDate(user.timestamp.nextDecay),
        },
    };
}
// ─── Tool handlers ─────────────────────────────────────────────────────────────
export async function handleGetPlayer(args) {
    const identifier = String(args.identifier);
    const season = args.season ? Number(args.season) : undefined;
    const user = await api.getUser(identifier, season);
    return serializeProfile(user);
}
export async function handleGetPlayerMatches(args) {
    const identifier = String(args.identifier);
    const count = args.count ? Number(args.count) : 20;
    const season = args.season ? Number(args.season) : undefined;
    const before = args.before ? Number(args.before) : undefined;
    const after = args.after ? Number(args.after) : undefined;
    const excludeDecay = args.excludeDecay ? Boolean(args.excludeDecay) : undefined;
    const user = await api.getUser(identifier);
    const matches = await api.getUserMatches(identifier, { count, season, before, after, excludeDecay });
    return {
        player: { nickname: user.nickname, uuid: user.uuid, eloRate: user.eloRate },
        matchCount: matches.length,
        matches: matches.map((m) => serializeMatch(m, user.uuid)),
    };
}
export async function handleGetPlayerSeasons(args) {
    const identifier = String(args.identifier);
    const [user, seasons] = await Promise.all([api.getUser(identifier), api.getUserSeasons(identifier)]);
    return {
        player: { nickname: user.nickname, eloRate: user.eloRate, eloRank: user.eloRank },
        currentSeason: user.seasonResult,
        seasonHistory: seasons,
    };
}
export async function handleGetVersus(args) {
    const id1 = String(args.identifier1);
    const id2 = String(args.identifier2);
    const season = args.season ? Number(args.season) : undefined;
    const versus = await api.getVersus(id1, id2, season);
    const p1 = versus.players[0];
    const p2 = versus.players[1];
    const total = versus.results.ranked.total ?? 0;
    const p1Wins = versus.results.ranked[p1.uuid] ?? 0;
    const p2Wins = versus.results.ranked[p2.uuid] ?? 0;
    return {
        totalMatches: total,
        player1: {
            nickname: p1.nickname,
            eloRate: p1.eloRate,
            eloRank: p1.eloRank,
            wins: p1Wins,
            winRate: winRate(p1Wins, total),
        },
        player2: {
            nickname: p2.nickname,
            eloRate: p2.eloRate,
            eloRank: p2.eloRank,
            wins: p2Wins,
            winRate: winRate(p2Wins, total),
        },
    };
}
export async function handleGetVersusMatches(args) {
    const id1 = String(args.identifier1);
    const id2 = String(args.identifier2);
    const count = args.count ? Number(args.count) : 20;
    const season = args.season ? Number(args.season) : undefined;
    const [user1, matches] = await Promise.all([
        api.getUser(id1),
        api.getVersusMatches(id1, id2, { count, season }),
    ]);
    return {
        matchCount: matches.length,
        matches: matches.map((m) => serializeMatch(m, user1.uuid)),
    };
}
export async function handleGetLeaderboard(args) {
    const season = args.season ? Number(args.season) : undefined;
    const count = args.count ? Math.min(Number(args.count), 100) : 20;
    const offset = args.offset ? Number(args.offset) : undefined;
    const entries = await api.getLeaderboard(season, count, offset);
    return {
        count: entries.length,
        leaderboard: entries.map((e) => ({
            rank: e.eloRank,
            nickname: e.nickname,
            eloRate: e.eloRate,
            eloTier: eloTier(e.eloRate),
            country: e.country,
            phasePoints: e.seasonResult.phasePoint,
        })),
    };
}
export async function handleGetMatch(args) {
    const matchId = Number(args.matchId);
    if (isNaN(matchId))
        throw new Error("matchId must be a number");
    const match = await api.getMatch(matchId);
    return serializeMatch(match);
}
export async function handleGetWeeklyRace(_args) {
    const entries = await api.getWeeklyRace();
    return {
        count: entries.length,
        entries: entries.map((e) => ({
            rank: e.rank,
            nickname: e.player.nickname,
            country: e.player.country,
            eloRate: e.player.eloRate,
            time: formatTime(e.time),
            timeMs: e.time,
        })),
    };
}
//# sourceMappingURL=primitives.js.map