import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  GitBranch,
  GitFork,
  Play,
  Plus,
} from 'lucide-react'
import { useCreateJob } from '../hooks/useJobs.js'
import { useRepos } from '../hooks/useRepos.js'
import { formatDateTime } from '../utils/formatters.js'
import { AddRepoModal } from '../components/repos/AddRepoModal.jsx'
import { VisibilityBadge } from '../components/ui/Badge.jsx'
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
} from '../components/ui/StateViews.jsx'

const PAGE_LIMIT = 20

export function RepositoriesPage() {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [showAddModal, setShowAddModal] = useState(false)
  const [scanningRepoId, setScanningRepoId] = useState(null)
  const [actionError, setActionError] = useState(null)

  const reposQuery = useRepos({ page, limit: PAGE_LIMIT })
  const createJobMutation = useCreateJob()

  const repos = reposQuery.data?.repos ?? []
  const pagination = reposQuery.data?.pagination ?? {
    page: 1,
    limit: PAGE_LIMIT,
    total: 0,
    pages: 0,
  }
  const totalPages = Math.max(1, pagination.pages || 0)

  const handleStartScan = async (repo) => {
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

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-header-title">Repositories</h1>
          <p className="page-header-subtitle">
            Manage public GitHub repositories registered for dependency analysis.
          </p>
        </div>
        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowAddModal(true)}
          >
            <Plus size={15} />
            <span>Add Repository</span>
          </button>
        </div>
      </div>

      {reposQuery.error ? <ErrorBanner error={reposQuery.error} /> : null}
      {actionError ? <ErrorBanner error={actionError} /> : null}

      <section className="card">
        <div className="card-header">
          <div>
            <h2 className="card-title">Connected Repositories</h2>
            <p className="card-subtitle">
              {pagination.total}{' '}
              {pagination.total === 1 ? 'repository' : 'repositories'} total
            </p>
          </div>
        </div>

        {reposQuery.isLoading ? (
          <LoadingState message="Loading repositories..." />
        ) : repos.length === 0 ? (
          <EmptyState
            icon={<GitFork size={20} />}
            title="No repositories connected"
            description="Register a public GitHub repository URL to start discovering services and calculating blast radius."
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setShowAddModal(true)}
              >
                <Plus size={15} />
                <span>Add Repository</span>
              </button>
            }
          />
        ) : (
          <>
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Repository</th>
                    <th>Default Branch</th>
                    <th>Visibility</th>
                    <th>Status</th>
                    <th>Updated</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {repos.map((repo) => (
                    <tr key={repo._id}>
                      <td>
                        <Link
                          to={`/repos/${repo._id}`}
                          className="mono"
                          style={{ fontWeight: 600 }}
                        >
                          {repo.owner}/{repo.name}
                        </Link>
                      </td>
                      <td>
                        <span className="inline-flex-gap mono text-secondary" style={{ gap: 5 }}>
                          <GitBranch size={13} />
                          {repo.defaultBranch || 'main'}
                        </span>
                      </td>
                      <td>
                        <VisibilityBadge visibility={repo.visibility} />
                      </td>
                      <td>
                        <span
                          className={`badge ${
                            repo.status === 'active'
                              ? 'badge-success'
                              : 'badge-neutral'
                          }`}
                        >
                          {repo.status || 'unknown'}
                        </span>
                      </td>
                      <td className="text-secondary">
                        {formatDateTime(repo.updatedAt)}
                      </td>
                      <td>
                        <div
                          className="inline-flex-gap"
                          style={{ justifyContent: 'flex-end', width: '100%' }}
                        >
                          <Link
                            to={`/repos/${repo._id}`}
                            className="btn btn-ghost btn-sm"
                          >
                            Details
                          </Link>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            onClick={() => handleStartScan(repo)}
                            disabled={Boolean(scanningRepoId)}
                          >
                            <Play size={12} />
                            <span>
                              {scanningRepoId === repo._id
                                ? 'Starting...'
                                : 'Start Scan'}
                            </span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {pagination.pages > 1 ? (
              <div className="pagination">
                <span>
                  Page {pagination.page} of {totalPages} ({pagination.total} total)
                </span>
                <div className="pagination-controls">
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={page <= 1 || reposQuery.isFetching}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    <ChevronLeft size={14} />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={page >= totalPages || reposQuery.isFetching}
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

      {showAddModal ? (
        <AddRepoModal
          onClose={() => setShowAddModal(false)}
          onCreated={() => setPage(1)}
        />
      ) : null}
    </div>
  )
}
