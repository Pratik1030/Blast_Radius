import apiClient from './client.js'

export const createJobRequest = ({ repoId, ref, commitSha }) => {
  // Always create "ingestion" jobs; backend worker only claims type === "ingestion".
  const payload = {
    type: 'ingestion',
  }

  const trimmedRef = String(ref || '').trim()
  if (trimmedRef) {
    payload.ref = trimmedRef
  }

  const trimmedSha = String(commitSha || '').trim()
  if (trimmedSha) {
    payload.commitSha = trimmedSha
  }

  return apiClient.post(`/repos/${repoId}/jobs`, payload)
}

export const listRepoJobsRequest = ({ repoId, page = 1, limit = 10 }) =>
  apiClient.get(`/repos/${repoId}/jobs`, { params: { page, limit } })

export const getJobRequest = (jobId) => apiClient.get(`/jobs/${jobId}`)
