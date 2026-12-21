import { useMemo } from 'react'
import {
  useMutation,
  useQueries,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  createJobRequest,
  getJobRequest,
  listRepoJobsRequest,
} from '../api/jobApi.js'
import {
  POLL_INTERVAL_MS,
  isActiveJobStatus,
  isTerminalJobStatus,
} from '../utils/constants.js'
import { useRepos } from './useRepos.js'

export const jobKeys = {
  all: ['jobs'],
  repoList: (repoId, page, limit) => ['jobs', 'repo', repoId, { page, limit }],
  detail: (jobId) => ['jobs', 'detail', jobId],
}

const listHasActiveJob = (jobs) =>
  Array.isArray(jobs) && jobs.some((job) => isActiveJobStatus(job?.status))

export const useRepoJobs = (repoId, { page = 1, limit = 10 } = {}) =>
  useQuery({
    queryKey: jobKeys.repoList(repoId, page, limit),
    queryFn: () => listRepoJobsRequest({ repoId, page, limit }),
    enabled: Boolean(repoId),
    refetchInterval: (query) => {
      if (query.state.error) return false
      return listHasActiveJob(query.state.data?.jobs) ? POLL_INTERVAL_MS : false
    },
  })

export const useJob = (jobId) =>
  useQuery({
    queryKey: jobKeys.detail(jobId),
    queryFn: () => getJobRequest(jobId),
    enabled: Boolean(jobId),
    refetchInterval: (query) => {
      if (query.state.error) return false
      const job = query.state.data
      if (!job) return false
      return isTerminalJobStatus(job.status) ? false : POLL_INTERVAL_MS
    },
  })

export const useCreateJob = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createJobRequest,
    onSuccess: (createdJob, variables) => {
      if (createdJob?._id) {
        queryClient.setQueryData(jobKeys.detail(createdJob._id), createdJob)
      }
      queryClient.invalidateQueries({
        queryKey: ['jobs', 'repo', variables.repoId],
      })
    },
  })
}

const DASHBOARD_REPO_LIMIT = 50
const DASHBOARD_JOBS_PER_REPO = 10

export const useDashboardActivity = () => {
  const reposQuery = useRepos({ page: 1, limit: DASHBOARD_REPO_LIMIT })
  const repos = useMemo(
    () => reposQuery.data?.repos ?? [],
    [reposQuery.data?.repos]
  )
  const totalRepos = reposQuery.data?.pagination?.total ?? 0

  const jobQueries = useQueries({
    queries: repos.map((repo) => ({
      queryKey: jobKeys.repoList(repo._id, 1, DASHBOARD_JOBS_PER_REPO),
      queryFn: () =>
        listRepoJobsRequest({
          repoId: repo._id,
          page: 1,
          limit: DASHBOARD_JOBS_PER_REPO,
        }),
      refetchInterval: (query) => {
        if (query.state.error) return false
        return listHasActiveJob(query.state.data?.jobs)
          ? POLL_INTERVAL_MS
          : false
      },
    })),
  })

  const aggregated = useMemo(() => {
    const repoMap = new Map(repos.map((repo) => [repo._id, repo]))
    const allJobs = []
    let activeCount = 0
    let completedCount = 0
    let failedCount = 0
    let jobsLoading = false
    let jobsError = null

    for (const query of jobQueries) {
      if (query.isLoading) jobsLoading = true
      if (query.error && !jobsError) jobsError = query.error
      const jobs = query.data?.jobs || []
      for (const job of jobs) {
        const status = String(job.status || '').toLowerCase()
        if (status === 'queued' || status === 'running') activeCount += 1
        else if (status === 'completed') completedCount += 1
        else if (status === 'failed') failedCount += 1

        allJobs.push({
          ...job,
          repo: repoMap.get(job.repoId) || null,
        })
      }
    }

    allJobs.sort(
      (a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
    )

    return {
      recentJobs: allJobs.slice(0, 10),
      totalSampledJobs: allJobs.length,
      activeCount,
      completedCount,
      failedCount,
      jobsLoading,
      jobsError,
      isTruncated: totalRepos > DASHBOARD_REPO_LIMIT,
    }
  }, [jobQueries, repos, totalRepos])

  return {
    reposQuery,
    repos,
    totalRepos,
    ...aggregated,
  }
}
