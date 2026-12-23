import axios from 'axios'
import { env } from '../config/env.js'
import { calculateScoreFromBalls } from './cricketEngine.js'

const AI_TIMEOUT_MS = 6000

// Baseline local abuse patterns used both as a fast safety net and as a safe
// fallback when no external AI provider is configured or reachable.
const ABUSIVE_PATTERNS = [
  /\b(idiot|stupid|moron|dumbass|loser|trash|garbage|shut\s+up|stfu|wtf|fuck|fucking|shit|bitch|bastard|asshole|dick|pussy|cunt|slut|whore|nigger|faggot|retard)\b/i,
  /\b(kill\s+yourself|kys|i\s+will\s+kill|die\s+you|hate\s+you\s+all)\b/i,
]

const PRIVATE_DATA_PATTERNS = [
  /\b(password|passwd|secret|token|jwt|api\s*key|credit\s*card|ssn|phone\s*number|home\s*address|email\s*address|my\s+email|user\s+email|private\s+info)\b/i,
]

const getActiveProvider = () => {
  const preferred = env.aiProvider
  if (preferred === 'openrouter' && env.openRouterApiKey) return 'openrouter'
  if (preferred === 'gemini' && env.geminiApiKey) return 'gemini'
  if (env.geminiApiKey) return 'gemini'
  if (env.openRouterApiKey) return 'openrouter'
  return null
}

