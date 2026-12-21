import { AlertCircle, Info, Loader2 } from 'lucide-react'

export function LoadingState({ message = 'Loading...' }) {
  return (
    <div className="state-box" role="status">
      <span className="state-icon" aria-hidden="true">
        <Loader2 size={20} className="spinner" />
      </span>
      <p className="state-description">{message}</p>
    </div>
  )
}

export function EmptyState({ icon, title, description, action }) {
  return (
    <div className="state-box">
      {icon ? (
        <span className="state-icon" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <h3 className="state-title">{title}</h3>
      {description ? <p className="state-description">{description}</p> : null}
      {action ? <div className="state-action">{action}</div> : null}
    </div>
  )
}

export function ErrorBanner({ error, message, variant = 'error', children }) {
  const displayMessage = message || error?.message || 'Something went wrong.'
  const details = Array.isArray(error?.details) ? error.details : null
  const Icon = variant === 'error' ? AlertCircle : Info

  return (
    <div className={`banner banner-${variant}`} role={variant === 'error' ? 'alert' : 'note'}>
      <Icon size={16} style={{ flexShrink: 0, marginTop: 2 }} />
      <div className="banner-content">
        <div>{displayMessage}</div>
        {details && details.length > 0 ? (
          <ul className="banner-details">
            {details.map((item, idx) => (
              <li key={`${item.field || 'detail'}-${idx}`}>
                {item.field ? <strong>{item.field}: </strong> : null}
                {item.message}
              </li>
            ))}
          </ul>
        ) : null}
        {children}
      </div>
    </div>
  )
}
