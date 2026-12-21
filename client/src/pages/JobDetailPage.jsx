import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { RotateCcw } from 'lucide-react'
import { useCreateJob, useJob } from '../hooks/useJobs.js'
import { useRepo } from '../hooks/useRepos.js'
import { isActiveJobStatus } from '../utils/constants.js'
import {
  formatDateTime,
  formatDuration,
  formatShortId,
} from '../utils/formatters.js'
import { ImpactAnalysisView } from '../components/impact/ImpactAnalysisView.jsx'
import { JobStatusBadge } from '../components/ui/Badge.jsx'
import { ProgressBar } from '../components/ui/ProgressBar.jsx'
import {
  ErrorBanner,
  LoadingState,
} from '../components/ui/StateViews.jsx'

export function JobDetailPage() {
  const { jobId } = useParams()
  const navigate = useNavigate()
  const jobQuery = useJob(jobId)
  const job = jobQuery.data
  const repoQuery = useRepo(job?.repoId)
  const repo = repoQuery.data
  const createJobMutation = useCreateJob()
  const [retryError, setRetryError] = useState(null)

  const handleRerunScan = async () => {
    if (!job?.repoId || createJobMutation.isPending) return
    setRetryError(null)
    try {
      const nextJob = await createJobMutation.mutateAsync({
        repoId: job.repoId,
        ref: job.ref || repo?.defaultBranch || undefined,
      })
      navigate(`/jobs/${nextJob._id}`)
    } catch (error) {
      setRetryError(error)
    }
  }

  if (jobQuery.isLoading) {
    return <LoadingState message="Loading scan job..." />
  }

  if (jobQuery.error) {
    return (
      <div className="stack-md">
        <div className="breadcrumbs">
          <Link to="/repos">Repositories</Link>
          <span>/</span>
          <span>Scan Error</span>
        </div>
        <ErrorBanner error={jobQuery.error} />
        <div>
          <Link to="/dashboard" className="btn btn-secondary">
            Back to Dashboard
          </Link>
        </div>
      </div>
    )
  }

  const isActive = isActiveJobStatus(job.status)
  const isCompleted = job.status === 'completed'
  const isFailed = job.status === 'failed'
  const isCancelled = job.status === 'cancelled'

  return (
    <div className="stack-lg">
      <div>
        <div className="breadcrumbs">
          <Link to="/repos">Repositories</Link>
          <span>/</span>
          {repo ? (
            <Link to={`/repos/${repo._id}`} className="mono">
              {repo.owner}/{repo.name}
            </Link>
          ) : (
            <Link to={`/repos/${job.repoId}`} className="mono">
              {formatShortId(job.repoId)}
            </Link>
          )}
          <span>/</span>
          <span className="mono">Scan {formatShortId(job._id)}</span>
        </div>

        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <div className="inline-flex-gap" style={{ gap: 10, flexWrap: 'wrap' }}>
              <h1 className="page-header-title">Scan &amp; Impact Report</h1>
              <JobStatusBadge status={job.status} />
              {isActive ? (
                <span className="poll-indicator">
                  <span className="poll-dot" aria-hidden="true" />
                  <span>Polling every 2.5s</span>
                </span>
              ) : null}
            </div>
            <p className="page-header-subtitle mono">{job._id}</p>
          </div>

          <div className="page-header-actions">
            {repo ? (
              <Link to={`/repos/${repo._id}`} className="btn btn-secondary">
                Back to Repository
              </Link>
            ) : null}
            {!isActive ? (
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleRerunScan}
                disabled={createJobMutation.isPending}
              >
                <RotateCcw size={14} />
                <span>
                  {createJobMutation.isPending
                    ? 'Starting...'
                    : isFailed
                      ? 'Retry Scan'
                      : 'Re-run Scan'}
                </span>
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {retryError ? <ErrorBanner error={retryError} /> : null}

      <section className="card">
        <div className="card-body stack-md">
          <ProgressBar job={job} showStages />

          <div className="meta-grid" style={{ paddingTop: 8, borderTop: '1px solid var(--border-subtle)' }}>
            <div className="meta-item">
              <span className="meta-label">Job Type</span>
              <span className="meta-value mono">{job.type}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Ref</span>
              <span className="meta-value mono">
                {job.ref || repo?.defaultBranch || 'default'}
              </span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Commit SHA</span>
              <span className="meta-value mono">{job.commitSha || '—'}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Attempt</span>
              <span className="meta-value mono">{job.attempt ?? 0}</span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Started</span>
              <span className="meta-value text-secondary">
                {formatDateTime(job.startedAt)}
              </span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Completed</span>
              <span className="meta-value text-secondary">
                {formatDateTime(job.completedAt)}
              </span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Duration</span>
              <span className="meta-value mono">
                {formatDuration(job.startedAt, job.completedAt)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {isActive ? (
        <ErrorBanner
          variant="info"
          message="This job is running on the backend worker. Progress updates automatically from the API every 2.5 seconds and stops once the job finishes."
        />
      ) : null}

      {isFailed ? (
        <ErrorBanner
          variant="error"
          message={job.error || 'The ingestion job failed without an error message.'}
        />
      ) : null}

      {isCancelled ? (
        <ErrorBanner
          variant="warning"
          message="This scan job was cancelled before completion. Start a new scan to analyze the repository."
        />
      ) : null}

      {isCompleted ? (
        <ImpactAnalysisView
          key={job._id}
          impactAnalysis={job.impactAnalysis}
        />
      ) : null}
    </div>
  )
}
