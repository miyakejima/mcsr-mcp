import { api } from "../api.js";
import { formatTime, formatDate, eloTier, vodWithTimestamp, matchOutcome, getOpponent, getPlayerEloChange, winRate, } from "../formatters.js";
function computeFormStats(matches, playerUuid) {
    let wins = 0, losses = 0, forfeits = 0;
    let winTimeTotal = 0, winTimeCount = 0;
    let lossTimeTotal = 0, lossTimeCount = 0;
    let eloStart = null, eloEnd = null;
    let longestWin = 0, longestLoss = 0, curWin = 0, curLoss = 0;
    const bySeed = {};
    const byBastion = {};
    const byBracket = {};
    // Matches come newest-first from API
    const reversed = [...matches].reverse(); // process oldest-first for ELO tracking
    for (const match of reversed) {
        const outcome = matchOutcome(match, playerUuid);
        const opponent = getOpponent(match, playerUuid);
        const eloChange = getPlayerEloChange(match, playerUuid);
        // Track ELO trajectory
        const change = match.changes.find((c) => c.uuid === playerUuid);
        if (change) {
            const prevElo = change.eloRate - change.change;
            if (eloStart === null)
                eloStart = prevElo;
            eloEnd = change.eloRate;
        }
        if (outcome === "FORFEIT") {
            forfeits++;
            curWin = 0;
            curLoss = 0;
            continue;
        }
        if (outcome === "DECAYED")
            continue;
        const seedKey = match.seedType || "UNKNOWN";
        const bastionKey = match.bastionType || "UNKNOWN";
        if (!bySeed[seedKey])
            bySeed[seedKey] = { w: 0, l: 0 };
        if (!byBastion[bastionKey])
            byBastion[bastionKey] = { w: 0, l: 0 };
        // ELO bracket relative to opponent — use player's ELO at time of this specific match
        const playerChange = match.changes.find((c) => c.uuid === playerUuid);
        const playerEloAtMatch = playerChange ? playerChange.eloRate - playerChange.change : null;
        let bracketKey = "vs Unranked";
        if (opponent) {
            const diff = opponent.eloRate - (playerEloAtMatch ?? eloEnd ?? opponent.eloRate);
            if (diff > 200)
                bracketKey = "vs Much Higher (+200)";
            else if (diff > 100)
                bracketKey = "vs Higher (+100)";
            else if (diff > -100)
                bracketKey = "vs Similar (±100)";
            else if (diff > -200)
                bracketKey = "vs Lower (-100)";
            else
                bracketKey = "vs Much Lower (-200)";
        }
        if (!byBracket[bracketKey])
            byBracket[bracketKey] = { w: 0, l: 0 };
        if (outcome === "WIN") {
            wins++;
            bySeed[seedKey].w++;
            byBastion[bastionKey].w++;
            byBracket[bracketKey].w++;
            if (match.result.time > 0) {
                winTimeTotal += match.result.time;
                winTimeCount++;
            }
            curWin++;
            curLoss = 0;
            if (curWin > longestWin)
                longestWin = curWin;
        }
        else {
            losses++;
            bySeed[seedKey].l++;
            byBastion[bastionKey].l++;
            byBracket[bracketKey].l++;
            // For losses we don't have the player's time, only the winner's
            curLoss++;
            curWin = 0;
            if (curLoss > longestLoss)
                longestLoss = curLoss;
        }
    }
    const avgWinMs = winTimeCount > 0 ? Math.round(winTimeTotal / winTimeCount) : 0;
    const avgLossMs = 0; // not available from API (only winner time is recorded)
    const toWinRateObj = (r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [
        k,
        { wins: v.w, losses: v.l, winRate: winRate(v.w, v.w + v.l) },
    ]));
    return {
        total: wins + losses + forfeits,
        wins,
        losses,
        forfeits,
        winRate: winRate(wins, wins + losses),
        avgWinTimeMs: avgWinMs,
        avgWinTime: formatTime(avgWinMs),
        avgLossTimeMs: avgLossMs,
        avgLossTime: "N/A (not tracked by API)",
        eloDelta: eloStart !== null && eloEnd !== null ? eloEnd - eloStart : 0,
        longestWinStreak: longestWin,
        longestLossStreak: longestLoss,
        bySeedType: toWinRateObj(bySeed),
        byBastionType: toWinRateObj(byBastion),
        byOpponentEloBracket: toWinRateObj(byBracket),
    };
}
// ─── Tool: analyze_player_form ────────────────────────────────────────────────
export async function handleAnalyzePlayerForm(args) {
    const identifier = String(args.identifier);
    const count = args.count ? Math.min(Number(args.count), 50) : 30;
    const season = args.season ? Number(args.season) : undefined;
    const [user, matches] = await Promise.all([
        api.getUser(identifier, season),
        api.getUserMatches(identifier, { count, season, excludeDecay: false }),
    ]);
    const form = computeFormStats(matches, user.uuid);
    const recentMatches = matches.slice(0, 5).map((m) => ({
        date: formatDate(m.date),
        outcome: matchOutcome(m, user.uuid),
        opponent: getOpponent(m, user.uuid)?.nickname ?? "unknown",
        opponentElo: getOpponent(m, user.uuid)?.eloRate ?? null,
        winnerTime: formatTime(m.result.time),
        eloChange: getPlayerEloChange(m, user.uuid),
        seedType: m.seedType,
    }));
    return {
        player: {
            nickname: user.nickname,
            currentElo: user.eloRate,
            currentRank: user.eloRank,
            eloTier: eloTier(user.eloRate),
        },
        window: `Last ${count} matches${season ? ` (season ${season})` : ""}`,
        form,
        last5Matches: recentMatches,
        note: "avgLossTime is unavailable: the API only records the winner's finish time per match.",
    };
}
// ─── Tool: get_rank_context ───────────────────────────────────────────────────
export async function handleGetRankContext(args) {
    const identifier = String(args.identifier);
    const contextSize = args.contextSize ? Math.min(Number(args.contextSize), 10) : 5;
    const user = await api.getUser(identifier);
    const rank = user.eloRank;
    // Fetch enough leaderboard to surround the player
    const offset = Math.max(0, rank - contextSize - 1);
    const fetchCount = contextSize * 2 + 1 + 5; // buffer
    const leaderboard = await api.getLeaderboard(undefined, fetchCount, offset);
    const playerIndex = leaderboard.findIndex((e) => e.uuid === user.uuid);
    const above = playerIndex > 0 ? leaderboard.slice(Math.max(0, playerIndex - contextSize), playerIndex) : [];
    const below = leaderboard.slice(playerIndex + 1, playerIndex + 1 + contextSize);
    // ELO milestone gaps
    const milestones = [
        { label: "Top 10", elo: leaderboard.find((e) => e.eloRank === 10)?.eloRate },
        { label: "Top 50", elo: leaderboard.find((e) => e.eloRank === 50)?.eloRate },
        { label: "Top 100", elo: leaderboard.find((e) => e.eloRank === 100)?.eloRate },
    ]
        .filter((m) => m.elo !== undefined && m.elo > user.eloRate)
        .map((m) => ({ milestone: m.label, eloNeeded: m.elo - user.eloRate, targetElo: m.elo }));
    return {
        player: {
            nickname: user.nickname,
            eloRate: user.eloRate,
            eloRank: user.eloRank,
            eloTier: eloTier(user.eloRate),
        },
        above: above.map((e) => ({
            rank: e.eloRank,
            nickname: e.nickname,
            eloRate: e.eloRate,
            gap: e.eloRate - user.eloRate,
            country: e.country,
        })),
        below: below.map((e) => ({
            rank: e.eloRank,
            nickname: e.nickname,
            eloRate: e.eloRate,
            gap: user.eloRate - e.eloRate,
            country: e.country,
        })),
        milestonesAhead: milestones,
    };
}
// ─── Tool: scout_opponent ─────────────────────────────────────────────────────
export async function handleScoutOpponent(args) {
    const targetId = String(args.targetIdentifier);
    const myId = args.myIdentifier ? String(args.myIdentifier) : null;
    // Fetch target profile + recent matches
    const [target, targetMatches] = await Promise.all([
        api.getUser(targetId),
        api.getUserMatches(targetId, { count: 30 }),
    ]);
    const targetForm = computeFormStats(targetMatches, target.uuid);
    // H2H if caller provided their own identifier
    let h2h = null;
    if (myId) {
        try {
            const versus = await api.getVersus(myId, targetId);
            const total = versus.results.ranked.total ?? 0;
            const myPlayer = versus.players.find((p) => p.nickname.toLowerCase() === myId.toLowerCase()) ?? versus.players[0];
            const theirPlayer = versus.players.find((p) => p !== myPlayer) ?? versus.players[1];
            const myWins = versus.results.ranked[myPlayer.uuid] ?? 0;
            const theirWins = versus.results.ranked[theirPlayer?.uuid ?? ""] ?? 0;
            h2h = {
                totalMatches: total,
                myWins,
                theirWins,
                myWinRate: winRate(myWins, total),
            };
        }
        catch {
            // Versus may return error if no matches played
            h2h = { note: "No head-to-head matches found." };
        }
    }
    const recentVods = targetMatches
        .flatMap((m) => m.vod
        .filter((v) => v.uuid === target.uuid)
        .map((v) => vodWithTimestamp(v.url, v.startsAt, m.date)))
        .slice(0, 5);
    return {
        target: {
            nickname: target.nickname,
            eloRate: target.eloRate,
            eloRank: target.eloRank,
            eloTier: eloTier(target.eloRate),
            country: target.country,
            seasonBestTime: formatTime(target.statistics.season.bestTime.ranked),
            seasonWinRate: winRate(target.statistics.season.wins.ranked, target.statistics.season.playedMatches.ranked),
            currentWinStreak: target.statistics.season.currentWinStreak.ranked,
            twitch: target.connections.twitch?.name ?? null,
        },
        recentForm: {
            window: "Last 20 matches",
            ...targetForm,
        },
        headToHead: h2h,
        recentVods,
    };
}
// ─── Tool: compare_players ────────────────────────────────────────────────────
export async function handleComparePlayers(args) {
    const id1 = String(args.identifier1);
    const id2 = String(args.identifier2);
    const season = args.season ? Number(args.season) : undefined;
    // Sequential to avoid rate limit burst: profile → versus → matches
    const [p1, p2] = await Promise.all([api.getUser(id1, season), api.getUser(id2, season)]);
    let versus = null;
    try {
        versus = await api.getVersus(id1, id2, season);
    }
    catch { /* no H2H */ }
    const [p1Matches, p2Matches] = await Promise.all([
        api.getUserMatches(id1, { count: 20, season }),
        api.getUserMatches(id2, { count: 20, season }),
    ]);
    const p1Form = computeFormStats(p1Matches, p1.uuid);
    const p2Form = computeFormStats(p2Matches, p2.uuid);
    const h2h = versus
        ? (() => {
            const total = versus.results.ranked.total ?? 0;
            const p1Wins = versus.results.ranked[p1.uuid] ?? 0;
            const p2Wins = versus.results.ranked[p2.uuid] ?? 0;
            return {
                totalMatches: total,
                [p1.nickname]: { wins: p1Wins, winRate: winRate(p1Wins, total) },
                [p2.nickname]: { wins: p2Wins, winRate: winRate(p2Wins, total) },
            };
        })()
        : null;
    const formatPlayer = (user, form) => ({
        nickname: user.nickname,
        eloRate: user.eloRate,
        eloRank: user.eloRank,
        eloTier: eloTier(user.eloRate),
        country: user.country,
        seasonBestTime: formatTime(user.statistics.season.bestTime.ranked),
        seasonWins: user.statistics.season.wins.ranked,
        seasonPlayed: user.statistics.season.playedMatches.ranked,
        seasonWinRate: winRate(user.statistics.season.wins.ranked, user.statistics.season.playedMatches.ranked),
        recentForm: {
            window: "Last 20 matches",
            winRate: form.winRate,
            eloDelta: form.eloDelta,
            avgWinTime: form.avgWinTime,
            longestWinStreak: form.longestWinStreak,
        },
    });
    return {
        player1: formatPlayer(p1, p1Form),
        player2: formatPlayer(p2, p2Form),
        headToHead: h2h,
        seedBreakdown: {
            [p1.nickname]: p1Form.bySeedType,
            [p2.nickname]: p2Form.bySeedType,
        },
    };
}
// ─── Tool: find_rivals ────────────────────────────────────────────────────────
export async function handleFindRivals(args) {
    const identifier = String(args.identifier);
    const matchWindow = args.matchWindow ? Math.min(Number(args.matchWindow), 100) : 100;
    const season = args.season ? Number(args.season) : undefined;
    const [user, matches] = await Promise.all([
        api.getUser(identifier, season),
        api.getUserMatches(identifier, { count: matchWindow, season }),
    ]);
    // Tally record against each unique opponent
    const opponentMap = {};
    for (const match of matches) {
        const outcome = matchOutcome(match, user.uuid);
        const opponent = getOpponent(match, user.uuid);
        if (!opponent || outcome === "DECAYED")
            continue;
        const key = opponent.uuid;
        if (!opponentMap[key]) {
            opponentMap[key] = {
                nickname: opponent.nickname,
                wins: 0,
                losses: 0,
                eloRate: opponent.eloRate,
                eloDiff: opponent.eloRate - user.eloRate,
            };
        }
        if (outcome === "WIN")
            opponentMap[key].wins++;
        else if (outcome === "LOSS")
            opponentMap[key].losses++;
    }
    // Rivals = opponents where player has losing record
    // Sort by: (losses - wins) × closeness to player ELO
    // i.e., players you lose to most who are near your ELO are the most relevant rivals
    const rivals = Object.values(opponentMap)
        .filter((o) => o.losses > o.wins)
        .map((o) => ({
        ...o,
        totalGames: o.wins + o.losses,
        winRate: winRate(o.wins, o.wins + o.losses),
        netLosses: o.losses - o.wins,
        // Rivals score: net losses weighted by ELO proximity
        score: (o.losses - o.wins) * (1 / (Math.abs(o.eloDiff) + 1)),
    }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 10)
        .map(({ score, ...rest }) => rest); // remove internal score field
    return {
        player: {
            nickname: user.nickname,
            eloRate: user.eloRate,
            eloRank: user.eloRank,
        },
        window: `Last ${matchWindow} matches${season ? ` (season ${season})` : ""}`,
        rivalsFound: rivals.length,
        rivals,
        note: "Rivals are opponents you have a losing record against, sorted by net losses weighted by ELO proximity.",
    };
}
// ─── Tool: get_personal_bests ─────────────────────────────────────────────────
export async function handleGetPersonalBests(args) {
    const identifier = String(args.identifier);
    const topN = args.count ? Math.min(Number(args.count), 20) : 10;
    const season = args.season ? Number(args.season) : undefined;
    const seedFilter = args.seedType ? String(args.seedType).toUpperCase() : null;
    const [user, matches] = await Promise.all([
        api.getUser(identifier, season),
        api.getUserMatches(identifier, { count: 100, season }),
    ]);
    const pbs = matches
        .filter((m) => m.result.uuid === user.uuid && m.result.time > 0)
        .filter((m) => !seedFilter || m.seedType === seedFilter)
        .sort((a, b) => a.result.time - b.result.time)
        .slice(0, topN)
        .map((m, i) => {
        const vod = m.vod.find((v) => v.uuid === user.uuid);
        return {
            rank: i + 1,
            time: formatTime(m.result.time),
            timeMs: m.result.time,
            date: formatDate(m.date),
            seedType: m.seedType,
            bastionType: m.bastionType,
            seedVariations: m.seed.variations,
            opponent: getOpponent(m, user.uuid)?.nickname ?? "unknown",
            opponentElo: getOpponent(m, user.uuid)?.eloRate ?? null,
            matchId: m.id,
            isSeasonBest: m.rank.season === 1,
            isAllTimeBest: m.rank.allTime === 1,
            vod: vod ? vodWithTimestamp(vod.url, vod.startsAt, m.date) : null,
        };
    });
    return {
        player: { nickname: user.nickname, eloRate: user.eloRate },
        filter: seedFilter ? `Seed type: ${seedFilter}` : "All seeds",
        window: `Searched last ${matches.length} matches${season ? ` (season ${season})` : ""}`,
        note: "Only wins are included — the API only records the winner's finish time per match.",
        personalBests: pbs,
    };
}
// ─── Tool: get_elo_history ────────────────────────────────────────────────────
export async function handleGetEloHistory(args) {
    const identifier = String(args.identifier);
    const count = args.count ? Math.min(Number(args.count), 100) : 50;
    const season = args.season ? Number(args.season) : undefined;
    const [user, matches] = await Promise.all([
        api.getUser(identifier, season),
        api.getUserMatches(identifier, { count, season }),
    ]);
    // Reconstruct chronological ELO timeline (API gives newest-first)
    const timeline = [...matches]
        .reverse()
        .map((m) => {
        const change = m.changes.find((c) => c.uuid === user.uuid);
        if (!change)
            return null;
        const outcome = matchOutcome(m, user.uuid);
        if (outcome === "DECAYED")
            return null;
        return {
            date: formatDate(m.date),
            eloAfter: change.eloRate,
            eloBefore: change.eloRate - change.change,
            change: change.change > 0 ? `+${change.change}` : String(change.change),
            outcome,
            opponent: getOpponent(m, user.uuid)?.nickname ?? "unknown",
            opponentElo: getOpponent(m, user.uuid)?.eloRate ?? null,
            seedType: m.seedType,
        };
    })
        .filter((x) => x !== null);
    if (timeline.length === 0) {
        return { player: { nickname: user.nickname }, timeline: [], summary: null };
    }
    const elos = timeline.map((t) => t.eloAfter);
    const peakElo = Math.max(...elos);
    const troughElo = Math.min(...elos);
    const startElo = timeline[0].eloBefore;
    const currentElo = timeline[timeline.length - 1].eloAfter;
    const delta = currentElo - startElo;
    let longestWin = 0, longestLoss = 0, curWin = 0, curLoss = 0;
    for (const t of timeline) {
        if (t.outcome === "WIN") {
            curWin++;
            curLoss = 0;
            if (curWin > longestWin)
                longestWin = curWin;
        }
        else if (t.outcome === "LOSS") {
            curLoss++;
            curWin = 0;
            if (curLoss > longestLoss)
                longestLoss = curLoss;
        }
        else {
            curWin = 0;
            curLoss = 0;
        }
    }
    return {
        player: { nickname: user.nickname, currentElo: user.eloRate },
        window: `Last ${timeline.length} matches${season ? ` (season ${season})` : ""}`,
        summary: {
            startElo,
            currentElo,
            delta: delta >= 0 ? `+${delta}` : String(delta),
            peakElo,
            troughElo,
            longestWinStreak: longestWin,
            longestLossStreak: longestLoss,
        },
        timeline,
    };
}
// ─── Tool: get_decay_status ───────────────────────────────────────────────────
export async function handleGetDecayStatus(args) {
    const identifier = String(args.identifier);
    const user = await api.getUser(identifier);
    const now = Math.floor(Date.now() / 1000);
    const decayAt = user.timestamp.nextDecay;
    const lastRanked = user.timestamp.lastRanked;
    const secondsLeft = decayAt - now;
    const daysLeft = Math.floor(secondsLeft / 86400);
    const hoursLeft = Math.floor((secondsLeft % 86400) / 3600);
    const daysSinceLastMatch = Math.floor((now - lastRanked) / 86400);
    let urgency;
    if (secondsLeft < 0)
        urgency = "⛔ DECAYED — already lost rank";
    else if (daysLeft < 1)
        urgency = "🚨 CRITICAL — decays within hours";
    else if (daysLeft < 3)
        urgency = "⚠️ WARNING — decays within 3 days";
    else if (daysLeft < 7)
        urgency = "👀 WATCH — decays this week";
    else
        urgency = "✅ SAFE";
    return {
        player: {
            nickname: user.nickname,
            eloRate: user.eloRate,
            eloRank: user.eloRank,
            eloTier: eloTier(user.eloRate),
        },
        decay: {
            urgency,
            decaysAt: formatDate(decayAt),
            daysRemaining: Math.max(0, daysLeft),
            hoursRemaining: Math.max(0, hoursLeft),
            daysSinceLastRankedMatch: daysSinceLastMatch,
            lastRankedMatch: formatDate(lastRanked),
        },
        note: "Play any ranked match before the decay date to reset the timer.",
    };
}
function buildSession(matches, playerUuid, num) {
    let wins = 0, losses = 0, forfeits = 0;
    let eloStart = null;
    let eloEnd = null;
    let bestTimeMs = null;
    for (const m of matches) {
        const outcome = matchOutcome(m, playerUuid);
        const change = m.changes.find((c) => c.uuid === playerUuid);
        if (change) {
            if (eloStart === null)
                eloStart = change.eloRate - change.change;
            eloEnd = change.eloRate;
        }
        if (outcome === "WIN") {
            wins++;
            if (m.result.time > 0 && (bestTimeMs === null || m.result.time < bestTimeMs)) {
                bestTimeMs = m.result.time;
            }
        }
        else if (outcome === "LOSS") {
            losses++;
        }
        else if (outcome === "FORFEIT") {
            forfeits++;
        }
    }
    const startTs = matches[0].date;
    const endTs = matches[matches.length - 1].date;
    const durationMinutes = Math.round(Math.abs(endTs - startTs) / 60);
    const total = wins + losses;
    const eloDelta = eloStart !== null && eloEnd !== null ? eloEnd - eloStart : null;
    return {
        sessionNumber: num,
        start: formatDate(startTs),
        end: formatDate(endTs),
        durationMinutes,
        matchCount: matches.length,
        wins,
        losses,
        forfeits,
        winRate: winRate(wins, total),
        eloStart,
        eloEnd,
        eloDelta: eloDelta !== null ? (eloDelta >= 0 ? `+${eloDelta}` : String(eloDelta)) : null,
        bestTime: bestTimeMs !== null ? formatTime(bestTimeMs) : null,
        bestTimeMs,
    };
}
export async function handleAnalyzeSessionForm(args) {
    const identifier = String(args.identifier);
    const matchCount = args.matchCount ? Math.min(Number(args.matchCount), 100) : 60;
    const sessionGapMinutes = args.sessionGapMinutes ? Number(args.sessionGapMinutes) : 90;
    const season = args.season ? Number(args.season) : undefined;
    const [user, matches] = await Promise.all([
        api.getUser(identifier, season),
        api.getUserMatches(identifier, { count: matchCount, season }),
    ]);
    // Sort chronologically (API gives newest-first)
    const sorted = [...matches].reverse();
    const GAP_SECONDS = sessionGapMinutes * 60;
    const sessions = [];
    let currentSession = [];
    let sessionNum = 1;
    for (let i = 0; i < sorted.length; i++) {
        const match = sorted[i];
        const prev = sorted[i - 1];
        if (currentSession.length > 0 && prev && match.date - prev.date > GAP_SECONDS) {
            sessions.push(buildSession(currentSession, user.uuid, sessionNum++));
            currentSession = [match];
        }
        else {
            currentSession.push(match);
        }
    }
    if (currentSession.length > 0) {
        sessions.push(buildSession(currentSession, user.uuid, sessionNum));
    }
    // Reverse so most recent is first
    const recent = sessions.reverse().slice(0, 10);
    const overallWins = recent.reduce((s, r) => s + r.wins, 0);
    const overallLosses = recent.reduce((s, r) => s + r.losses, 0);
    return {
        player: { nickname: user.nickname, eloRate: user.eloRate },
        config: {
            sessionGapMinutes,
            matchesAnalyzed: matches.length,
        },
        sessionsFound: sessions.length,
        overallAcrossSessions: {
            wins: overallWins,
            losses: overallLosses,
            winRate: winRate(overallWins, overallWins + overallLosses),
        },
        sessions: recent,
    };
}
// ─── Tool: get_capabilities ───────────────────────────────────────────────────
export async function handleGetCapabilities(_args) {
    return {
        name: "MCSR Ranked MCP",
        description: "Real-time access to the MCSR Ranked competitive Minecraft speedrunning API. All data is live.",
        howToAsk: "You can ask naturally — no need to use tool names. Just describe what you want.",
        capabilities: [
            {
                category: "Player Lookup",
                description: "Get anyone's current stats: ELO, rank, tier, win rate, best time, Twitch/YouTube, season history, and when their rank decays.",
                examples: [
                    "How is Feinberg doing this season?",
                    "What's v_strid's current ELO and rank?",
                    "Show me [player]'s all-time stats",
                ],
            },
            {
                category: "Pre-Match Scouting",
                description: "Full opponent report before a match — recent form, seed/bastion win rates, their weaknesses, VOD links with Twitch timestamps so you can jump straight to the run, and your head-to-head record.",
                examples: [
                    "Scout v_strid for me",
                    "I'm about to play Feinberg, what should I know?",
                    "Give me a scouting report on [player] — my username is [me]",
                ],
            },
            {
                category: "Form Analysis",
                description: "Deep breakdown of a player's last N matches: win rate by seed type (Desert Temple, Shipwreck, Buried Treasure, etc.), by bastion type (Stables, Bridge, Treasure, Housing), by opponent ELO bracket, ELO trajectory, and streak data.",
                examples: [
                    "What are v_strid's seed weaknesses over their last 30 matches?",
                    "Analyze my form — I'm [username]",
                    "Where is [player] weakest right now?",
                ],
            },
            {
                category: "Personal Bests",
                description: "Find a player's fastest ranked completions, sorted by time. Filter by seed type. Shows match date, opponent, seed details, and VOD link for each PB.",
                examples: [
                    "What are v_strid's top 10 fastest runs this season?",
                    "Show me Feinberg's best Buried Treasure times",
                    "What's [player]'s fastest run ever?",
                ],
            },
            {
                category: "ELO History",
                description: "Reconstruct how a player's ELO moved across their last N matches — every gain and loss in sequence. Shows peak, trough, total delta, and longest streaks. Good for spotting tilt spirals or momentum runs.",
                examples: [
                    "Show me how v_strid's ELO has moved this season",
                    "Has [player] been tilting lately?",
                    "What's Feinberg's ELO trajectory over the last 50 matches?",
                ],
            },
            {
                category: "Session Analysis",
                description: "Groups a player's recent matches into sessions (matches played within 90 minutes of each other) and shows per-session stats: wins, losses, ELO gained or lost, and best time that session.",
                examples: [
                    "How have v_strid's last few sessions looked?",
                    "Break down [player]'s recent grind by session",
                ],
            },
            {
                category: "Decay Tracker",
                description: "Check when a player's rank will decay if they stop playing, with an urgency level (Safe / Watch / Warning / Critical).",
                examples: [
                    "When does v_strid's rank decay?",
                    "Is [player] at risk of losing their rank?",
                    "Check my decay timer — I'm [username]",
                ],
            },
            {
                category: "Head-to-Head",
                description: "Win/loss record between any two players, with full match-by-match history available.",
                examples: [
                    "What's the H2H between Feinberg and v_strid?",
                    "Show me every match [player1] and [player2] have played",
                ],
            },
            {
                category: "Rivals",
                description: "Find who beats a player most consistently — opponents with a losing record against them, sorted by ELO proximity and net losses.",
                examples: [
                    "Who are v_strid's rivals?",
                    "Who does Feinberg consistently lose to?",
                ],
            },
            {
                category: "Leaderboard & Rank Context",
                description: "Global standings, plus a player's exact leaderboard neighborhood — who's directly above and below, ELO gaps, and how far they are from milestone ranks (Top 10, Top 50, Top 100).",
                examples: [
                    "Show me the top 20 players right now",
                    "Where is v_strid on the leaderboard and how far from rank 1?",
                    "How far is [player] from top 10?",
                ],
            },
            {
                category: "Player Comparison",
                description: "Side-by-side comparison of two players: ELO, stats, recent form, H2H record, and seed-type win rates for both.",
                examples: [
                    "Compare Feinberg and v_strid",
                    "Who's better right now — [player1] or [player2]?",
                ],
            },
            {
                category: "Weekly Race",
                description: "Current weekly race leaderboard — top finish times for the week's fixed seed.",
                examples: [
                    "Who's winning the weekly race?",
                    "Show me the weekly race standings",
                ],
            },
            {
                category: "Match Lookup",
                description: "Full details for a specific match by ID: both players, seed details, ELO changes, finish time, and VOD with timestamp.",
                examples: [
                    "Look up match #12345678",
                    "Show me the details of that match",
                ],
            },
        ],
        tip: "For any analysis tool, you can specify a season number (e.g. 'season 10') to look at historical data.",
    };
}
//# sourceMappingURL=analysis.js.map