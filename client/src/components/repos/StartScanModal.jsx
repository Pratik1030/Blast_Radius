import { useState } from 'react'
import { useCreateJob } from '../../hooks/useJobs.js'
import { validateScanForm } from '../../utils/validation.js'
import { Modal } from '../ui/Modal.jsx'
import { ErrorBanner } from '../ui/StateViews.jsx'

export function StartScanModal({ repo, onClose, onCreated }) {
  const createJobMutation = useCreateJob()
  const [ref, setRef] = useState(repo?.defaultBranch || 'main')
  const [commitSha, setCommitSha] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState(null)

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (createJobMutation.isPending || !repo?._id) return

    const errors = validateScanForm({ ref, commitSha })
    setFieldErrors(errors)
    setSubmitError(null)
    if (Object.keys(errors).length > 0) return

    try {
      const job = await createJobMutation.mutateAsync({
        repoId: repo._id,
        ref: ref.trim() || undefined,
        commitSha: commitSha.trim() || undefined,
      })
      onCreated?.(job)
      onClose?.()
    } catch (error) {
      setSubmitError(error)
      if (error.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
        setFieldErrors(error.fieldErrors)
      }
    }
  }

  return (
    <Modal
      title={`Start Scan · ${repo?.owner}/${repo?.name}`}
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={createJobMutation.isPending}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="start-scan-form"
            className="btn btn-primary"
            disabled={createJobMutation.isPending}
          >
            {createJobMutation.isPending ? 'Queuing scan...' : 'Start Ingestion Scan'}
          </button>
        </>
      }
    >
      <form id="start-scan-form" className="stack-md" onSubmit={handleSubmit} noValidate>
        {submitError ? <ErrorBanner error={submitError} /> : null}

        <ErrorBanner variant="info" message="Creates a background ingestion job (type: ingestion) that downloads the repository archive, runs static AST analysis, builds the dependency graph, and computes impact scores." />

        <div className="form-group">
          <label htmlFor="scan-ref" className="form-label">
            <span>Branch or Tag (ref)</span>
            <span className="form-label-optional">Optional</span>
          </label>
          <input
            id="scan-ref"
            type="text"
            className={`form-input${fieldErrors.ref ? ' invalid' : ''}`}
            placeholder={repo?.defaultBranch || 'main'}
            value={ref}
            onChange={(event) => {
              setRef(event.target.value)
              if (fieldErrors.ref) {
                setFieldErrors((prev) => ({ ...prev, ref: undefined }))
              }
            }}
            disabled={createJobMutation.isPending}
          />
          {fieldErrors.ref ? (
            <span className="form-error">{fieldErrors.ref}</span>
          ) : (
            <span className="form-hint">
              Leave empty to use repository default branch (<code className="mono">{repo?.defaultBranch || 'main'}</code>).
            </span>
          )}
        </div>

        <div className="form-group">
          <label htmlFor="scan-sha" className="form-label">
            <span>Commit SHA</span>
            <span className="form-label-optional">Optional metadata</span>
          </label>
          <input
            id="scan-sha"
            type="text"
            className={`form-input mono${fieldErrors.commitSha ? ' invalid' : ''}`}
            placeholder="e.g. 2ac9c9d"
            value={commitSha}
            onChange={(event) => {
              setCommitSha(event.target.value)
              if (fieldErrors.commitSha) {
                setFieldErrors((prev) => ({ ...prev, commitSha: undefined }))
              }
            }}
            disabled={createJobMutation.isPending}
          />
          {fieldErrors.commitSha ? (
            <span className="form-error">{fieldErrors.commitSha}</span>
          ) : (
            <span className="form-hint">
              Note: the backend downloads by <code className="mono">ref</code> (default branch if omitted); commit SHA is recorded on the job.
            </span>
          )}
        </div>
      </form>
    </Modal>
  )
}
