import { StatusBadge } from '../common/StatusBadge'

export const Scoreboard = ({
  teamName = 'Awaiting match engine',
  opponentName = '',
  runs = null,
  wickets = null,
  overs = null,
  runRate = null,
  status = 'UPCOMING',
  subtitle = 'Live delivery data will connect in Day 2.',
}) => {
  const hasScore = runs !== null && wickets !== null

  return (
    <section
      aria-label="Live scoreboard"
      className="rounded-xl border border-border bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            {opponentName ? `${teamName} vs ${opponentName}` : teamName}
          </p>
          <div className="mt-2 flex items-baseline gap-3">
            <span className="text-3xl sm:text-4xl font-bold tracking-tight text-text">
              {hasScore ? `${runs}/${wickets}` : '— / —'}
            </span>
            <span className="text-sm font-medium text-muted">
              {overs !== null ? `(${overs} ov)` : '(0.0 ov)'}
            </span>
          </div>
        </div>

        <StatusBadge status={status} />
      </div>

      <div className="mt-5 grid grid-cols-2 sm:grid-cols-3 gap-3 border-t border-border pt-4">
        <div className="rounded-lg bg-elevated px-3 py-2">
          <p className="text-[11px] uppercase tracking-wider text-muted">Run Rate</p>
          <p className="mt-0.5 text-sm font-semibold text-text">
            {runRate !== null ? runRate.toFixed(2) : '0.00'}
          </p>
        </div>
        <div className="rounded-lg bg-elevated px-3 py-2">
          <p className="text-[11px] uppercase tracking-wider text-muted">Status</p>
          <p className="mt-0.5 text-sm font-semibold text-text capitalize">
            {status.toLowerCase()}
          </p>
        </div>
        <div className="col-span-2 sm:col-span-1 rounded-lg bg-elevated px-3 py-2">
          <p className="text-[11px] uppercase tracking-wider text-muted">Feed</p>
          <p className="mt-0.5 text-xs text-muted truncate">{subtitle}</p>
        </div>
      </div>
    </section>
  )
}
