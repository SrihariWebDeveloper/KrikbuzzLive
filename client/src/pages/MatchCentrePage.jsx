import { useParams } from 'react-router-dom'
import { Radio, Sparkles, Target, Trophy } from 'lucide-react'
import { Card, SectionHeader } from '../components/common/Card'
import { EmptyState } from '../components/common/Feedback'
import { Scoreboard } from '../components/match/Scoreboard'

export const MatchCentrePage = () => {
  const { id = 'demo' } = useParams()

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <header className="flex flex-col gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-text">Match Centre</h1>
        <p className="text-xs sm:text-sm text-muted">
          Match ID: <code className="rounded bg-elevated px-1.5 py-0.5 text-text">{id}</code> ·
          Responsive layout synced with the Figma dark match-day kit
        </p>
      </header>

      {/* Two-column Desktop Layout (matches Figma 01 · Desktop) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left Main Column */}
        <div className="space-y-5 lg:col-span-8">
          <Scoreboard
            teamName="Krikbuzz Demo Match"
            status="UPCOMING"
            subtitle="Engine connects in Day 2"
          />

          <Card>
            <SectionHeader
              title="Ball-by-ball commentary"
              subtitle="Real deliveries from MongoDB + WebSocket feed"
            />
            <EmptyState
              icon={Radio}
              title="No deliveries recorded yet"
              description="Once the cricket engine and simulator are built in Day 2 and WebSockets are connected in Day 3, every legal delivery and extra will appear here in sequence."
            />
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
    </div>
  )
}
