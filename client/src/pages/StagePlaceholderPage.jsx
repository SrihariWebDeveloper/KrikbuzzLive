import { Link } from 'react-router-dom'
import { Button } from '../components/common/Button'
import { EmptyState } from '../components/common/Feedback'

export const StagePlaceholderPage = ({ icon, title, stage, description }) => {
  return (
    <div className="mx-auto max-w-2xl py-8">
      <h1 className="text-2xl font-bold tracking-tight text-text mb-1">{title}</h1>
      <p className="text-sm text-muted mb-6">Scheduled for {stage}.</p>

      <EmptyState
        icon={icon}
        title={`${title} is coming in ${stage}`}
        description={description}
        action={
          <Link to="/match/demo">
            <Button variant="secondary" size="sm">
              Back to Match Centre
            </Button>
          </Link>
        }
      />
    </div>
  )
}
