import { execSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

function run(command, options = {}) {
  execSync(command, { stdio: 'inherit', ...options })
}

const remote = execSync('git remote get-url origin', { encoding: 'utf8' }).trim()
const match = remote.match(/github\.com[/:]([^/]+)\/([^/.]+)(\.git)?$/)
if (!match) {
  console.error(`Could not parse GitHub repo from remote: ${remote}`)
  process.exit(1)
}

const owner = match[1]
const repo = match[2]
const repository = `${owner}/${repo}`

console.log(`Building ${repository} for GitHub Pages…`)

run('npm run build', {
  env: {
    ...process.env,
    GITHUB_ACTIONS: 'true',
    GITHUB_REPOSITORY: repository,
  },
})

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'nwv-pages-'))
fs.cpSync('dist', temp, { recursive: true })
fs.writeFileSync(path.join(temp, '.nojekyll'), '')

const git = (args) => run(`git ${args}`, { cwd: temp })
git('init -b gh-pages')
git('add -A')
git('-c user.name="github-pages" -c user.email="github-pages@users.noreply.github.com" commit -m "Deploy to GitHub Pages"')
git(`remote add origin ${remote}`)
git('push origin gh-pages --force')

fs.rmSync(temp, { recursive: true, force: true })
console.log('Deployed. GitHub Pages will publish the new build shortly.')
