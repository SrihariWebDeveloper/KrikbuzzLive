import { Radio } from 'lucide-react'
import { EmptyState } from '../common/Feedback'
import { BallRow } from './BallRow'

export const BallFeed = ({ balls = [], maxVisible = 30 }) => {
  if (!balls.length) {
    return (
      <EmptyState
        icon={Radio}
        title="No deliveries recorded yet"
        description="As soon as the match simulator records a ball, it will appear here in sequence."
      />
    )
  }

  // Show newest deliveries at the top while keeping sequence order intact in state.
  const ordered = [...balls].sort((a, b) => b.seq - a.seq).slice(0, maxVisible)

  return (
    <div className="space-y-2">
      {ordered.map((ball) => (
        <BallRow key={ball.seq} ball={ball} />
      ))}
    </div>
  )
}
