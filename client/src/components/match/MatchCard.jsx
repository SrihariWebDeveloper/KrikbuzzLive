import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { StatusBadge } from '../common/StatusBadge'

export const MatchCard = ({
  id = 'demo',
  title,
  format = 'T20',
  venue,
  status = 'UPCOMING',
  teamA,
  teamB,
  summary,
}) => {
  return (
    <Link
      to={`/match/${id}`}
      className="group block rounded-xl border border-border bg-surface p-4 transition-colors hover:border-accent/50"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
          {format} {venue ? `· ${venue}` : ''}
        </span>
        <StatusBadge status={status} />
      </div>

      <h3 className="text-base font-bold text-text group-hover:text-accent transition-colors">
        {title || `${teamA} vs ${teamB}`}
      </h3>

      {summary && <p className="mt-2 text-xs text-muted leading-relaxed">{summary}</p>}

      <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-xs font-medium text-accent">
        <span>Open Match Centre</span>
        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
      </div>
    </Link>
  )
}
