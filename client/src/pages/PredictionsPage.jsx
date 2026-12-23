import { Link } from 'react-router-dom'
import { Button } from '../components/common/Button'
import { PredictionPanel } from '../components/predictions/PredictionPanel'

export const PredictionsPage = () => {
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-text">Over Predictions</h1>
          <p className="mt-0.5 text-sm text-muted">
            One prediction per over. Locked as soon as the over starts.
          </p>
        </div>
        <Link to="/match/demo">
          <Button variant="secondary" size="sm">
            Match Centre
          </Button>
        </Link>
      </header>

      <PredictionPanel matchId="demo" />
    </div>
  )
}
