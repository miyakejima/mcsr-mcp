#!/usr/bin/env node
import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { CallToolRequestSchema, ListToolsRequestSchema, } from "@modelcontextprotocol/sdk/types.js";
import { handleGetPlayer, handleGetPlayerMatches, handleGetPlayerSeasons, handleGetVersus, handleGetVersusMatches, handleGetLeaderboard, handleGetMatch, handleGetWeeklyRace, } from "./tools/primitives.js";
import { handleAnalyzePlayerForm, handleGetRankContext, handleScoutOpponent, handleComparePlayers, handleFindRivals, handleGetPersonalBests, handleGetEloHistory, handleGetDecayStatus, handleAnalyzeSessionForm, handleGetCapabilities, } from "./tools/analysis.js";
// ─── Tool definitions ──────────────────────────────────────────────────────────
const TOOLS = [
    // ── Primitive tools ──────────────────────────────────────────────────────────
    {
        name: "get_player",
        description: "Get a player's full MCSR Ranked profile: ELO, rank, tier, season stats (wins/losses/win rate/best time), all-time stats, Twitch/YouTube links, and season phase results.",
        inputSchema: {
            type: "object",
            properties: {
                identifier: { type: "string", description: "Player username or UUID" },
                season: { type: "number", description: "Season number (omit for current season)" },
            },
            required: ["identifier"],
        },
    },
    {
        name: "get_player_matches",
        description: "Get a player's match history with full detail per match: opponent, finish times, ELO changes, seed type, bastion type, seed variations, VOD links with timestamps, win/loss outcome.",
        inputSchema: {
            type: "object",
            properties: {
                identifier: { type: "string", description: "Player username or UUID" },
                count: { type: "number", description: "Number of matches to fetch (1–50, default 20)" },
                season: { type: "number", description: "Filter by season number" },
                before: { type: "number", description: "Unix timestamp — fetch matches before this time" },
                after: { type: "number", description: "Unix timestamp — fetch matches after this time" },
                excludeDecay: { type: "boolean", description: "Exclude decayed matches (default false)" },
            },
            required: ["identifier"],
        },
    },
    {
        name: "get_player_seasons",
        description: "Get all historical season results for a player: final ELO, rank, and phase points for every season they participated in.",
        inputSchema: {
            type: "object",
            properties: {
                identifier: { type: "string", description: "Player username or UUID" },
            },
            required: ["identifier"],
        },
    },
    {
        name: "get_versus",
        description: "Get the head-to-head win/loss record between two players, including win rates for both sides.",
        inputSchema: {
            type: "object",
            properties: {
                identifier1: { type: "string", description: "First player username or UUID" },
                identifier2: { type: "string", description: "Second player username or UUID" },
                season: { type: "number", description: "Filter by season number" },
            },
            required: ["identifier1", "identifier2"],
        },
    },
    {
        name: "get_versus_matches",
        description: "Get the full match-by-match history between two players, with all match details (seed, times, ELO changes, VODs).",
        inputSchema: {
            type: "object",
            properties: {
                identifier1: { type: "string", description: "First player username or UUID" },
                identifier2: { type: "string", description: "Second player username or UUID" },
                count: { type: "number", description: "Number of matches (1–50, default 20)" },
                season: { type: "number", description: "Filter by season number" },
            },
            required: ["identifier1", "identifier2"],
        },
    },
    {
        name: "get_leaderboard",
        description: "Get the MCSR Ranked global leaderboard. Returns player rank, ELO, tier, country, and phase points. Use offset to paginate.",
        inputSchema: {
            type: "object",
            properties: {
                season: { type: "number", description: "Season number (omit for current)" },
                count: { type: "number", description: "Number of entries (1–100, default 20)" },
                offset: { type: "number", description: "Start from this rank offset (for pagination)" },
            },
            required: [],
        },
    },
    {
        name: "get_match",
        description: "Get full details for a specific match by ID: both players, winner, finish time, seed with all variations, ELO changes, VOD links with jump timestamps, and personal best rank.",
        inputSchema: {
            type: "object",
            properties: {
                matchId: { type: "number", description: "The numeric match ID" },
            },
            required: ["matchId"],
        },
    },
    {
        name: "get_weekly_race",
        description: "Get the current weekly race leaderboard: top times for the week's seed, with player, country, and formatted finish time.",
        inputSchema: {
            type: "object",
            properties: {},
            required: [],
        },
    },
    // ── Analysis tools ───────────────────────────────────────────────────────────
    {
        name: "analyze_player_form",
        description: "Analyze a player's recent form over their last N matches. Returns: win rate, ELO trajectory (delta), average win time, win/loss streaks, win rate broken down by seed type (Desert Temple, Shipwreck, etc.), by bastion type (Stables, Treasure, etc.), and by opponent ELO bracket (vs higher/lower rated). Designed for AI coaching-style analysis.",
        inputSchema: {
            type: "object",
            properties: {
                identifier: { type: "string", description: "Player username or UUID" },
                count: { type: "number", description: "Matches to analyze (default 30, max 50)" },
                season: { type: "number", description: "Filter by season number" },
            },
            required: ["identifier"],
        },
    },
    {
        name: "get_rank_context",
        description: "Get a player's position on the leaderboard with surrounding context: who is directly above and below them, ELO gaps to neighbors, and how far they are from milestone ranks (Top 10, Top 50, Top 100).",
        inputSchema: {
            type: "object",
            properties: {
                identifier: { type: "string", description: "Player username or UUID" },
                contextSize: { type: "number", description: "Players to show above and below (default 5, max 10)" },
            },
            required: ["identifier"],
        },
    },
    {
        name: "scout_opponent",
        description: "Generate a scouting report on a target player before a match. Returns their ELO/rank/tier, best time, recent form (win rate, ELO trend, preferred seed types), head-to-head record (if you provide your own identifier), and links to their recent VODs with timestamps.",
        inputSchema: {
            type: "object",
            properties: {
                targetIdentifier: { type: "string", description: "The opponent's username or UUID to scout" },
                myIdentifier: { type: "string", description: "Your own username or UUID (to include H2H record)" },
            },
            required: ["targetIdentifier"],
        },
    },
    {
        name: "compare_players",
        description: "Compare two players side by side: ELO, rank, tier, season stats, recent form (win rate, ELO delta, avg win time), head-to-head record, and per-seed-type win rate breakdown for both players.",
        inputSchema: {
            type: "object",
            properties: {
                identifier1: { type: "string", description: "First player username or UUID" },
                identifier2: { type: "string", description: "Second player username or UUID" },
                season: { type: "number", description: "Filter by season number" },
            },
            required: ["identifier1", "identifier2"],
        },
    },
    {
        name: "find_rivals",
        description: "Find a player's rivals — opponents they have a losing record against — sorted by net losses weighted by ELO proximity. Helps identify specific matchup weaknesses. Returns up to 10 rivals with win/loss record and ELO context.",
        inputSchema: {
            type: "object",
            properties: {
                identifier: { type: "string", description: "Player username or UUID" },
                matchWindow: { type: "number", description: "Matches to analyze (default 100, max 100)" },
                season: { type: "number", description: "Filter by season number" },
            },
            required: ["identifier"],
        },
    },
    {
        name: "get_personal_bests",
        description: "Find a player's fastest ranked completions (personal bests), sorted by time. Only wins are included since the API only records the winner's finish time. Optionally filter by seed type. Returns time, date, opponent, seed details, and VOD link with timestamp.",
        inputSchema: {
            type: "object",
            properties: {
                identifier: { type: "string", description: "Player username or UUID" },
                count: { type: "number", description: "Number of PBs to return (default 10, max 20)" },
                seedType: { type: "string", description: "Filter by seed type: RUINED_PORTAL, SHIPWRECK, DESERT_TEMPLE, VILLAGE, BURIED_TREASURE" },
                season: { type: "number", description: "Filter by season number" },
            },
            required: ["identifier"],
        },
    },
    {
        name: "get_elo_history",
        description: "Reconstruct a player's ELO trajectory across their last N matches — every gain and loss in chronological sequence. Returns a summary (peak, trough, delta, streaks) and a full timeline of ELO changes. Useful for spotting tilt spirals, hot streaks, or sustained momentum.",
        inputSchema: {
            type: "object",
            properties: {
                identifier: { type: "string", description: "Player username or UUID" },
                count: { type: "number", description: "Number of matches to include (default 50, max 100)" },
                season: { type: "number", description: "Filter by season number" },
            },
            required: ["identifier"],
        },
    },
    {
        name: "get_decay_status",
        description: "Check when a player's rank will decay if they stop playing ranked matches. Returns the exact decay date, days and hours remaining, urgency level (SAFE / WATCH / WARNING / CRITICAL / DECAYED), and when they last played.",
        inputSchema: {
            type: "object",
            properties: {
                identifier: { type: "string", description: "Player username or UUID" },
            },
            required: ["identifier"],
        },
    },
    {
        name: "analyze_session_form",
        description: "Group a player's recent matches into sessions (consecutive matches within a configurable time gap, default 90 minutes) and analyze each session's performance: wins, losses, ELO gained/lost, and best run time. Shows up to the 10 most recent sessions.",
        inputSchema: {
            type: "object",
            properties: {
                identifier: { type: "string", description: "Player username or UUID" },
                matchCount: { type: "number", description: "Total matches to scan (default 60, max 100)" },
                sessionGapMinutes: { type: "number", description: "Minutes of inactivity that mark a new session (default 90)" },
                season: { type: "number", description: "Filter by season number" },
            },
            required: ["identifier"],
        },
    },
    {
        name: "get_capabilities",
        description: "Returns a complete guide to what the MCSR Ranked MCP can do — all available tools, what each one does, and example natural-language queries you can use. Call this when asked what this MCP can do, what tools are available, or how to use it.",
        inputSchema: {
            type: "object",
            properties: {},
            required: [],
        },
    },
];
// ─── Dispatch table ────────────────────────────────────────────────────────────
const handlers = {
    get_player: handleGetPlayer,
    get_player_matches: handleGetPlayerMatches,
    get_player_seasons: handleGetPlayerSeasons,
    get_versus: handleGetVersus,
    get_versus_matches: handleGetVersusMatches,
    get_leaderboard: handleGetLeaderboard,
    get_match: handleGetMatch,
    get_weekly_race: handleGetWeeklyRace,
    analyze_player_form: handleAnalyzePlayerForm,
    get_rank_context: handleGetRankContext,
    scout_opponent: handleScoutOpponent,
    compare_players: handleComparePlayers,
    find_rivals: handleFindRivals,
    get_personal_bests: handleGetPersonalBests,
    get_elo_history: handleGetEloHistory,
    get_decay_status: handleGetDecayStatus,
    analyze_session_form: handleAnalyzeSessionForm,
    get_capabilities: handleGetCapabilities,
};
// ─── Server setup ──────────────────────────────────────────────────────────────
const server = new Server({ name: "mcsr-mcp", version: "1.0.0" }, { capabilities: { tools: {} } });
server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools: TOOLS }));
server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args = {} } = request.params;
    const handler = handlers[name];
    if (!handler) {
        return {
            content: [{ type: "text", text: `Unknown tool: ${name}` }],
            isError: true,
        };
    }
    try {
        const result = await handler(args);
        return {
            content: [{ type: "text", text: JSON.stringify(result, null, 2) }],
        };
    }
    catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        return {
            content: [{ type: "text", text: `Error: ${message}` }],
            isError: true,
        };
    }
});
// ─── Start ────────────────────────────────────────────────────────────────────
async function main() {
    const transport = new StdioServerTransport();
    await server.connect(transport);
    // Server runs until process exits — MCP uses stdio
}
main().catch((err) => {
    process.stderr.write(`Fatal: ${err}\n`);
    process.exit(1);
});
//# sourceMappingURL=index.js.map