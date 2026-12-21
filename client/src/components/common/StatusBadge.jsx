export const StatusBadge = ({ status = 'LIVE', className = '' }) => {
  const key = status.toUpperCase()

  const styles = {
    LIVE: 'bg-accent-dim text-accent border-accent/25',
    UPCOMING: 'bg-warning-dim text-warning border-warning/25',
    COMPLETED: 'bg-elevated text-muted border-border',
    WICKET: 'bg-danger-dim text-danger border-danger/30',
    FOUR: 'bg-accent-dim text-accent border-accent/25',
    SIX: 'bg-accent text-bg border-accent',
  }

  const showDot = key === 'LIVE'

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide uppercase ${
        styles[key] || styles.COMPLETED
      } ${className}`}
    >
      {showDot && <span className="h-1.5 w-1.5 rounded-full bg-accent animate-pulse" />}
      {key}
    </span>
  )
}
