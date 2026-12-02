import fs from 'node:fs'
import path from 'node:path'

const file = process.argv[2]

if (!file) {
  console.error('Usage: npm run configure-google -- path/to/client_secret.json')
  process.exit(1)
}

const source = path.resolve(file)
if (!fs.existsSync(source)) {
  console.error(`File not found: ${source}`)
  process.exit(1)
}

let json
try {
  json = JSON.parse(fs.readFileSync(source, 'utf8'))
} catch (error) {
  console.error(`Invalid JSON: ${error.message}`)
  process.exit(1)
}

if (json.type === 'service_account') {
  console.error(
    'This is a service-account JSON. Use the OAuth client JSON (type "web") from Google Cloud Console.',
  )
  process.exit(1)
}

const section = json.web || json.installed || json
const clientId = section.client_id

if (!clientId) {
  console.error('No client_id found in the JSON.')
  process.exit(1)
}

const envPath = path.resolve('.env.local')
let contents = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : ''
const line = `VITE_GOOGLE_CLIENT_ID=${clientId}`

if (/^VITE_GOOGLE_CLIENT_ID=.*$/m.test(contents)) {
  contents = contents.replace(/^VITE_GOOGLE_CLIENT_ID=.*$/m, line)
} else {
  if (contents && !contents.endsWith('\n')) contents += '\n'
  contents += `${line}\n`
}

fs.writeFileSync(envPath, contents)
console.log(`Saved Client ID to ${envPath}`)
console.log('Restart the dev server (or rebuild) for it to take effect.')
