import { useCallback, useEffect, useState } from 'react'
import { Trophy } from 'lucide-react'
import { extractApiError } from '../../services/api'
import { matchService } from '../../services/matchService'
import { Card, SectionHeader } from '../common/Card'
import { AlertBanner, EmptyState, Loader } from '../common/Feedback'

export const LeaderboardPanel = ({ matchId = 'demo', refreshKey = 0 }) => {
  const [rows, setRows] = useState([])
  const [totalPredictions, setTotalPredictions] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadLeaderboard = useCallback(async () => {
    try {
      const data = await matchService.getLeaderboard(matchId)
      setRows(data.leaderboard || [])
      setTotalPredictions(data.totalPredictions || 0)
      setError('')
    } catch (err) {
      setError(extractApiError(err, 'Unable to load leaderboard.'))
    } finally {
      setLoading(false)
    }
  }, [matchId])

  useEffect(() => {
    loadLeaderboard()
  }, [loadLeaderboard, refreshKey])

  return (
    <Card>
      <SectionHeader
        title="Leaderboard"
        subtitle={`10 pts exact · 3 pts adjacent · ${totalPredictions} prediction(s)`}
      />

      <AlertBanner variant="error" message={error} />

      {loading ? (
        <Loader label="Loading rankings..." />
      ) : !rows.length ? (
        <EmptyState
          icon={Trophy}
          title="No rankings yet"
          description="Submit an over prediction to appear on the leaderboard once overs complete."
        />
      ) : (
        <div className="space-y-1.5">
          {rows.map((entry) => (
            <div
              key={entry.userId}
              className="flex items-center justify-between rounded-lg border border-border bg-elevated/60 px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tabular-nums ${
                    entry.rank === 1
                      ? 'bg-accent text-bg'
                      : entry.rank === 2
                      ? 'bg-warning-dim text-warning'
                      : 'bg-bg text-muted'
                  }`}
                >
                  {entry.rank}
                </span>
                <div className="min-w-0">
                  <p className="truncate font-semibold text-text">{entry.userName}</p>
                  <p className="text-[10px] text-muted tabular-nums">
                    {entry.exactHits} exact · {entry.adjacentHits} adjacent · {entry.scoredCount} scored
                  </p>
                </div>
              </div>
              <span className="shrink-0 font-bold text-accent tabular-nums">
                {entry.totalPoints} pts
              </span>
            </div>
          ))}
        </div>
      )}
    </Card>
  )
}
