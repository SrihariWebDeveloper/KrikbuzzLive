import { Link } from 'react-router-dom'
import { Button } from '../components/common/Button'
import { LeaderboardPanel } from '../components/leaderboard/LeaderboardPanel'

export const LeaderboardPage = () => {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Leaderboard</h1>
          <p className="mt-0.5 text-sm text-muted">
            Rankings scored from completed over predictions (10 exact · 3 adjacent).
          </p>
        </div>
        <Link to="/match/demo">
          <Button variant="secondary" size="sm">
            Match Centre
          </Button>
        </Link>
      </header>

      <LeaderboardPanel matchId="demo" />
    </div>
  )
}
