import apiClient from './client.js'

export const registerRequest = ({ name, email, password, organizationName }) =>
  apiClient.post('/auth/register', {
    name,
    email,
    password,
    organizationName,
  })

export const loginRequest = ({ email, password }) =>
  apiClient.post('/auth/login', {
    email,
    password,
  })

export const getMeRequest = () => apiClient.get('/auth/me')
