import { useCallback, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { RefreshCw, Sparkles, Target, Trophy } from 'lucide-react'
import { Button } from '../components/common/Button'
import { Card, SectionHeader } from '../components/common/Card'
import { AlertBanner, Loader } from '../components/common/Feedback'
import { BallFeed } from '../components/match/BallFeed'
import { Scoreboard } from '../components/match/Scoreboard'
import { extractApiError } from '../services/api'
import { matchService } from '../services/matchService'

const POLL_INTERVAL_MS = 3000

export const MatchCentrePage = () => {
  const { id = 'demo' } = useParams()

  const [matchMeta, setMatchMeta] = useState(null)
  const [scoreboard, setScoreboard] = useState(null)
  const [balls, setBalls] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [refreshing, setRefreshing] = useState(false)

  const lastSeqRef = useRef(0)

  const fetchUpdates = useCallback(
    async ({ reset = false } = {}) => {
      try {
        const since = reset ? 0 : lastSeqRef.current
        const data = await matchService.getMatchBalls(id, since)

        setMatchMeta({
          matchId: data.matchId,
          title: data.title,
          venue: data.venue,
          format: data.format,
          teamA: data.teamA,
          teamB: data.teamB,
          status: data.status,
          simulatorRunning: data.simulatorRunning,
        })
        setScoreboard(data.scoreboard)

        if (reset) {
          setBalls(data.balls || [])
          lastSeqRef.current = data.latestSeq || 0
        } else if (data.balls?.length) {
          setBalls((prev) => {
            const seen = new Set(prev.map((b) => b.seq))
            const additions = data.balls.filter((b) => !seen.has(b.seq))
            if (!additions.length) return prev
            return [...prev, ...additions].sort((a, b) => a.seq - b.seq)
          })
          lastSeqRef.current = Math.max(lastSeqRef.current, data.latestSeq || 0)
        }

        setError('')
      } catch (err) {
        setError(extractApiError(err, 'Unable to load match data.'))
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [id]
  )

  useEffect(() => {
    lastSeqRef.current = 0
    setBalls([])
    setLoading(true)
    fetchUpdates({ reset: true })

    const timer = setInterval(() => fetchUpdates({ reset: false }), POLL_INTERVAL_MS)
    return () => clearInterval(timer)
  }, [fetchUpdates])

  const handleManualRefresh = () => {
    setRefreshing(true)
    fetchUpdates({ reset: false })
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
            {matchMeta?.venue ? ` · ${matchMeta.venue}` : ''} · Syncing every 3s via REST
            (WebSockets in Day 3)
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={handleManualRefresh}
          disabled={refreshing}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </header>

      <AlertBanner variant="error" message={error} />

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
              lastSeq={scoreboard?.lastSeq ?? 0}
              status={scoreboard?.status || matchMeta?.status || 'LIVE'}
              winner={scoreboard?.winner || null}
              inningsBreakdown={scoreboard?.inningsBreakdown || []}
              subtitle={
                matchMeta?.simulatorRunning
                  ? 'Auto-simulator active (1 delivery every 3s).'
                  : 'Simulator paused or match completed.'
              }
            />

            <Card>
              <SectionHeader
                title="Ball-by-ball commentary"
                subtitle={`Showing latest deliveries (${balls.length} stored in session)`}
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
