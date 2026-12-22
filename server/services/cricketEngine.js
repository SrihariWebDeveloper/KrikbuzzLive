/**
 * Pure cricket rules engine.
 * All scoreboard stats (runs, wickets, overs, legal balls, run rate) are
 * calculated directly from stored delivery records so there is a single
 * source of truth.
 */

export const MAX_WICKETS = 10
export const BALLS_PER_OVER = 6

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'run out']

// Cumulative weighted distribution for realistic T20 delivery outcomes.
const OUTCOME_WEIGHTS = [
  { outcomeType: 'dot', weight: 28 },
  { outcomeType: 'single', weight: 29 },
  { outcomeType: 'two', weight: 10 },
  { outcomeType: 'three', weight: 2 },
  { outcomeType: 'four', weight: 12 },
  { outcomeType: 'six', weight: 6 },
  { outcomeType: 'wicket', weight: 5 },
  { outcomeType: 'wide', weight: 3 },
  { outcomeType: 'noball', weight: 2 },
  { outcomeType: 'bye', weight: 1.5 },
  { outcomeType: 'legbye', weight: 1.5 },
]

const TOTAL_WEIGHT = OUTCOME_WEIGHTS.reduce((sum, item) => sum + item.weight, 0)

export const formatOvers = (legalBalls = 0) => {
  const safeBalls = Math.max(0, Number(legalBalls) || 0)
  const completedOvers = Math.floor(safeBalls / BALLS_PER_OVER)
  const remainder = safeBalls % BALLS_PER_OVER
  return `${completedOvers}.${remainder}`
}

export const calculateRunRate = (totalRuns = 0, legalBalls = 0) => {
  if (!legalBalls || legalBalls <= 0) return 0
  return Number(((totalRuns / legalBalls) * BALLS_PER_OVER).toFixed(2))
}

export const generateDeliveryOutcome = (randomFn = Math.random) => {
  let pick = randomFn() * TOTAL_WEIGHT
  for (const item of OUTCOME_WEIGHTS) {
    pick -= item.weight
    if (pick <= 0) {
      return item.outcomeType
    }
  }
  return 'dot'
}

export const getDeliverySpec = (outcomeType, randomFn = Math.random) => {
  switch (outcomeType) {
    case 'dot':
      return { runsBat: 0, runsExtra: 0, isLegal: true, isWicket: false, wicketType: null }
    case 'single':
      return { runsBat: 1, runsExtra: 0, isLegal: true, isWicket: false, wicketType: null }
    case 'two':
      return { runsBat: 2, runsExtra: 0, isLegal: true, isWicket: false, wicketType: null }
    case 'three':
      return { runsBat: 3, runsExtra: 0, isLegal: true, isWicket: false, wicketType: null }
    case 'four':
      return { runsBat: 4, runsExtra: 0, isLegal: true, isWicket: false, wicketType: null }
    case 'six':
      return { runsBat: 6, runsExtra: 0, isLegal: true, isWicket: false, wicketType: null }
    case 'wicket': {
      const wicketType = WICKET_TYPES[Math.floor(randomFn() * WICKET_TYPES.length)]
      return { runsBat: 0, runsExtra: 0, isLegal: true, isWicket: true, wicketType }
    }
    case 'wide':
      return { runsBat: 0, runsExtra: 1, isLegal: false, isWicket: false, wicketType: null }
    case 'noball':
      return { runsBat: 0, runsExtra: 1, isLegal: false, isWicket: false, wicketType: null }
    case 'bye': {
      const runsExtra = randomFn() < 0.7 ? 1 : randomFn() < 0.9 ? 2 : 4
      return { runsBat: 0, runsExtra, isLegal: true, isWicket: false, wicketType: null }
    }
    case 'legbye': {
      const runsExtra = randomFn() < 0.7 ? 1 : randomFn() < 0.9 ? 2 : 4
      return { runsBat: 0, runsExtra, isLegal: true, isWicket: false, wicketType: null }
    }
    default:
      throw new Error(`Unsupported delivery outcome: ${outcomeType}`)
  }
}

export const buildCommentaryText = ({
  outcomeType,
  striker,
  bowler,
  runsBat,
  runsExtra,
  wicketType,
}) => {
  switch (outcomeType) {
    case 'dot':
      return `${bowler} to ${striker}, dot ball. Solidly defended back down the pitch.`
    case 'single':
      return `${bowler} to ${striker}, 1 run. Worked into the gap for a quick single.`
    case 'two':
      return `${bowler} to ${striker}, 2 runs. Placed neatly into the outfield, good running.`
    case 'three':
      return `${bowler} to ${striker}, 3 runs. Timed well, chased down right near the rope.`
    case 'four':
      return `${bowler} to ${striker}, FOUR! Crisp drive races away to the boundary.`
    case 'six':
      return `${bowler} to ${striker}, SIX! Launched cleanly over the ropes.`
    case 'wicket':
      return `${bowler} to ${striker}, OUT (${wicketType})! Crucial breakthrough for the bowling side.`
    case 'wide':
      return `${bowler} to ${striker}, wide ball. ${runsExtra} extra run added.`
    case 'noball':
      return `${bowler} to ${striker}, NO BALL! Overstepped, ${runsExtra} extra run added.`
    case 'bye':
      return `${bowler} to ${striker}, ${runsExtra} bye${runsExtra > 1 ? 's' : ''}. Past the keeper.`
    case 'legbye':
      return `${bowler} to ${striker}, ${runsExtra} leg bye${runsExtra > 1 ? 's' : ''}. Deflected off the pads.`
    default:
      return `${bowler} to ${striker}, ${runsBat + runsExtra} run(s).`
  }
}

