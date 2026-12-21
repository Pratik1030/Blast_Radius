import { useState } from 'react'
import { useCreateRepo } from '../../hooks/useRepos.js'
import { parseGitHubRepoUrl } from '../../utils/githubUrl.js'
import { validateRepoForm } from '../../utils/validation.js'
import { Modal } from '../ui/Modal.jsx'
import { ErrorBanner } from '../ui/StateViews.jsx'

export function AddRepoModal({ onClose, onCreated }) {
  const createRepoMutation = useCreateRepo()
  const [repoUrl, setRepoUrl] = useState('')
  const [defaultBranch, setDefaultBranch] = useState('main')
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitError, setSubmitError] = useState(null)

  const preview = repoUrl.trim() ? parseGitHubRepoUrl(repoUrl) : null

  const handleSubmit = async (event) => {
    event.preventDefault()
    if (createRepoMutation.isPending) return

    const { errors, parsed } = validateRepoForm({ repoUrl, defaultBranch })
    setFieldErrors(errors)
    setSubmitError(null)

    if (Object.keys(errors).length > 0) return

    try {
      const repo = await createRepoMutation.mutateAsync({
        owner: parsed.owner,
        name: parsed.name,
        cloneUrl: parsed.cloneUrl,
        defaultBranch: defaultBranch.trim() || undefined,
      })
      onCreated?.(repo)
      onClose?.()
    } catch (error) {
      setSubmitError(error)
      if (error.fieldErrors && Object.keys(error.fieldErrors).length > 0) {
        setFieldErrors((prev) => ({
          ...prev,
          repoUrl: error.fieldErrors.cloneUrl || error.fieldErrors.owner || error.fieldErrors.name,
          defaultBranch: error.fieldErrors.defaultBranch,
        }))
      }
    }
  }

  return (
    <Modal
      title="Add Public GitHub Repository"
      onClose={onClose}
      footer={
        <>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={createRepoMutation.isPending}
          >
            Cancel
          </button>
          <button
            type="submit"
            form="add-repo-form"
            className="btn btn-primary"
            disabled={createRepoMutation.isPending}
          >
            {createRepoMutation.isPending ? 'Adding...' : 'Add Repository'}
          </button>
        </>
      }
    >
      <form id="add-repo-form" className="stack-md" onSubmit={handleSubmit} noValidate>
        {submitError ? <ErrorBanner error={submitError} /> : null}

        <div className="form-group">
          <label htmlFor="repo-url" className="form-label">
            GitHub Repository URL
          </label>
          <input
            id="repo-url"
            type="url"
            className={`form-input${fieldErrors.repoUrl ? ' invalid' : ''}`}
            placeholder="https://github.com/owner/repository"
            value={repoUrl}
            onChange={(event) => {
              setRepoUrl(event.target.value)
              if (fieldErrors.repoUrl) {
                setFieldErrors((prev) => ({ ...prev, repoUrl: undefined }))
              }
            }}
            autoFocus
            disabled={createRepoMutation.isPending}
          />
          {fieldErrors.repoUrl ? (
            <span className="form-error">{fieldErrors.repoUrl}</span>
          ) : (
            <span className="form-hint">
              Only public GitHub repositories are supported for archive ingestion.
              The repository is registered with <code className="mono">visibility: &quot;public&quot;</code>.
            </span>
          )}
        </div>

        {preview && !preview.error ? (
          <div className="form-preview">
            <div>
              Owner: <strong className="mono">{preview.owner}</strong>
            </div>
            <div>
              Repository: <strong className="mono">{preview.name}</strong>
            </div>
            <div>
              Clone URL: <strong className="mono">{preview.cloneUrl}</strong>
            </div>
          </div>
        ) : null}

        <div className="form-group">
          <label htmlFor="repo-branch" className="form-label">
            <span>Default Branch</span>
            <span className="form-label-optional">Optional</span>
          </label>
          <input
            id="repo-branch"
            type="text"
            className={`form-input${fieldErrors.defaultBranch ? ' invalid' : ''}`}
            placeholder="main"
            value={defaultBranch}
            onChange={(event) => {
              setDefaultBranch(event.target.value)
              if (fieldErrors.defaultBranch) {
                setFieldErrors((prev) => ({ ...prev, defaultBranch: undefined }))
              }
            }}
            disabled={createRepoMutation.isPending}
          />
          {fieldErrors.defaultBranch ? (
            <span className="form-error">{fieldErrors.defaultBranch}</span>
          ) : null}
        </div>
      </form>
    </Modal>
  )
}
