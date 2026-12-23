import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { RefreshCw, Sparkles, Target, Trophy, Wifi, WifiOff } from 'lucide-react'
import { Button } from '../components/common/Button'
import { Card, SectionHeader } from '../components/common/Card'
import { AlertBanner, Loader } from '../components/common/Feedback'
import { BallFeed } from '../components/match/BallFeed'
import { Scoreboard } from '../components/match/Scoreboard'
import { useMatchSocket } from '../hooks/useMatchSocket'
import { extractApiError } from '../services/api'
import { matchService } from '../services/matchService'
import { deriveScoreboard } from '../utils/scoreboard'

const CONNECTION_BADGES = {
  connected: {
    label: 'Live · WebSocket',
    className: 'border-accent/30 bg-accent-dim text-accent',
    dotClass: 'bg-accent animate-pulse',
    Icon: Wifi,
  },
  replaying: {
    label: 'Syncing missed balls...',
    className: 'border-warning/30 bg-warning-dim text-warning',
    dotClass: 'bg-warning animate-pulse',
    Icon: Wifi,
  },
  connecting: {
    label: 'Connecting...',
    className: 'border-warning/30 bg-warning-dim text-warning',
    dotClass: 'bg-warning animate-pulse',
    Icon: Wifi,
  },
  reconnecting: {
    label: 'Reconnecting...',
    className: 'border-warning/30 bg-warning-dim text-warning',
    dotClass: 'bg-warning animate-ping',
    Icon: WifiOff,
  },
  disconnected: {
    label: 'Disconnected',
    className: 'border-danger/30 bg-danger-dim text-danger',
    dotClass: 'bg-danger',
    Icon: WifiOff,
  },
}

