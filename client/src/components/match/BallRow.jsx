const getBallPill = (ball) => {
  switch (ball.outcomeType) {
    case 'wicket':
      return { label: 'W', style: 'bg-danger-dim text-danger border-danger/40' }
    case 'six':
      return { label: '6', style: 'bg-accent text-bg border-accent' }
    case 'four':
      return { label: '4', style: 'bg-accent-dim text-accent border-accent/40' }
    case 'wide':
      return { label: 'WD', style: 'bg-warning-dim text-warning border-warning/30' }
    case 'noball':
      return { label: 'NB', style: 'bg-warning-dim text-warning border-warning/30' }
    case 'bye':
      return { label: `${ball.runsExtra}B`, style: 'bg-elevated text-text border-border' }
    case 'legbye':
      return { label: `${ball.runsExtra}LB`, style: 'bg-elevated text-text border-border' }
    default:
      return {
        label: String(ball.totalRuns ?? 0),
        style: 'bg-elevated text-text border-border',
      }
  }
}

export const BallRow = ({ ball }) => {
  const pill = getBallPill(ball)

  return (
    <div className="flex items-start gap-3 rounded-lg border border-border bg-elevated/50 px-3 py-2.5 transition-colors hover:bg-elevated">
      <div className="w-10 shrink-0 pt-0.5 text-xs font-semibold text-muted tabular-nums">
        {ball.overLabel}
      </div>

      <span
        className={`flex h-7 min-w-7 shrink-0 items-center justify-center rounded-md border px-1.5 text-xs font-bold ${pill.style}`}
      >
        {pill.label}
      </span>

      <div className="min-w-0 flex-1">
        <p className="text-[13px] leading-snug text-text">{ball.commentary}</p>
        {ball.aiCommentary && (
          <p className="mt-1 rounded border border-accent/20 bg-accent-dim/40 px-2 py-1 text-[11px] leading-snug text-accent">
            AI: {ball.aiCommentary}
            {ball.aiCommentarySource === 'fallback' ? ' (fallback)' : ''}
          </p>
        )}
        <p className="mt-1 text-[11px] text-muted">
          Seq #{ball.seq} · Innings {ball.innings}
          {!ball.isLegal ? ' · Illegal delivery (re-bowled)' : ''}
        </p>
      </div>
    </div>
  )
}
