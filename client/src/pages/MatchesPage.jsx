import { useEffect, useState } from 'react'
import { CalendarClock } from 'lucide-react'
import { AlertBanner, EmptyState, Loader } from '../components/common/Feedback'
import { MatchCard } from '../components/match/MatchCard'
import { extractApiError } from '../services/api'
import { matchService } from '../services/matchService'

export const MatchesPage = () => {
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true

    const loadMatches = async () => {
      try {
        const data = await matchService.getMatches()
        if (mounted) {
          setMatches(data.matches || [])
          setError('')
        }
      } catch (err) {
        if (mounted) {
          setError(extractApiError(err, 'Could not load matches from the server.'))
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }

    loadMatches()
    const timer = setInterval(loadMatches, 5000)
    return () => {
      mounted = false
      clearInterval(timer)
    }
  }, [])

  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-text">Matches</h1>
        <p className="text-sm text-muted">
          Live fixtures calculated directly from stored MongoDB deliveries.
        </p>
      </header>

      <AlertBanner variant="error" message={error} />

      {loading ? (
        <Loader label="Loading matches..." />
      ) : matches.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="No matches found"
          description="Make sure the backend server is running with MongoDB connected so the persistent 'demo' match can be seeded."
        />
      ) : (
        <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {matches.map((match) => {
            const sb = match.scoreboard
            const summary = sb
              ? `${sb.battingTeam} ${sb.totalRuns}/${sb.wickets} (${sb.overs} ov) · RR ${Number(
                  sb.runRate || 0
                ).toFixed(2)} · Seq #${sb.lastSeq}`
              : ''
            return (
              <MatchCard
                key={match.matchId}
                id={match.matchId}
                format={match.format}
                venue={match.venue}
                status={match.status}
                title={match.title}
                summary={summary}
              />
            )
          })}
        </section>
      )}
    </div>
  )
}
