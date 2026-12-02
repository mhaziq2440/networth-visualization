import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig(() => {
  const repo = process.env.GITHUB_REPOSITORY?.split('/')[1]
  const isUserSite = repo?.endsWith('.github.io')
  const base = process.env.GITHUB_ACTIONS && repo && !isUserSite ? `/${repo}/` : '/'

  return {
    base,
    devtools: {
      // Remove this `apply` property to enable devtools for build as well
      apply: 'serve',
    },
  }
})
