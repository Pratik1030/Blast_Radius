export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api/v1'

export const POLL_INTERVAL_MS = 2500

export const TOKEN_STORAGE_KEY = 'br_auth_token'
export const USER_STORAGE_KEY = 'br_auth_user'

export const TERMINAL_JOB_STATUSES = new Set([
  'completed',
  'failed',
  'cancelled',
])

export const ACTIVE_JOB_STATUSES = new Set(['queued', 'running'])

export const isTerminalJobStatus = (status) =>
  TERMINAL_JOB_STATUSES.has(String(status || '').toLowerCase())

export const isActiveJobStatus = (status) =>
  ACTIVE_JOB_STATUSES.has(String(status || '').toLowerCase())

export const RISK_ORDER = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4,
}

export const RISK_COLORS = {
  low: '#22c55e',
  medium: '#f5b942',
  high: '#f97316',
  critical: '#ef4444',
}

export const INGESTION_STAGES = [
  { threshold: 10, label: 'Queued & claimed' },
  { threshold: 25, label: 'Downloading archive' },
  { threshold: 50, label: 'Analyzing source code' },
  { threshold: 70, label: 'Computing graph & impact' },
  { threshold: 100, label: 'Completed' },
]
