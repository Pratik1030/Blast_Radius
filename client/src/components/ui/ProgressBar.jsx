import { INGESTION_STAGES } from '../../utils/constants.js'
import { getJobStageLabel } from '../../utils/formatters.js'

export function ProgressBar({ job, showStages = false }) {
  const status = String(job?.status || 'queued').toLowerCase()
  const rawProgress = Number(job?.progress) || 0
  const progress = Math.max(0, Math.min(100, rawProgress))

  const fillModifier =
    status === 'completed'
      ? ' completed'
      : status === 'failed'
        ? ' failed'
        : status === 'cancelled'
          ? ' cancelled'
          : ''

  return (
    <div className="progress-wrap">
      <div className="progress-header">
        <span>{getJobStageLabel(job)}</span>
        <span className="progress-percent">{progress}%</span>
      </div>
      <div
        className="progress-track"
        role="progressbar"
        aria-valuenow={progress}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label="Scan progress"
      >
        <div
          className={`progress-fill${fillModifier}`}
          style={{ width: `${progress}%` }}
        />
      </div>
      {showStages ? (
        <div className="progress-stages">
          {INGESTION_STAGES.map((stage) => (
            <span
              key={stage.threshold}
              className={`progress-stage${
                progress >= stage.threshold ? ' done' : ''
              }`}
            >
              {stage.threshold}% · {stage.label}
            </span>
          ))}
        </div>
      ) : null}
    </div>
  )
}
