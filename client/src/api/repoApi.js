import apiClient from './client.js'

export const listReposRequest = ({ page = 1, limit = 20 } = {}) =>
  apiClient.get('/repos', { params: { page, limit } })

export const getRepoRequest = (repoId) => apiClient.get(`/repos/${repoId}`)

export const createRepoRequest = ({ owner, name, cloneUrl, defaultBranch }) => {
  const payload = {
    owner,
    name,
    cloneUrl,
    // Backend ingestion downloads public GitHub archives without credentials.
    visibility: 'public',
  }

  const trimmedBranch = String(defaultBranch || '').trim()
  if (trimmedBranch) {
    payload.defaultBranch = trimmedBranch
  }

  return apiClient.post('/repos', payload)
}
