const BALLS_PER_OVER = 6
const MAX_WICKETS = 10

export const formatOvers = (legalBalls = 0) => {
  const safeBalls = Math.max(0, Number(legalBalls) || 0)
  return `${Math.floor(safeBalls / BALLS_PER_OVER)}.${safeBalls % BALLS_PER_OVER}`
}

export const calculateRunRate = (totalRuns = 0, legalBalls = 0) => {
  if (!legalBalls || legalBalls <= 0) return 0
  return Number(((totalRuns / legalBalls) * BALLS_PER_OVER).toFixed(2))
}

const calculateInningsStats = (inningsBalls = [], inningsNumber = 1, battingTeam = '', bowlingTeam = '') => {
  let totalRuns = 0
  let wickets = 0
  let legalBalls = 0
  let extras = 0
  let fours = 0
  let sixes = 0

  for (const ball of inningsBalls) {
    totalRuns += ball.totalRuns || 0
    extras += ball.runsExtra || 0
    if (ball.isWicket) wickets += 1
    if (ball.isLegal) legalBalls += 1
    if (ball.outcomeType === 'four') fours += 1
    if (ball.outcomeType === 'six') sixes += 1
  }

  return {
    inningsNumber,
    battingTeam,
    bowlingTeam,
    totalRuns,
    wickets,
    legalBalls,
    overs: formatOvers(legalBalls),
    currentOver: Math.floor(legalBalls / BALLS_PER_OVER),
    runRate: calculateRunRate(totalRuns, legalBalls),
    extras,
    fours,
    sixes,
    ballsRecorded: inningsBalls.length,
  }
}

export const deriveScoreboard = (balls = [], matchMeta = null, previousScoreboard = null) => {
  const sorted = [...balls].sort((a, b) => a.seq - b.seq)
  const innings1Balls = sorted.filter((b) => b.innings === 1)
  const innings2Balls = sorted.filter((b) => b.innings === 2)

  const teamA = matchMeta?.teamA || previousScoreboard?.inningsBreakdown?.[0]?.battingTeam || 'India XI'
  const teamB = matchMeta?.teamB || previousScoreboard?.inningsBreakdown?.[1]?.battingTeam || 'Australia XI'
  const oversLimit = matchMeta?.oversLimit || previousScoreboard?.oversLimit || 20
  const maxLegalBalls = oversLimit * BALLS_PER_OVER

  const innings1 = calculateInningsStats(innings1Balls, 1, teamA, teamB)
  const innings2 = calculateInningsStats(innings2Balls, 2, teamB, teamA)

  const innings1Done = innings1.wickets >= MAX_WICKETS || innings1.legalBalls >= maxLegalBalls
  const currentInnings = innings2Balls.length > 0 || innings1Done ? 2 : 1
  const active = currentInnings === 2 ? innings2 : innings1
  const targetRuns = currentInnings === 2 ? innings1.totalRuns + 1 : null
  const lastSeq = sorted.length > 0 ? sorted[sorted.length - 1].seq : previousScoreboard?.lastSeq || 0

  let status = matchMeta?.status || previousScoreboard?.status || 'LIVE'
  let winner = previousScoreboard?.winner || null

  if (currentInnings === 2 && targetRuns !== null) {
    const innings2Done = innings2.wickets >= MAX_WICKETS || innings2.legalBalls >= maxLegalBalls
    if (innings2.totalRuns >= targetRuns) {
      status = 'COMPLETED'
      winner = teamB
    } else if (innings2Done) {
      status = 'COMPLETED'
      winner = innings2.totalRuns === innings1.totalRuns ? 'Tie' : teamA
    }
  }

  return {
    matchId: matchMeta?.matchId || previousScoreboard?.matchId || 'demo',
    status,
    currentInnings,
    oversLimit,
    battingTeam: active.battingTeam,
    bowlingTeam: active.bowlingTeam,
    totalRuns: active.totalRuns,
    wickets: active.wickets,
    legalBalls: active.legalBalls,
    overs: active.overs,
    currentOver: active.currentOver,
    runRate: active.runRate,
    extras: active.extras,
    targetRuns,
    lastSeq,
    winner,
    inningsBreakdown: [innings1, innings2],
  }
}
