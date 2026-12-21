export const Card = ({ children, className = '' }) => {
  return (
    <div
      className={`rounded-xl border border-border bg-surface p-4 sm:p-5 ${className}`}
    >
      {children}
    </div>
  )
}

export const SectionHeader = ({ title, subtitle, action }) => {
  return (
    <div className="flex items-start justify-between gap-3 mb-4">
      <div>
        <h2 className="text-sm font-semibold text-text">{title}</h2>
        {subtitle && <p className="text-xs text-muted mt-0.5">{subtitle}</p>}
      </div>
      {action && <div>{action}</div>}
    </div>
  )
}
