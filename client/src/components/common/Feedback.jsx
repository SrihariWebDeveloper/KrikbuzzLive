import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'

export const Loader = ({ label = 'Loading...' }) => (
  <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted">
    <Loader2 className="h-4 w-4 animate-spin text-accent" />
    <span>{label}</span>
  </div>
)

export const EmptyState = ({ icon: Icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-surface/60 px-6 py-10 text-center">
    {Icon && (
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-elevated text-muted">
        <Icon className="h-5 w-5" />
      </div>
    )}
    <h3 className="text-sm font-semibold text-text">{title}</h3>
    {description && (
      <p className="mt-1 max-w-md text-xs leading-relaxed text-muted">{description}</p>
    )}
    {action && <div className="mt-4">{action}</div>}
  </div>
)

export const AlertBanner = ({ variant = 'error', message }) => {
  if (!message) return null
  const isError = variant === 'error'
  const Icon = isError ? AlertCircle : CheckCircle2

  return (
    <div
      role="alert"
      className={`flex items-start gap-2 rounded-lg border px-3.5 py-2.5 text-xs ${
        isError
          ? 'border-danger/30 bg-danger-dim text-danger'
          : 'border-accent/30 bg-accent-dim text-accent'
      }`}
    >
      <Icon className="h-4 w-4 shrink-0 mt-0.5" />
      <span>{message}</span>
    </div>
  )
}
