/**
 * Pure scoring engine for Anzeigetafel (zero DOM dependencies, unit-testable).
 */

export function resolveOutcome(result) {
  if (
    typeof result.scoreA === "number" &&
    typeof result.scoreB === "number" &&
    !Number.isNaN(result.scoreA) &&
    !Number.isNaN(result.scoreB)
  ) {
    if (result.scoreA > result.scoreB) return "A";
    if (result.scoreB > result.scoreA) return "B";
    return "draw";
  }
  if (result.outcome === "A" || result.outcome === "B" || result.outcome === "draw") {
    return result.outcome;
  }
  return null;
}

function createEmptyRow(id, name, extra = {}) {
  return {
    id,
    name,
    played: 0,
    wins: 0,
    draws: 0,
    losses: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    goalDiff: 0,
    points: 0,
    rank: 1,
    ...extra
  };
}

function applyMatch(row, outcomeSide, gf, ga, pointsCfg) {
  row.played += 1;
  if (typeof gf === "number" && typeof ga === "number") {
    row.goalsFor += gf;
    row.goalsAgainst += ga;
  }
  if (outcomeSide === "win") {
    row.wins += 1;
    row.points += pointsCfg.win;
  } else if (outcomeSide === "draw") {
    row.draws += 1;
    row.points += pointsCfg.draw;
  } else {
    row.losses += 1;
    row.points += pointsCfg.loss;
  }
}

function finalizeAndSort(rows) {
  for (const r of rows) {
    r.goalDiff = r.goalsFor - r.goalsAgainst;
  }
  rows.sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.goalDiff !== a.goalDiff) return b.goalDiff - a.goalDiff;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    return a.name.localeCompare(b.name, "de");
  });

  for (let i = 0; i < rows.length; i++) {
    if (i === 0) {
      rows[i].rank = 1;
    } else {
      const prev = rows[i - 1];
      const cur = rows[i];
      const tied =
        cur.points === prev.points &&
        cur.goalDiff === prev.goalDiff &&
        cur.goalsFor === prev.goalsFor;
      rows[i].rank = tied ? prev.rank : i + 1;
    }
  }
  return rows;
}

/**
 * Compute both Teams-Tabelle and Einzel-Tabelle from config and stored results.
 */
export function computeTables(config, results = []) {
  const pointsCfg = {
    win: config?.points?.win ?? 3,
    draw: config?.points?.draw ?? 1,
    loss: config?.points?.loss ?? 0
  };
  const includeEinzelInTeams = config?.teamTableIncludesEinzel !== false;

  const guests = Array.isArray(config?.guests) ? config.guests : [];
  const teams = Array.isArray(config?.teams) ? config.teams : [];
  const games = Array.isArray(config?.games) ? config.games : [];

  const guestMap = new Map(guests.map((g) => [g.id, g]));
  const teamMap = new Map(teams.map((t) => [t.id, t]));
  const gameMap = new Map(games.map((g) => [g.id, g]));

  // Map guestId -> teamIds containing that guest
  const guestToTeams = new Map();
  for (const t of teams) {
    for (const mId of t.memberIds || []) {
      if (!guestToTeams.has(mId)) guestToTeams.set(mId, []);
      guestToTeams.get(mId).push(t.id);
    }
  }

  const einzelRows = new Map(
    guests.map((g) => [g.id, createEmptyRow(g.id, g.name, { jerseyNumber: g.jerseyNumber })])
  );
  const teamRows = new Map(
    teams.map((t) => [t.id, createEmptyRow(t.id, t.name, { memberIds: t.memberIds || [] })])
  );

  for (const res of results) {
    if (!res || !res.gameId) continue;
    const game = gameMap.get(res.gameId);
    if (!game) continue; // Ignore unknown games gracefully

    const outcome = resolveOutcome(res);
    if (!outcome) continue;

    const sideAOutcome = outcome === "A" ? "win" : outcome === "B" ? "loss" : "draw";
    const sideBOutcome = outcome === "B" ? "win" : outcome === "A" ? "loss" : "draw";
    const hasScores = typeof res.scoreA === "number" && typeof res.scoreB === "number";
    const gfA = hasScores ? res.scoreA : null;
    const gfB = hasScores ? res.scoreB : null;

    if (game.mode === "einzel") {
      if (!guestMap.has(res.sideA) || !guestMap.has(res.sideB)) continue;

      applyMatch(einzelRows.get(res.sideA), sideAOutcome, gfA, gfB, pointsCfg);
      applyMatch(einzelRows.get(res.sideB), sideBOutcome, gfB, gfA, pointsCfg);

      if (includeEinzelInTeams) {
        for (const tId of guestToTeams.get(res.sideA) || []) {
          if (teamRows.has(tId)) {
            applyMatch(teamRows.get(tId), sideAOutcome, gfA, gfB, pointsCfg);
          }
        }
        for (const tId of guestToTeams.get(res.sideB) || []) {
          if (teamRows.has(tId)) {
            applyMatch(teamRows.get(tId), sideBOutcome, gfB, gfA, pointsCfg);
          }
        }
      }
    } else {
      // "doppel" mode
      if (!teamMap.has(res.sideA) || !teamMap.has(res.sideB)) continue;

      const teamA = teamMap.get(res.sideA);
      const teamB = teamMap.get(res.sideB);
      applyMatch(teamRows.get(res.sideA), sideAOutcome, gfA, gfB, pointsCfg);
      applyMatch(teamRows.get(res.sideB), sideBOutcome, gfB, gfA, pointsCfg);

      for (const mId of teamA.memberIds || []) {
        if (einzelRows.has(mId)) {
          applyMatch(einzelRows.get(mId), sideAOutcome, gfA, gfB, pointsCfg);
        }
      }
      for (const mId of teamB.memberIds || []) {
        if (einzelRows.has(mId)) {
          applyMatch(einzelRows.get(mId), sideBOutcome, gfB, gfA, pointsCfg);
        }
      }
    }
  }

  return {
    teamsTable: finalizeAndSort(Array.from(teamRows.values())),
    einzelTable: finalizeAndSort(Array.from(einzelRows.values()))
  };
}

/**
 * Determine rank-1 winners (handles ties).
 */
export function getPokalsieger(rows) {
  if (!rows || rows.length === 0) return { isTie: false, winners: [] };
  const anyPlayed = rows.some((r) => r.played > 0);
  if (!anyPlayed) return { isTie: false, winners: [] };
  const winners = rows.filter((r) => r.rank === 1);
  return { isTie: winners.length > 1, winners };
}
