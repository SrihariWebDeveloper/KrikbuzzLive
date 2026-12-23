import { Link } from 'react-router-dom'
import { AskMatchPanel } from '../components/ai/AskMatchPanel'
import { Button } from '../components/common/Button'

export const AskAIPage = () => {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Ask Match AI</h1>
          <p className="mt-0.5 text-sm text-muted">
            Answers grounded strictly in stored match deliveries with safe fallback.
          </p>
        </div>
        <Link to="/match/demo">
          <Button variant="secondary" size="sm">
            Match Centre
          </Button>
        </Link>
      </header>

      <AskMatchPanel matchId="demo" />
    </div>
  )
}
