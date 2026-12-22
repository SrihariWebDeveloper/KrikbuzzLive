import { StatusBadge } from '../common/StatusBadge'

export const Scoreboard = ({
  teamName = 'Krikbuzz Demo Match',
  opponentName = '',
  runs = 0,
  wickets = 0,
  overs = '0.0',
  legalBalls = 0,
  runRate = 0,
  currentInnings = 1,
  extras = 0,
  targetRuns = null,
  lastSeq = 0,
  status = 'UPCOMING',
  winner = null,
  inningsBreakdown = [],
  subtitle = '',
}) => {
  return (
    <section
      aria-label="Live scoreboard"
      className="rounded-xl border border-border bg-surface p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-muted">
            {opponentName ? `${teamName} vs ${opponentName}` : teamName}
            <span className="ml-2 text-accent">· Innings {currentInnings}</span>
          </p>
          <div className="mt-2 flex flex-wrap items-baseline gap-3">
            <span className="text-3xl sm:text-4xl font-bold tracking-tight text-text tabular-nums">
              {runs}/{wickets}
            </span>
            <span className="text-sm font-medium text-muted tabular-nums">
              ({overs} ov)
            </span>
            {targetRuns !== null && (
              <span className="rounded-full border border-warning/30 bg-warning-dim px-2.5 py-0.5 text-[11px] font-semibold text-warning">
                Target {targetRuns}
              </span>
            )}
          </div>
          {winner && (
            <p className="mt-1.5 text-xs font-semibold text-accent">
              Result: {winner === 'Tie' ? 'Match tied' : `${winner} won`}
            </p>
          )}
        </div>

        <StatusBadge status={status} />
      </div>

      {/* Key derived stats */}
      <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 border-t border-border pt-4">
        <div className="rounded-lg bg-elevated px-3 py-2">
          <p className="text-[11px] uppercase tracking-wider text-muted">Run Rate</p>
          <p className="mt-0.5 text-sm font-semibold text-text tabular-nums">
            {Number(runRate || 0).toFixed(2)}
          </p>
        </div>
        <div className="rounded-lg bg-elevated px-3 py-2">
          <p className="text-[11px] uppercase tracking-wider text-muted">Legal Balls</p>
          <p className="mt-0.5 text-sm font-semibold text-text tabular-nums">
            {legalBalls}
          </p>
        </div>
        <div className="rounded-lg bg-elevated px-3 py-2">
          <p className="text-[11px] uppercase tracking-wider text-muted">Extras</p>
          <p className="mt-0.5 text-sm font-semibold text-text tabular-nums">
            {extras}
          </p>
        </div>
        <div className="rounded-lg bg-elevated px-3 py-2">
          <p className="text-[11px] uppercase tracking-wider text-muted">Latest Seq</p>
          <p className="mt-0.5 text-sm font-semibold text-accent tabular-nums">
            #{lastSeq}
          </p>
        </div>
      </div>

      {/* Innings breakdown */}
      {inningsBreakdown.length > 0 && (
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2">
          {inningsBreakdown.map((inn) => (
            <div
              key={inn.inningsNumber}
              className="flex items-center justify-between rounded-lg border border-border bg-bg/50 px-3 py-2 text-xs"
            >
              <span className="font-medium text-muted">
                Inn {inn.inningsNumber} · {inn.battingTeam}
              </span>
              <span className="font-semibold text-text tabular-nums">
                {inn.totalRuns}/{inn.wickets} ({inn.overs})
              </span>
            </div>
          ))}
        </div>
      )}

      {subtitle && <p className="mt-3 text-[11px] text-muted">{subtitle}</p>}
    </section>
  )
}
