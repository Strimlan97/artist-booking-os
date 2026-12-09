import { writeFileSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const status = execSync('npx supabase status -o env', { cwd: root, encoding: 'utf8' })

function pick(name) {
  const m = status.match(new RegExp(`^${name}=\"?(.*?)\"?$`, 'm'))
  if (!m) throw new Error(`Missing ${name} in supabase status`)
  return m[1]
}

const apiUrl = pick('API_URL')
const anon = pick('ANON_KEY')
const service = pick('SERVICE_ROLE_KEY')

const contents = `VITE_SUPABASE_URL=${apiUrl}
VITE_SUPABASE_ANON_KEY=${anon}
SUPABASE_SERVICE_ROLE_KEY=${service}
`
writeFileSync(join(root, 'web', '.env.local'), contents)
writeFileSync(join(root, '.env.local'), contents)
console.log('Wrote web/.env.local and .env.local')
