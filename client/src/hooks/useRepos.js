import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  createRepoRequest,
  getRepoRequest,
  listReposRequest,
} from '../api/repoApi.js'

export const repoKeys = {
  all: ['repos'],
  list: (page, limit) => ['repos', 'list', { page, limit }],
  detail: (repoId) => ['repos', 'detail', repoId],
}

export const useRepos = ({ page = 1, limit = 20 } = {}) =>
  useQuery({
    queryKey: repoKeys.list(page, limit),
    queryFn: () => listReposRequest({ page, limit }),
  })

export const useRepo = (repoId) =>
  useQuery({
    queryKey: repoKeys.detail(repoId),
    queryFn: () => getRepoRequest(repoId),
    enabled: Boolean(repoId),
  })

export const useCreateRepo = () => {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: createRepoRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: repoKeys.all })
    },
  })
}
