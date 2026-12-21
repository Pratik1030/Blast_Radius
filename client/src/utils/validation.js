import { parseGitHubRepoUrl } from './githubUrl.js'

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const HEX_SHA_REGEX = /^[a-f0-9]{7,64}$/i

export const validateLoginForm = ({ email, password }) => {
  const errors = {}
  const trimmedEmail = String(email || '').trim()

  if (!trimmedEmail) {
    errors.email = 'Email is required.'
  } else if (!EMAIL_REGEX.test(trimmedEmail)) {
    errors.email = 'Please provide a valid email address.'
  }

  if (!password) {
    errors.password = 'Password is required.'
  } else if (password.length < 8) {
    errors.password = 'Password must be at least 8 characters long.'
  } else if (password.length > 15) {
    errors.password = 'Password must be at most 15 characters long.'
  }

  return errors
}

export const validateRegisterForm = ({
  name,
  email,
  password,
  organizationName,
}) => {
  const errors = validateLoginForm({ email, password })
  const trimmedName = String(name || '').trim()
  const trimmedOrg = String(organizationName || '').trim()

  if (!trimmedName) {
    errors.name = 'Name is required.'
  } else if (trimmedName.length < 3) {
    errors.name = 'Name must be at least 3 characters long.'
  } else if (trimmedName.length > 100) {
    errors.name = 'Name must be less than 100 characters long.'
  }

  if (!trimmedOrg) {
    errors.organizationName = 'Organization name is required.'
  } else if (trimmedOrg.length < 3) {
    errors.organizationName = 'Organization name must be at least 3 characters long.'
  } else if (trimmedOrg.length > 100) {
    errors.organizationName = 'Organization name must be less than 100 characters long.'
  }

  if (String(email || '').trim().length > 254) {
    errors.email = 'Email must be less than 254 characters long.'
  }

  return errors
}

export const validateRepoForm = ({ repoUrl, defaultBranch }) => {
  const errors = {}
  const parsed = parseGitHubRepoUrl(repoUrl)

  if (parsed.error) {
    errors.repoUrl = parsed.error
  }

  const branch = String(defaultBranch || '').trim()
  if (branch.length > 255) {
    errors.defaultBranch = 'Branch name must be 255 characters or fewer.'
  }

  return { errors, parsed }
}

export const validateScanForm = ({ ref, commitSha }) => {
  const errors = {}
  const trimmedRef = String(ref || '').trim()
  const trimmedSha = String(commitSha || '').trim()

  if (trimmedRef.length > 255) {
    errors.ref = 'Branch or tag ref must be 255 characters or fewer.'
  }

  if (trimmedSha && !HEX_SHA_REGEX.test(trimmedSha)) {
    errors.commitSha = 'Commit SHA must be 7 to 64 hexadecimal characters.'
  }

  return errors
}

export const mapFieldErrors = (details) => {
  if (!Array.isArray(details)) return {}
  const result = {}
  for (const item of details) {
    if (item?.field && item?.message && !result[item.field]) {
      result[item.field] = item.message
    }
  }
  return result
}
