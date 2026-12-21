import axios from 'axios'
import { API_BASE_URL } from '../utils/constants.js'
import { mapFieldErrors } from '../utils/validation.js'
import { getStoredToken } from './tokenStore.js'

export class ApiError extends Error {
  constructor(message, { status = 0, details = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.details = details
    this.fieldErrors = mapFieldErrors(details)
  }
}

let unauthorizedHandler = null

export const setUnauthorizedHandler = (handler) => {
  unauthorizedHandler = handler
}

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const token = getStoredToken()
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

apiClient.interceptors.response.use(
  (response) => {
    const payload = response.data
    if (payload && typeof payload === 'object' && 'success' in payload) {
      if (!payload.success) {
        return Promise.reject(
          new ApiError(payload.error?.message || 'Request failed', {
            status: response.status,
            details: payload.error?.details || null,
          })
        )
      }
      return payload.data
    }
    return payload
  },
  (error) => {
    if (error instanceof ApiError) {
      return Promise.reject(error)
    }

    const status = error.response?.status || 0
    const requestUrl = String(error.config?.url || '')
    const isAuthEndpoint =
      requestUrl.includes('/auth/login') || requestUrl.includes('/auth/register')

    if (status === 401 && !isAuthEndpoint && unauthorizedHandler) {
      unauthorizedHandler()
    }

    const serverError = error.response?.data?.error
    let message = serverError?.message

    if (!message) {
      if (error.code === 'ECONNABORTED') {
        message = 'Request timed out. Please check that the API server is running.'
      } else if (!error.response) {
        message =
          'Unable to reach the API server. Make sure the backend is running on port 5000.'
      } else {
        message = `Request failed with status ${status}`
      }
    }

    return Promise.reject(
      new ApiError(message, {
        status,
        details: serverError?.details || null,
      })
    )
  }
)

export default apiClient