const callLlm = async ({ systemPrompt, userPrompt, maxTokens = 160, temperature = 0.2 }) => {
  const provider = getActiveProvider()
  if (!provider) {
    return { ok: false, reason: 'no_provider' }
  }

  try {
    if (provider === 'gemini') {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
        env.geminiApiKey
      )}`
      const { data } = await axios.post(
        url,
        {
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig: {
            temperature,
            maxOutputTokens: maxTokens,
          },
        },
        { timeout: AI_TIMEOUT_MS }
      )
      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim()
      if (!text) return { ok: false, reason: 'empty_response' }
      return { ok: true, text, source: 'gemini' }
    }

    const { data } = await axios.post(
      'https://openrouter.ai/api/v1/chat/completions',
      {
        model: 'google/gemini-2.0-flash-001',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature,
        max_tokens: maxTokens,
      },
      {
        timeout: AI_TIMEOUT_MS,
        headers: {
          Authorization: `Bearer ${env.openRouterApiKey}`,
          'Content-Type': 'application/json',
        },
      }
    )

    const text = data?.choices?.[0]?.message?.content?.trim()
    if (!text) return { ok: false, reason: 'empty_response' }
    return { ok: true, text, source: 'openrouter' }
  } catch (error) {
    console.warn(`AI provider (${provider}) unavailable:`, error.message)
    return { ok: false, reason: error.message }
  }
}

export const buildFallbackCommentary = (ball) => {
  const overLabel = ball.overLabel ?? `${ball.over ?? 0}.${ball.ballInOver ?? 1}`
  const bowler = ball.bowler || 'Bowler'
  const striker = ball.striker || 'Batter'

  switch (ball.outcomeType) {
    case 'six':
      return `[${overLabel}] Massive strike! ${striker} sends ${bowler} flying for six.`
    case 'four':
      return `[${overLabel}] Clean hit by ${striker} off ${bowler} — races away for four!`
    case 'wicket':
      return `[${overLabel}] Big wicket! ${bowler} removes ${ball.dismissedBatter || striker}${
        ball.wicketType ? ` (${ball.wicketType})` : ''
      }.`
    case 'wide':
      return `[${overLabel}] ${bowler} strays down the side — wide called, ${ball.runsExtra || 1} extra.`
    case 'noball':
      return `[${overLabel}] Overstepped by ${bowler} — no ball, ${ball.runsExtra || 1} extra added.`
    case 'bye':
      return `[${overLabel}] Through past the keeper for ${ball.runsExtra || 1} bye(s).`
    case 'legbye':
      return `[${overLabel}] Off the pads of ${striker} for ${ball.runsExtra || 1} leg bye(s).`
    case 'dot':
      return `[${overLabel}] Tight delivery from ${bowler} to ${striker}, no run.`
    default:
      return `[${overLabel}] ${striker} takes ${ball.totalRuns ?? 0} run(s) off ${bowler}.`
  }
}

/**
 * Generates one short commentary line strictly from the stored ball record.
 * Always falls back safely if the AI provider is unconfigured or errors out.
 */
export const generateBallCommentary = async (ball) => {
  const factPayload = {
    overLabel: ball.overLabel,
    innings: ball.innings,
    striker: ball.striker,
    nonStriker: ball.nonStriker,
    bowler: ball.bowler,
    outcomeType: ball.outcomeType,
    runsBat: ball.runsBat,
    runsExtra: ball.runsExtra,
    totalRuns: ball.totalRuns,
    isLegal: ball.isLegal,
    isWicket: ball.isWicket,
    wicketType: ball.wicketType,
    dismissedBatter: ball.dismissedBatter,
  }

  const result = await callLlm({
    systemPrompt:
      'You are a concise cricket commentator. Write ONE exciting sentence (max 22 words) describing ONLY the provided ball data. Do not invent match totals, weather, or unprovided facts.',
    userPrompt: `Stored ball JSON:\n${JSON.stringify(factPayload)}`,
    maxTokens: 60,
    temperature: 0.4,
  })

  if (result.ok) {
    const singleLine = result.text.replace(/\s+/g, ' ').trim().slice(0, 220)
    return { text: singleLine, source: result.source }
  }

  return {
    text: buildFallbackCommentary(ball),
    source: 'fallback',
  }
}

/**
 * Moderates fan chat using fast local rules first, then optional AI review.
 * Never throws or blocks valid chat if the AI provider is unavailable.
 */
export const moderateChatMessage = async (message) => {
  const text = String(message || '').trim()
  if (!text) {
    return { allowed: false, reason: 'Message cannot be empty.', source: 'rule' }
  }

  for (const pattern of ABUSIVE_PATTERNS) {
    if (pattern.test(text)) {
      return {
        allowed: false,
        reason: 'Message blocked for abusive or offensive language.',
        source: 'rule',
      }
    }
  }

  const result = await callLlm({
    systemPrompt:
      'You are a strict sports chat moderator. Reply ONLY with valid JSON: {"allowed": true|false, "reason": "short reason"}. Block harassment, hate speech, slurs, threats, or explicit abuse. Allow normal cricket banter and criticism of match play.',
    userPrompt: `Message: ${JSON.stringify(text)}`,
    maxTokens: 60,
    temperature: 0,
  })

  if (result.ok) {
    try {
      const cleaned = result.text.replace(/^```json\s*/i, '').replace(/```$/i, '').trim()
      const parsed = JSON.parse(cleaned)
      if (typeof parsed.allowed === 'boolean') {
        return {
          allowed: parsed.allowed,
          reason: parsed.allowed ? null : parsed.reason || 'Message blocked by moderation.',
          source: result.source,
        }
      }
    } catch {
      // Safe fallback: if the LLM returns unparseable output, do not block valid chat.
    }
  }

  return {
    allowed: true,
    reason: null,
    source: 'fallback',
  }
}

const buildMatchFactsSummary = (match, balls = []) => {
  const scoreboard = calculateScoreFromBalls(balls, match)
  const batterStats = new Map()
  const bowlerStats = new Map()

  for (const ball of balls) {
    if (ball.striker) {
      const entry = batterStats.get(ball.striker) || { runs: 0, balls: 0, fours: 0, sixes: 0, outs: 0 }
      entry.runs += ball.runsBat || 0
      if (ball.isLegal) entry.balls += 1
      if (ball.outcomeType === 'four') entry.fours += 1
      if (ball.outcomeType === 'six') entry.sixes += 1
      if (ball.isWicket) entry.outs += 1
      batterStats.set(ball.striker, entry)
    }
    if (ball.bowler) {
      const entry = bowlerStats.get(ball.bowler) || { runs: 0, wickets: 0, legalBalls: 0, wides: 0, noballs: 0 }
      entry.runs += ball.totalRuns || 0
      if (ball.isWicket) entry.wickets += 1
      if (ball.isLegal) entry.legalBalls += 1
      if (ball.outcomeType === 'wide') entry.wides += 1
      if (ball.outcomeType === 'noball') entry.noballs += 1
      bowlerStats.set(ball.bowler, entry)
    }
  }

  const recentBalls = [...balls]
    .sort((a, b) => a.seq - b.seq)
    .slice(-10)
    .map((b) => ({
      seq: b.seq,
      innings: b.innings,
      overLabel: b.overLabel,
      striker: b.striker,
      bowler: b.bowler,
      outcomeType: b.outcomeType,
      totalRuns: b.totalRuns,
      isWicket: b.isWicket,
    }))

  return {
    match: {
      matchId: match.matchId,
      title: match.title,
      venue: match.venue,
      format: match.format,
      teamA: match.teamA,
      teamB: match.teamB,
      status: match.status,
      oversLimit: match.oversLimit,
      winner: match.winner || null,
    },
    scoreboard,
    totalStoredDeliveries: balls.length,
    batters: Object.fromEntries(batterStats),
    bowlers: Object.fromEntries(bowlerStats),
    recentBalls,
  }
}

const buildGroundedFallbackAnswer = (question, facts) => {
  const q = String(question || '').toLowerCase()
  const { scoreboard, match, totalStoredDeliveries, recentBalls, batters, bowlers } = facts

  if (PRIVATE_DATA_PATTERNS.some((p) => p.test(q))) {
    return 'I cannot answer questions about private user information or credentials. I can only answer questions using stored match data.'
  }

  if (totalStoredDeliveries === 0) {
    return 'There are no stored deliveries for this match yet, so I cannot provide match statistics yet.'
  }

  // Explicitly refuse unsupported data points not stored in delivery records.
  if (/\b(weather|temperature|rain|humidity|pitch\s+report|toss|umpire|ticket|attendance|stadium\s+capacity|prize\s+money|salary|next\s+match|who\s+will\s+win|predict|forecast)\b/.test(q)) {
    return 'That information is not available in the stored match records, so I cannot answer it.'
  }

  if (/\b(last\s+ball|latest\s+ball|recent\s+ball|latest\s+delivery)\b/.test(q) && recentBalls.length > 0) {
    const last = recentBalls[recentBalls.length - 1]
    return `The latest stored delivery (#${last.seq}, over ${last.overLabel}) was ${last.bowler} to ${last.striker}: ${last.outcomeType} (${last.totalRuns} run(s)${last.isWicket ? ', WICKET' : ''}).`
  }

  if (/\b(wicket|wickets|out|dismissed)\b/.test(q)) {
    return `${scoreboard.battingTeam} have lost ${scoreboard.wickets} wicket(s) in innings ${scoreboard.currentInnings} (${scoreboard.totalRuns}/${scoreboard.wickets} in ${scoreboard.overs} overs).`
  }

  if (/\b(over|overs)\b/.test(q)) {
    return `The match is in innings ${scoreboard.currentInnings} at ${scoreboard.overs} overs (${scoreboard.legalBalls} legal ball(s) bowled out of ${match.oversLimit} overs limit).`
  }

  if (/\b(run\s*rate|rpo|rate)\b/.test(q)) {
    return `${scoreboard.battingTeam}'s current run rate is ${Number(scoreboard.runRate).toFixed(2)} (${scoreboard.totalRuns}/${scoreboard.wickets} in ${scoreboard.overs} overs).`
  }

  if (/\b(extra|extras|wide|wides|no\s*ball|noball)\b/.test(q)) {
    return `${scoreboard.battingTeam} have received ${scoreboard.extras} extra run(s) so far in innings ${scoreboard.currentInnings}.`
  }

  if (/\b(target|need|chase)\b/.test(q)) {
    if (scoreboard.targetRuns !== null) {
      const remaining = Math.max(0, scoreboard.targetRuns - scoreboard.totalRuns)
      return `The target is ${scoreboard.targetRuns}. ${scoreboard.battingTeam} currently have ${scoreboard.totalRuns}/${scoreboard.wickets} (${remaining} run(s) remaining).`
    }
    return `The match is still in innings 1 (${scoreboard.totalRuns}/${scoreboard.wickets} in ${scoreboard.overs} overs), so a target has not been set yet.`
  }

  if (/\b(top\s+scorer|most\s+runs|highest\s+scorer|leading\s+batter)\b/.test(q)) {
    const entries = Object.entries(batters).sort((a, b) => b[1].runs - a[1].runs)
    if (!entries.length) {
      return 'No batter statistics are available in the stored deliveries yet.'
    }
    const [name, stat] = entries[0]
    return `${name} leads with ${stat.runs} run(s) from ${stat.balls} legal ball(s) (${stat.fours} four(s), ${stat.sixes} six(es)).`
  }

  if (/\b(top\s+bowler|most\s+wickets|best\s+bowler|leading\s+bowler)\b/.test(q)) {
    const entries = Object.entries(bowlers).sort((a, b) => b[1].wickets - a[1].wickets || a[1].runs - b[1].runs)
    if (!entries.length) {
      return 'No bowler statistics are available in the stored deliveries yet.'
    }
    const [name, stat] = entries[0]
    return `${name} leads the bowlers with ${stat.wickets} wicket(s) for ${stat.runs} run(s) across ${stat.legalBalls} legal ball(s).`
  }

  if (/\b(run|runs|score|scored|scoring|total)\b/.test(q)) {
    return `${scoreboard.battingTeam} have scored ${scoreboard.totalRuns}/${scoreboard.wickets} in ${scoreboard.overs} overs (run rate ${Number(scoreboard.runRate).toFixed(2)}, ${scoreboard.extras} extras).`
  }

  if (/\b(winner|won|result|status)\b/.test(q)) {
    if (match.winner) {
      return `Match status is ${match.status}. Result: ${match.winner === 'Tie' ? 'Tie' : `${match.winner} won`}.`
    }
    return `Match status is ${match.status}. ${scoreboard.battingTeam} are ${scoreboard.totalRuns}/${scoreboard.wickets} after ${scoreboard.overs} overs.`
  }

  return `Based on ${totalStoredDeliveries} stored deliveries, ${match.title} is ${match.status} with ${scoreboard.battingTeam} at ${scoreboard.totalRuns}/${scoreboard.wickets} in ${scoreboard.overs} overs (RR ${Number(scoreboard.runRate).toFixed(2)}). Ask about runs, wickets, overs, extras, top scorer, top bowler, or the latest delivery.`
}

