import { CalendarClock } from 'lucide-react'
import { EmptyState } from '../components/common/Feedback'
import { MatchCard } from '../components/match/MatchCard'

export const MatchesPage = () => {
  return (
    <div className="space-y-6">
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-text">Matches</h1>
        <p className="text-sm text-muted">
          Browse fixtures and open the live Match Centre.
        </p>
      </header>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        <MatchCard
          id="demo"
          format="T20 · DEMO"
          venue="Krikbuzz Stadium"
          status="UPCOMING"
          title="Demo Match Centre"
          summary="Match ID 'demo' is reserved for the live cricket engine and automatic simulator coming in Day 2."
        />
      </section>

      <EmptyState
        icon={CalendarClock}
        title="Live match engine connects in Day 2"
        description="In Stage 1 (Day 1), authentication, navigation, and the responsive Figma dark match-day UI shell are ready. Real MongoDB match fixtures and ball-by-ball simulation will be connected next."
      />
    </div>
  )
}