/**
 * Computes exact over, ballInOver, and overLabel for the next delivery
 * given the count of already-recorded legal balls in the current innings.
 */
export const getNextOverPosition = (legalBallsBefore, isLegal) => {
  const over = Math.floor(legalBallsBefore / BALLS_PER_OVER)
  const completedInOver = legalBallsBefore % BALLS_PER_OVER
  // For an illegal ball (wide / no-ball), the ball number does not advance.
  const ballInOver = isLegal ? completedInOver + 1 : Math.min(completedInOver + 1, BALLS_PER_OVER)
  return {
    over,
    ballInOver,
    overLabel: `${over}.${ballInOver}`,
  }
}

export const buildBallPayload = ({
  matchId,
  seq,
  innings,
  legalBallsBefore,
  outcomeType,
  striker,
  nonStriker,
  bowler,
  randomFn = Math.random,
}) => {
  const spec = getDeliverySpec(outcomeType, randomFn)
  const totalRuns = spec.runsBat + spec.runsExtra
  const position = getNextOverPosition(legalBallsBefore, spec.isLegal)

  return {
    matchId,
    seq,
    innings,
    over: position.over,
    ballInOver: position.ballInOver,
    overLabel: position.overLabel,
    striker,
    nonStriker,
    bowler,
    outcomeType,
    runsBat: spec.runsBat,
    runsExtra: spec.runsExtra,
    totalRuns,
    isLegal: spec.isLegal,
    isWicket: spec.isWicket,
    wicketType: spec.wicketType,
    dismissedBatter: spec.isWicket ? striker : null,
    commentary: buildCommentaryText({
      outcomeType,
      striker,
      bowler,
      runsBat: spec.runsBat,
      runsExtra: spec.runsExtra,
      wicketType: spec.wicketType,
    }),
  }
}

export const calculateInningsStats = (inningsBalls = [], inningsNumber = 1, battingTeam = '', bowlingTeam = '') => {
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

export const calculateScoreFromBalls = (balls = [], match = null) => {
  const sorted = [...balls].sort((a, b) => a.seq - b.seq)
  const innings1Balls = sorted.filter((b) => b.innings === 1)
  const innings2Balls = sorted.filter((b) => b.innings === 2)

  const teamA = match?.teamA || 'India XI'
  const teamB = match?.teamB || 'Australia XI'

  const innings1 = calculateInningsStats(innings1Balls, 1, teamA, teamB)
  const innings2 = calculateInningsStats(innings2Balls, 2, teamB, teamA)

  const currentInnings = match?.currentInnings || (innings2Balls.length > 0 ? 2 : 1)
  const active = currentInnings === 2 ? innings2 : innings1
  const lastSeq = sorted.length > 0 ? sorted[sorted.length - 1].seq : 0

  return {
    matchId: match?.matchId || 'demo',
    status: match?.status || 'LIVE',
    currentInnings,
    oversLimit: match?.oversLimit || 20,
    battingTeam: active.battingTeam,
    bowlingTeam: active.bowlingTeam,
    totalRuns: active.totalRuns,
    wickets: active.wickets,
    legalBalls: active.legalBalls,
    overs: active.overs,
    currentOver: active.currentOver,
    runRate: active.runRate,
    extras: active.extras,
    targetRuns: currentInnings === 2 ? innings1.totalRuns + 1 : null,
    lastSeq,
    winner: match?.winner || null,
    inningsBreakdown: [innings1, innings2],
  }
}

/**
 * Determines who is currently on strike, non-strike, and bowling for the next ball
 * based on innings delivery history and squad lists.
 */
export const getActivePlayers = (inningsBalls = [], battingSquad = [], bowlingSquad = []) => {
  const fallbackBatters = battingSquad.length >= 2 ? battingSquad : ['Batter 1', 'Batter 2']
  const fallbackBowlers = bowlingSquad.length >= 1 ? bowlingSquad : ['Bowler 1']

  let strikerIdx = 0
  let nonStrikerIdx = 1
  let nextBatterIdx = 2
  let legalBalls = 0

  for (const ball of inningsBalls) {
    if (ball.isWicket) {
      strikerIdx = Math.min(nextBatterIdx, fallbackBatters.length - 1)
      nextBatterIdx += 1
    } else if (ball.runsBat % 2 === 1 || (ball.outcomeType === 'bye' && ball.runsExtra % 2 === 1) || (ball.outcomeType === 'legbye' && ball.runsExtra % 2 === 1)) {
      ;[strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx]
    }

    if (ball.isLegal) {
      legalBalls += 1
      if (legalBalls % BALLS_PER_OVER === 0) {
        ;[strikerIdx, nonStrikerIdx] = [nonStrikerIdx, strikerIdx]
      }
    }
  }

  const currentOver = Math.floor(legalBalls / BALLS_PER_OVER)
  const bowlerName = fallbackBowlers[currentOver % fallbackBowlers.length]

  return {
    striker: fallbackBatters[strikerIdx] || fallbackBatters[0],
    nonStriker: fallbackBatters[nonStrikerIdx] || fallbackBatters[1] || fallbackBatters[0],
    bowler: bowlerName,
    legalBalls,
  }
}
