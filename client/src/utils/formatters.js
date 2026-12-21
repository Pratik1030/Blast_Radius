import { RISK_COLORS, RISK_ORDER } from './constants.js'

export const normalizeRiskLevel = (level) => {
  const normalized = String(level || '').trim().toLowerCase()
  return RISK_ORDER[normalized] ? normalized : 'low'
}

export const getRiskMeta = (level) => {
  const key = normalizeRiskLevel(level)
  const labels = {
    low: 'Low',
    medium: 'Medium',
    high: 'High',
    critical: 'Critical',
  }

  return {
    key,
    label: labels[key],
    color: RISK_COLORS[key],
    rank: RISK_ORDER[key],
    className: `badge-${key}`,
  }
}

export const getJobStatusMeta = (status) => {
  const key = String(status || 'unknown').toLowerCase()
  const map = {
    queued: { label: 'Queued', className: 'badge-warning' },
    running: { label: 'Running', className: 'badge-cyan' },
    completed: { label: 'Completed', className: 'badge-success' },
    failed: { label: 'Failed', className: 'badge-danger' },
    cancelled: { label: 'Cancelled', className: 'badge-neutral' },
  }

  return map[key] || { label: key, className: 'badge-neutral' }
}

export const getJobStageLabel = (job) => {
  if (!job) return 'Unknown'
  const status = String(job.status || '').toLowerCase()
  const progress = Number(job.progress) || 0

  if (status === 'completed') return 'Analysis complete and persisted'
  if (status === 'failed') return 'Scan failed'
  if (status === 'cancelled') return 'Scan cancelled'
  if (status === 'queued') return 'Waiting for background worker'

  if (progress >= 70) return 'Persisting dependency graph and impact results'
  if (progress >= 50) return 'Building dependency graph and scoring impact'
  if (progress >= 25) return 'Analyzing source files with static AST analyzers'
  return 'Downloading and extracting repository archive'
}

export const formatDateTime = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'

  return new Intl.DateTimeFormat(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date)
}

export const formatRelativeTime = (value) => {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'

  const diffSeconds = Math.round((Date.now() - date.getTime()) / 1000)
  if (diffSeconds < 10) return 'just now'
  if (diffSeconds < 60) return `${diffSeconds}s ago`
  const diffMinutes = Math.round(diffSeconds / 60)
  if (diffMinutes < 60) return `${diffMinutes}m ago`
  const diffHours = Math.round(diffMinutes / 60)
  if (diffHours < 24) return `${diffHours}h ago`
  const diffDays = Math.round(diffHours / 24)
  if (diffDays < 30) return `${diffDays}d ago`
  return date.toLocaleDateString()
}

export const formatDuration = (start, end) => {
  if (!start) return '—'
  const startMs = new Date(start).getTime()
  const endMs = end ? new Date(end).getTime() : Date.now()
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) return '—'

  const totalSeconds = Math.round((endMs - startMs) / 1000)
  if (totalSeconds < 60) return `${totalSeconds}s`
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${minutes}m ${seconds}s`
}

export const formatShortId = (id) => {
  const value = String(id || '')
  if (value.length <= 10) return value
  return `${value.slice(0, 8)}…`
}

export const getUserInitials = (name) => {
  const clean = String(name || '').trim()
  if (!clean) return 'U'
  const parts = clean.split(/\s+/).slice(0, 2)
  return parts.map((part) => part[0]?.toUpperCase() || '').join('') || 'U'
}

export const summarizeReport = (report) => {
  const impacted = Array.isArray(report?.impactedServices)
    ? report.impactedServices
    : []

  let maxScore = 0
  let maxRiskLevel = 'low'
  let maxRiskRank = 0
  let untestedCount = 0

  for (const item of impacted) {
    const score = Number(item?.risk?.score) || 0
    const meta = getRiskMeta(item?.risk?.riskLevel)

    if (score > maxScore) maxScore = score
    if (meta.rank > maxRiskRank) {
      maxRiskRank = meta.rank
      maxRiskLevel = meta.key
    }
    if (item?.risk?.factors?.hasTests === false) {
      untestedCount += 1
    }
  }

  return {
    totalImpacted:
      typeof report?.totalImpacted === 'number'
        ? report.totalImpacted
        : impacted.length,
    maxScore,
    maxRiskLevel: impacted.length > 0 ? maxRiskLevel : 'low',
    hasImpacted: impacted.length > 0,
    untestedCount,
  }
}

export const summarizeAllReports = (reports) => {
  if (!Array.isArray(reports)) {
    return {
      totalServices: 0,
      servicesWithImpact: 0,
      maxScore: 0,
      maxRiskLevel: 'low',
      untestedImpactedInstances: 0,
    }
  }

  let servicesWithImpact = 0
  let maxScore = 0
  let maxRiskLevel = 'low'
  let maxRiskRank = 0
  let untestedImpactedInstances = 0

  for (const report of reports) {
    const summary = summarizeReport(report)
    if (summary.totalImpacted > 0) servicesWithImpact += 1
    if (summary.maxScore > maxScore) maxScore = summary.maxScore
    if (summary.hasImpacted && RISK_ORDER[summary.maxRiskLevel] > maxRiskRank) {
      maxRiskRank = RISK_ORDER[summary.maxRiskLevel]
      maxRiskLevel = summary.maxRiskLevel
    }
    untestedImpactedInstances += summary.untestedCount
  }

  return {
    totalServices: reports.length,
    servicesWithImpact,
    maxScore,
    maxRiskLevel,
    untestedImpactedInstances,
  }
}