const ConnectionStatusPill = ({ state, reconnectAttempt, lastSeq }) => {
  const config = CONNECTION_BADGES[state] || CONNECTION_BADGES.disconnected
  const Icon = config.Icon
  const label =
    state === 'reconnecting' && reconnectAttempt > 0
      ? `Reconnecting (attempt ${reconnectAttempt})...`
      : config.label

  return (
    <div
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium ${config.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${config.dotClass}`} />
      <Icon className="h-3.5 w-3.5 shrink-0" />
      <span>{label}</span>
      <span className="opacity-70 tabular-nums">· seq #{lastSeq}</span>
    </div>
  )
}

export const MatchCentrePage = () => {
  const { id = 'demo' } = useParams()

  const [matchMeta, setMatchMeta] = useState(null)
  const [scoreboard, setScoreboard] = useState(null)
  const [balls, setBalls] = useState([])
  const [lastSeq, setLastSeq] = useState(0)
  const [loading, setLoading] = useState(true)
  const [wsEnabled, setWsEnabled] = useState(false)
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)
  const [replayedNotice, setReplayedNotice] = useState('')

  const lastSeqRef = useRef(0)
  const seenSeqsRef = useRef(new Set())
  const matchMetaRef = useRef(null)
  const scoreboardRef = useRef(null)

  const mergeBalls = useCallback((incomingBalls = [], { reset = false, serverScoreboard = null, serverLatestSeq = null } = {}) => {
    if (reset) {
      const sorted = [...incomingBalls]
        .filter((b) => b && typeof b.seq === 'number')
        .sort((a, b) => a.seq - b.seq)

      const unique = []
      const seen = new Set()
      for (const ball of sorted) {
        if (!seen.has(ball.seq)) {
          seen.add(ball.seq)
          unique.push(ball)
        }
      }

      seenSeqsRef.current = seen
      const nextLastSeq = Math.max(
        unique.length ? unique[unique.length - 1].seq : 0,
        serverLatestSeq || 0
      )
      lastSeqRef.current = nextLastSeq
      setLastSeq(nextLastSeq)
      setBalls(unique)

      const nextBoard = serverScoreboard || deriveScoreboard(unique, matchMetaRef.current, scoreboardRef.current)
      scoreboardRef.current = nextBoard
      setScoreboard(nextBoard)
      return
    }

    const fresh = []
    for (const ball of incomingBalls) {
      if (!ball || typeof ball.seq !== 'number') continue
      if (seenSeqsRef.current.has(ball.seq)) continue
      seenSeqsRef.current.add(ball.seq)
      fresh.push(ball)
    }

    if (!fresh.length) {
      if (serverScoreboard) {
        scoreboardRef.current = serverScoreboard
        setScoreboard(serverScoreboard)
      }
      return
    }

    setBalls((prev) => {
      const next = [...prev, ...fresh].sort((a, b) => a.seq - b.seq)
      const nextLastSeq = Math.max(
        lastSeqRef.current,
        next[next.length - 1]?.seq || 0,
        serverLatestSeq || 0
      )
      lastSeqRef.current = nextLastSeq
      setLastSeq(nextLastSeq)

      const nextBoard =
        serverScoreboard ||
        deriveScoreboard(next, matchMetaRef.current, scoreboardRef.current)
      scoreboardRef.current = nextBoard
      setScoreboard(nextBoard)

      if (nextBoard?.status && matchMetaRef.current && matchMetaRef.current.status !== nextBoard.status) {
        const updatedMeta = { ...matchMetaRef.current, status: nextBoard.status }
        matchMetaRef.current = updatedMeta
        setMatchMeta(updatedMeta)
      }

      return next
    })
  }, [])

  const fetchHistory = useCallback(
    async ({ reset = false } = {}) => {
      try {
        const since = reset ? 0 : lastSeqRef.current
        const data = await matchService.getMatchBalls(id, since)

        const meta = {
          matchId: data.matchId,
          title: data.title,
          venue: data.venue,
          format: data.format,
          teamA: data.teamA,
          teamB: data.teamB,
          status: data.status,
          simulatorRunning: data.simulatorRunning,
          oversLimit: data.scoreboard?.oversLimit || 20,
        }
        matchMetaRef.current = meta
        setMatchMeta(meta)

        mergeBalls(data.balls || [], {
          reset,
          serverScoreboard: data.scoreboard,
          serverLatestSeq: data.latestSeq || 0,
        })

        setError('')
        if (reset) {
          setWsEnabled(true)
        }
      } catch (err) {
        setError(extractApiError(err, 'Unable to load match data.'))
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [id, mergeBalls]
  )

  useEffect(() => {
    lastSeqRef.current = 0
    seenSeqsRef.current = new Set()
    matchMetaRef.current = null
    scoreboardRef.current = null
    setLastSeq(0)
    setBalls([])
    setReplayedNotice('')
    setWsEnabled(false)
    setLoading(true)

    fetchHistory({ reset: true })
  }, [fetchHistory])

  const getLastSeq = useCallback(() => lastSeqRef.current, [])

  const handleSocketBall = useCallback(
    (payload) => {
      if (payload.matchId && payload.matchId !== id) return
      const ball = payload.ball
      if (!ball || typeof ball.seq !== 'number') return
      mergeBalls([ball])
    },
    [id, mergeBalls]
  )

  const handleReplayComplete = useCallback((payload) => {
    if (payload?.replayedCount > 0) {
      setReplayedNotice(
        `Recovered ${payload.replayedCount} missed ${
          payload.replayedCount === 1 ? 'delivery' : 'deliveries'
        } in sequence.`
      )
      window.setTimeout(() => setReplayedNotice(''), 4000)
    }
  }, [])

  const handleSocketError = useCallback((message) => {
    setError(message)
  }, [])

  const { connectionState, reconnectAttempt, lastError: wsError } = useMatchSocket({
    matchId: id,
    enabled: wsEnabled,
    getLastSeq,
    onBall: handleSocketBall,
    onReplayComplete: handleReplayComplete,
    onServerError: handleSocketError,
  })

  const handleManualRefresh = () => {
    setRefreshing(true)
    fetchHistory({ reset: false })
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">
            {matchMeta?.title || 'Match Centre'}
          </h1>
          <p className="mt-0.5 text-xs sm:text-sm text-muted">
            Match ID: <code className="rounded bg-elevated px-1.5 py-0.5 text-text">{id}</code>
            {matchMeta?.venue ? ` · ${matchMeta.venue}` : ''} · Real-time stream via WebSocket
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ConnectionStatusPill
            state={connectionState}
            reconnectAttempt={reconnectAttempt}
            lastSeq={lastSeq}
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={handleManualRefresh}
            disabled={refreshing}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Sync
          </Button>
        </div>
      </header>

      <AlertBanner variant="error" message={error || (connectionState === 'reconnecting' ? wsError : '')} />
      {replayedNotice && (
        <AlertBanner variant="info" message={replayedNotice} />
      )}

      {loading ? (
        <Loader label="Loading live scoreboard..." />
      ) : (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Main Column */}
          <div className="space-y-5 lg:col-span-8">
            <Scoreboard
              teamName={scoreboard?.battingTeam || matchMeta?.teamA || 'India XI'}
              opponentName={scoreboard?.bowlingTeam || matchMeta?.teamB || 'Australia XI'}
              runs={scoreboard?.totalRuns ?? 0}
              wickets={scoreboard?.wickets ?? 0}
              overs={scoreboard?.overs ?? '0.0'}
              legalBalls={scoreboard?.legalBalls ?? 0}
              runRate={scoreboard?.runRate ?? 0}
              currentInnings={scoreboard?.currentInnings ?? 1}
              extras={scoreboard?.extras ?? 0}
              targetRuns={scoreboard?.targetRuns ?? null}
              lastSeq={scoreboard?.lastSeq ?? lastSeq}
              status={scoreboard?.status || matchMeta?.status || 'LIVE'}
              winner={scoreboard?.winner || null}
              inningsBreakdown={scoreboard?.inningsBreakdown || []}
              subtitle={
                matchMeta?.simulatorRunning
                  ? 'Auto-simulator active (broadcasting live deliveries via WebSocket).'
                  : 'Simulator paused or match completed.'
              }
            />

            <Card>
              <SectionHeader
                title="Ball-by-ball commentary"
                subtitle={`Showing latest deliveries (${balls.length} unique balls synced)`}
              />
              <BallFeed balls={balls} />
            </Card>
          </div>

          {/* Right Sidebar Column */}
          <aside className="space-y-5 lg:col-span-4">
            <Card>
              <SectionHeader
                title="Over prediction"
                subtitle="Pick runs for the upcoming over (0–5, 6–10, 11+)"
              />
              <div className="grid grid-cols-3 gap-2">
                {['0–5', '6–10', '11+'].map((bucket) => (
                  <div
                    key={bucket}
                    className="rounded-lg border border-border bg-elevated py-3 text-center text-sm font-semibold text-muted"
                  >
                    {bucket}
                  </div>
                ))}
              </div>
              <p className="mt-3 text-xs text-muted flex items-center gap-1.5">
                <Target className="h-3.5 w-3.5 text-accent shrink-0" />
                Interactive prediction locking activates in Day 4.
              </p>
            </Card>

            <Card>
              <SectionHeader
                title="Leaderboard"
                subtitle="10 pts exact · 3 pts adjacent bucket"
              />
              <div className="flex items-center gap-2 rounded-lg bg-elevated px-3 py-3 text-xs text-muted">
                <Trophy className="h-4 w-4 text-accent shrink-0" />
                Rankings populate once predictions are scored in Day 4.
              </div>
            </Card>

            <Card>
              <SectionHeader
                title="Ask Match AI"
                subtitle="Grounded strictly in stored match deliveries"
              />
              <div className="flex items-center gap-2 rounded-lg bg-elevated px-3 py-3 text-xs text-muted">
                <Sparkles className="h-4 w-4 text-accent shrink-0" />
                AI commentary and Ask Match connect in Day 4.
              </div>
            </Card>
          </aside>
        </div>
      )}
    </div>
  )
}
