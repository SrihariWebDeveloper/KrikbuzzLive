export const Input = ({
  label,
  id,
  error,
  type = 'text',
  className = '',
  ...props
}) => {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <label htmlFor={id} className="text-xs font-medium text-muted">
          {label}
        </label>
      )}
      <input
        id={id}
        type={type}
        className={`w-full rounded-lg border bg-elevated px-3.5 py-2.5 text-sm text-text placeholder:text-muted/60 focus:outline-none focus:ring-2 transition-colors ${
          error
            ? 'border-danger/60 focus:border-danger focus:ring-danger/30'
            : 'border-border focus:border-accent focus:ring-accent/30'
        } ${className}`}
        {...props}
      />
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  )
}
