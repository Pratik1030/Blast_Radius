import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  GitBranch,
  GitFork,
  Play,
  Plus,
  XCircle,
} from 'lucide-react'
import { useAuth } from '../context/useAuth.js'
import { useCreateJob, useDashboardActivity } from '../hooks/useJobs.js'
import { formatRelativeTime } from '../utils/formatters.js'
import { AddRepoModal } from '../components/repos/AddRepoModal.jsx'
import { JobStatusBadge, VisibilityBadge } from '../components/ui/Badge.jsx'
import { ProgressBar } from '../components/ui/ProgressBar.jsx'
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
} from '../components/ui/StateViews.jsx'

export function DashboardPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const createJobMutation = useCreateJob()
  const {
    reposQuery,
    repos,
    totalRepos,
    recentJobs,
    activeCount,
    completedCount,
    failedCount,
    jobsLoading,
    jobsError,
    isTruncated,
  } = useDashboardActivity()

  const [showAddRepo, setShowAddRepo] = useState(false)
  const [scanningRepoId, setScanningRepoId] = useState(null)
  const [actionError, setActionError] = useState(null)

  const handleQuickScan = async (repo) => {
    if (scanningRepoId) return
    setActionError(null)
    setScanningRepoId(repo._id)
    try {
      const job = await createJobMutation.mutateAsync({
        repoId: repo._id,
        ref: repo.defaultBranch || undefined,
      })
      navigate(`/jobs/${job._id}`)
    } catch (error) {
      setActionError(error)
    } finally {
      setScanningRepoId(null)
    }
  }

  const greetingName = user?.name ? `, ${user.name.split(/\s+/)[0]}` : ''

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-header-title">Welcome back{greetingName}</h1>
          <p className="page-header-subtitle">
            Monitor repository ingestion jobs and explore downstream service impact.
          </p>
        </div>
        <div className="page-header-actions">
          <Link to="/repos" className="btn btn-secondary">
            View Repositories
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowAddRepo(true)}
          >
            <Plus size={15} />
            <span>Add Repository</span>
          </button>
        </div>
      </div>

      {reposQuery.error ? <ErrorBanner error={reposQuery.error} /> : null}
      {jobsError ? <ErrorBanner error={jobsError} /> : null}
      {actionError ? <ErrorBanner error={actionError} /> : null}

      <div className="stats-grid" style={{ marginBottom: 0 }}>
        <div className="stat-card">
          <div className="stat-card-top">
            <span>Repositories</span>
            <span className="stat-icon stat-icon-blue">
              <GitFork size={16} />
            </span>
          </div>
          <div className="stat-value">
            {reposQuery.isLoading ? '—' : totalRepos}
          </div>
          <div className="stat-hint">Registered in your tenant</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <span>Active Scans</span>
            <span className="stat-icon stat-icon-cyan">
              <Activity size={16} />
            </span>
          </div>
          <div className="stat-value">
            {reposQuery.isLoading || jobsLoading ? '—' : activeCount}
          </div>
          <div className="stat-hint">Queued or running jobs</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <span>Completed Scans</span>
            <span className="stat-icon stat-icon-green">
              <CheckCircle2 size={16} />
            </span>
          </div>
          <div className="stat-value">
            {reposQuery.isLoading || jobsLoading ? '—' : completedCount}
          </div>
          <div className="stat-hint">Latest 10 jobs per repo</div>
        </div>

        <div className="stat-card">
          <div className="stat-card-top">
            <span>Failed Scans</span>
            <span className="stat-icon stat-icon-red">
              <XCircle size={16} />
            </span>
          </div>
          <div className="stat-value">
            {reposQuery.isLoading || jobsLoading ? '—' : failedCount}
          </div>
          <div className="stat-hint">Latest 10 jobs per repo</div>
        </div>
      </div>

      {isTruncated ? (
        <ErrorBanner
          variant="info"
          message="Scan metrics summarize the 50 most recently updated repositories (up to 10 recent jobs each), because the current API does not expose a global jobs endpoint."
        />
      ) : null}

      <div className="dashboard-grid">
        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Recent Repositories</h2>
              <p className="card-subtitle">Start a scan or open repository history</p>
            </div>
            <Link to="/repos" className="btn btn-ghost btn-sm">
              <span>All</span>
              <ArrowRight size={13} />
            </Link>
          </div>

          {reposQuery.isLoading ? (
            <LoadingState message="Loading repositories..." />
          ) : repos.length === 0 ? (
            <EmptyState
              icon={<GitFork size={20} />}
              title="No repositories yet"
              description="Add a public GitHub repository to run your first dependency and impact scan."
              action={
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => setShowAddRepo(true)}
                >
                  <Plus size={14} />
                  <span>Add Repository</span>
                </button>
              }
            />
          ) : (
            <div className="repo-list">
              {repos.slice(0, 6).map((repo) => (
                <div key={repo._id} className="repo-list-item">
                  <div className="repo-list-info">
                    <Link to={`/repos/${repo._id}`} className="repo-list-name mono">
                      {repo.owner}/{repo.name}
                    </Link>
                    <div className="repo-list-meta">
                      <span className="inline-flex-gap" style={{ gap: 4 }}>
                        <GitBranch size={12} />
                        <span className="mono">{repo.defaultBranch || 'main'}</span>
                      </span>
                      <VisibilityBadge visibility={repo.visibility} />
                      <span>Updated {formatRelativeTime(repo.updatedAt)}</span>
                    </div>
                  </div>
                  <div className="inline-flex-gap">
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => handleQuickScan(repo)}
                      disabled={Boolean(scanningRepoId)}
                    >
                      <Play size={12} />
                      <span>{scanningRepoId === repo._id ? 'Starting...' : 'Scan'}</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header">
            <div>
              <h2 className="card-title">Recent Scan Activity</h2>
              <p className="card-subtitle">
                Auto-refreshes while any scan is queued or running
              </p>
            </div>
            {activeCount > 0 ? (
              <span className="poll-indicator">
                <span className="poll-dot" aria-hidden="true" />
                <span>Live</span>
              </span>
            ) : null}
          </div>

          {reposQuery.isLoading || (repos.length > 0 && jobsLoading && recentJobs.length === 0) ? (
            <LoadingState message="Loading scan activity..." />
          ) : recentJobs.length === 0 ? (
            <EmptyState
              icon={<Activity size={20} />}
              title="No scans recorded yet"
              description="Once you start an ingestion scan on a repository, its progress and impact results will appear here."
            />
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Repository</th>
                    <th>Status</th>
                    <th>Progress</th>
                    <th>Started</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {recentJobs.map((job) => (
                    <tr key={job._id}>
                      <td>
                        {job.repo ? (
                          <Link to={`/repos/${job.repo._id}`} className="mono">
                            {job.repo.owner}/{job.repo.name}
                          </Link>
                        ) : (
                          <span className="mono text-secondary">{job.repoId}</span>
                        )}
                      </td>
                      <td>
                        <JobStatusBadge status={job.status} />
                      </td>
                      <td style={{ minWidth: 160 }}>
                        <ProgressBar job={job} />
                      </td>
                      <td className="text-secondary">
                        {formatRelativeTime(job.createdAt)}
                      </td>
                      <td>
                        <Link
                          to={`/jobs/${job._id}`}
                          className="btn btn-ghost btn-sm"
                        >
                          {job.status === 'completed' ? 'Impact' : 'View'}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>

      {showAddRepo ? (
        <AddRepoModal
          onClose={() => setShowAddRepo(false)}
          onCreated={(repo) => {
            if (repo?._id) navigate(`/repos/${repo._id}`)
          }}
        />
      ) : null}
    </div>
  )
}
