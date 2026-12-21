import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  GitBranch,
  Play,
  SlidersHorizontal,
} from 'lucide-react'
import { useCreateJob, useRepoJobs } from '../hooks/useJobs.js'
import { useRepo } from '../hooks/useRepos.js'
import { isActiveJobStatus } from '../utils/constants.js'
import {
  formatDateTime,
  formatDuration,
  formatShortId,
} from '../utils/formatters.js'
import { StartScanModal } from '../components/repos/StartScanModal.jsx'
import { JobStatusBadge, VisibilityBadge } from '../components/ui/Badge.jsx'
import { ProgressBar } from '../components/ui/ProgressBar.jsx'
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
} from '../components/ui/StateViews.jsx'

const JOBS_PAGE_LIMIT = 10

export function RepoDetailPage() {
  const { repoId } = useParams()
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [showScanModal, setShowScanModal] = useState(false)
  const [actionError, setActionError] = useState(null)

  const repoQuery = useRepo(repoId)
  const jobsQuery = useRepoJobs(repoId, { page, limit: JOBS_PAGE_LIMIT })
  const createJobMutation = useCreateJob()

  const repo = repoQuery.data
  const jobs = jobsQuery.data?.jobs ?? []
  const pagination = jobsQuery.data?.pagination ?? {
    page: 1,
    limit: JOBS_PAGE_LIMIT,
    total: 0,
    totalPages: 0,
  }
  const totalPages = Math.max(1, pagination.totalPages || 0)
  const activeJob = jobs.find((job) => isActiveJobStatus(job.status))

  const handleQuickScan = async () => {
    if (!repo || createJobMutation.isPending) return
    setActionError(null)
    try {
      const job = await createJobMutation.mutateAsync({
        repoId: repo._id,
        ref: repo.defaultBranch || undefined,
      })
      navigate(`/jobs/${job._id}`)
    } catch (error) {
      setActionError(error)
    }
  }

  if (repoQuery.isLoading) {
    return <LoadingState message="Loading repository..." />
  }

  if (repoQuery.error) {
    return (
      <div className="stack-md">
        <div className="breadcrumbs">
          <Link to="/repos">Repositories</Link>
          <span>/</span>
          <span>Error</span>
        </div>
        <ErrorBanner error={repoQuery.error} />
        <div>
          <Link to="/repos" className="btn btn-secondary">
            Back to Repositories
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="stack-lg">
      <div>
        <div className="breadcrumbs">
          <Link to="/repos">Repositories</Link>
          <span>/</span>
          <span className="mono">
            {repo.owner}/{repo.name}
          </span>
        </div>

        <div className="page-header" style={{ marginBottom: 0 }}>
          <div>
            <h1 className="page-header-title mono">
              {repo.owner}/{repo.name}
            </h1>
            <p className="page-header-subtitle">
              Repository metadata and ingestion scan history.
            </p>
          </div>
          <div className="page-header-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setShowScanModal(true)}
              disabled={createJobMutation.isPending}
            >
              <SlidersHorizontal size={14} />
              <span>Custom Ref Scan</span>
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleQuickScan}
              disabled={createJobMutation.isPending}
            >
              <Play size={14} />
              <span>
                {createJobMutation.isPending ? 'Starting...' : 'Run Scan'}
              </span>
            </button>
          </div>
        </div>
      </div>

      {actionError ? <ErrorBanner error={actionError} /> : null}
      {jobsQuery.error ? <ErrorBanner error={jobsQuery.error} /> : null}

      <section className="card">
        <div className="card-body">
          <div className="meta-grid">
            <div className="meta-item">
              <span className="meta-label">Clone URL</span>
              <a
                href={repo.cloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="meta-value mono inline-flex-gap"
              >
                <span>{repo.cloneUrl}</span>
                <ExternalLink size={12} style={{ flexShrink: 0 }} />
              </a>
            </div>
            <div className="meta-item">
              <span className="meta-label">Default Branch</span>
              <span className="meta-value mono inline-flex-gap" style={{ gap: 5 }}>
                <GitBranch size={13} />
                {repo.defaultBranch || 'main'}
              </span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Visibility</span>
              <span className="meta-value">
                <VisibilityBadge visibility={repo.visibility} />
              </span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Status</span>
              <span className="meta-value">
                <span
                  className={`badge ${
                    repo.status === 'active' ? 'badge-success' : 'badge-neutral'
                  }`}
                >
                  {repo.status || 'unknown'}
                </span>
              </span>
            </div>
            <div className="meta-item">
              <span className="meta-label">Created</span>
              <span className="meta-value text-secondary">
                {formatDateTime(repo.createdAt)}
              </span>
            </div>
          </div>
        </div>
      </section>

      {activeJob ? (
        <section className="card-elevated">
          <div className="card-header">
            <div className="inline-flex-gap" style={{ gap: 10 }}>
              <JobStatusBadge status={activeJob.status} />
              <span style={{ fontWeight: 600 }}>Active scan in progress</span>
              <span className="poll-indicator">
                <span className="poll-dot" aria-hidden="true" />
                <span>Polling</span>
              </span>
            </div>
            <Link to={`/jobs/${activeJob._id}`} className="btn btn-primary btn-sm">
              Open Live Scan
            </Link>
          </div>
          <div className="card-body">
            <ProgressBar job={activeJob} showStages />
          </div>
        </section>
      ) : null}

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Scan Jobs</h2>
            <p className="card-subtitle">
              {pagination.total} {pagination.total === 1 ? 'job' : 'jobs'} total
            </p>
          </div>
        </div>

        {jobsQuery.isLoading ? (
          <LoadingState message="Loading scan history..." />
        ) : jobs.length === 0 ? (
          <EmptyState
            icon={<Activity size={20} />}
            title="No scans run yet"
            description="Start an ingestion scan to download the repository archive, analyze dependencies, and generate impact scores."
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleQuickScan}
                disabled={createJobMutation.isPending}
              >
                <Play size={14} />
                <span>Run First Scan</span>
              </button>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Job</th>
                    <th>Type</th>
                    <th>Ref</th>
                    <th>Status</th>
                    <th>Progress</th>
                    <th>Services</th>
                    <th>Duration</th>
                    <th>Created</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((job) => {
                    const serviceCount = Array.isArray(job.impactAnalysis)
                      ? job.impactAnalysis.length
                      : null

                    return (
                      <tr key={job._id}>
                        <td className="mono text-secondary" title={job._id}>
                          {formatShortId(job._id)}
                        </td>
                        <td>
                          <span className="badge badge-neutral">{job.type}</span>
                        </td>
                        <td className="mono text-secondary">
                          {job.ref || repo.defaultBranch || 'main'}
                        </td>
                        <td>
                          <JobStatusBadge status={job.status} />
                        </td>
                        <td style={{ minWidth: 160 }}>
                          <ProgressBar job={job} />
                        </td>
                        <td className="mono">
                          {serviceCount !== null ? serviceCount : '—'}
                        </td>
                        <td className="text-secondary">
                          {formatDuration(job.startedAt, job.completedAt)}
                        </td>
                        <td className="text-secondary">
                          {formatDateTime(job.createdAt)}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <Link
                            to={`/jobs/${job._id}`}
                            className="btn btn-secondary btn-sm"
                          >
                            {job.status === 'completed' ? 'View Impact' : 'Details'}
                          </Link>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {pagination.totalPages > 1 ? (
              <div className="pagination">
                <span>
                  Page {pagination.page} of {totalPages} ({pagination.total} total)
                </span>
                <div className="pagination-controls">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={page <= 1 || jobsQuery.isFetching}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    <ChevronLeft size={14} />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={page >= totalPages || jobsQuery.isFetching}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    <span>Next</span>
                    <ChevronRight size={14} />
                  </button>
                </div>
              </div>
            ) : null}
          </>
        )}
      </section>

      {showScanModal ? (
        <StartScanModal
          repo={repo}
          onClose={() => setShowScanModal(false)}
          onCreated={(job) => {
            if (job?._id) navigate(`/jobs/${job._id}`)
          }}
        />
      ) : null}
    </div>
  )
}
