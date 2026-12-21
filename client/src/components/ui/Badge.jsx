import {
  CheckCircle2,
  Clock,
  Globe,
  Loader2,
  Lock,
  MinusCircle,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from 'lucide-react'
import { getJobStatusMeta, getRiskMeta } from '../../utils/formatters.js'

export function JobStatusBadge({ status }) {
  const key = String(status || '').toLowerCase()
  const meta = getJobStatusMeta(status)

  const iconMap = {
    queued: <Clock size={12} />,
    running: <Loader2 size={12} className="spinner" />,
    completed: <CheckCircle2 size={12} />,
    failed: <XCircle size={12} />,
    cancelled: <MinusCircle size={12} />,
  }

  return (
    <span className={`badge ${meta.className}`}>
      {iconMap[key] || null}
      <span>{meta.label}</span>
    </span>
  )
}

export function RiskBadge({ level, score }) {
  const meta = getRiskMeta(level)
  return (
    <span className={`badge ${meta.className}`}>
      <span>{meta.label}</span>
      {typeof score === 'number' ? (
        <span className="mono">{score}</span>
      ) : null}
    </span>
  )
}

export function VisibilityBadge({ visibility }) {
  const key = String(visibility || '').toLowerCase()
  const isPublic = key === 'public'
  return (
    <span className={`badge ${isPublic ? 'badge-info' : 'badge-neutral'}`}>
      {isPublic ? <Globe size={11} /> : <Lock size={11} />}
      <span>{key || 'unknown'}</span>
    </span>
  )
}

export function TestCoverageBadge({ hasTests }) {
  if (hasTests === true) {
    return (
      <span className="badge badge-success">
        <ShieldCheck size={12} />
        <span>Tests found</span>
      </span>
    )
  }
  return (
    <span className="badge badge-warning">
      <ShieldAlert size={12} />
      <span>No tests detected</span>
    </span>
  )
}
