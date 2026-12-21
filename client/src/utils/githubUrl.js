const GITHUB_REPO_URL_REGEX =
  /^https:\/\/github\.com\/([A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?)\/([A-Za-z0-9._-]{1,100})(?:\.git)?\/?$/i

export const parseGitHubRepoUrl = (rawUrl) => {
  const trimmed = String(rawUrl || '').trim()

  if (!trimmed) {
    return { error: 'GitHub repository URL is required.' }
  }

  let parsed
  try {
    parsed = new URL(trimmed)
  } catch {
    return {
      error: 'Enter a valid HTTPS URL, e.g. https://github.com/owner/repo',
    }
  }

  if (parsed.protocol !== 'https:' || parsed.hostname !== 'github.com') {
    return { error: 'URL must start with https://github.com/' }
  }

  if (parsed.search || parsed.hash || parsed.username || parsed.password || parsed.port) {
    return {
      error: 'Remove query parameters, fragments, ports, or credentials from the URL.',
    }
  }

  const match = trimmed.match(GITHUB_REPO_URL_REGEX)
  if (!match) {
    return {
      error: 'Must match https://github.com/<owner>/<repository>',
    }
  }

  const owner = match[1]
  const name = match[2]

  if (name === '.' || name === '..') {
    return { error: 'Repository name is invalid.' }
  }

  return {
    owner,
    name,
    cloneUrl: `https://github.com/${owner}/${name}.git`,
    error: null,
  }
}