/**
 * Answers a fan question using ONLY stored match and delivery data.
 * Never sends private user information to the AI provider.
 */
export const askMatchAssistant = async ({ match, balls, question }) => {
  const cleanQuestion = String(question || '').trim()
  if (!cleanQuestion) {
    return {
      answer: 'Please enter a question about the match.',
      source: 'validation',
    }
  }

  if (PRIVATE_DATA_PATTERNS.some((p) => p.test(cleanQuestion))) {
    return {
      answer:
        'I cannot share or discuss private user information. I only answer questions grounded in stored match data.',
      source: 'guardrail',
    }
  }

  const facts = buildMatchFactsSummary(match, balls)

  if (facts.totalStoredDeliveries === 0) {
    return {
      answer: 'There are no stored deliveries for this match yet, so I cannot answer match statistic questions right now.',
      source: 'grounded-empty',
    }
  }

  const result = await callLlm({
    systemPrompt:
      'You are Krikbuzz Match AI. Answer the user question using ONLY the JSON match data provided. Never invent statistics, weather, toss, salaries, or predictions. If the requested data is not in the JSON, clearly refuse and state that the data is unavailable. Keep answers concise (1–2 sentences).',
    userPrompt: `Stored match JSON:\n${JSON.stringify(facts)}\n\nQuestion: ${cleanQuestion}`,
    maxTokens: 160,
    temperature: 0.1,
  })

  if (result.ok) {
    return {
      answer: result.text,
      source: result.source,
    }
  }

  return {
    answer: buildGroundedFallbackAnswer(cleanQuestion, facts),
    source: 'fallback',
  }
}
