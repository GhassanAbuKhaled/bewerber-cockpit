/**
 * Starts a fresh Cloudflare quick tunnel in front of the local n8n and gives
 * the hosted Supabase project the new webhook address.
 *
 * A quick tunnel gets a new random address on every start. Until Supabase
 * knows it, new applications stay "pending", so both steps are one command.
 *
 * Needs Docker, the Supabase CLI and a linked project (`supabase link`).
 */
import { spawnSync } from 'node:child_process'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const COMPOSE = ['compose', '-f', 'n8n/docker-compose.yml', '--profile', 'tunnel']
const WEBHOOK_PATH = '/webhook/bewerbung-bewerten'

/** Runs a command in the project folder. With `capture` it returns the output instead of showing it. */
function run(command, args, { capture = false } = {}) {
  const result = spawnSync(command, args, {
    cwd: ROOT,
    encoding: 'utf8',
    stdio: capture ? ['ignore', 'pipe', 'pipe'] : 'inherit',
  })
  if (result.error) throw new Error(`"${command}" lässt sich nicht starten: ${result.error.message}`)
  if (result.status !== 0) throw new Error(`"${command} ${args.join(' ')}" ist fehlgeschlagen.`)
  return capture ? `${result.stdout}\n${result.stderr}` : ''
}

/** The address cloudflared printed last. Its API host appears in error lines and is not a tunnel. */
export function tunnelUrl(log) {
  const urls = log.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com/g) ?? []
  return urls.filter((url) => url !== 'https://api.trycloudflare.com').at(-1)
}

/** HTTP status of the webhook when called without the secret, or undefined while it is unreachable. */
export async function webhookStatus(baseUrl) {
  try {
    const response = await fetch(`${baseUrl}${WEBHOOK_PATH}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
      signal: AbortSignal.timeout(8000),
    })
    return response.status
  } catch {
    return undefined
  }
}

async function main() {
  // Remove the old tunnel first, so its log cannot hand us an outdated address.
  run('docker', [...COMPOSE, 'rm', '--stop', '--force', 'tunnel'])
  run('docker', [...COMPOSE, 'up', '-d', '--wait'])

  let url
  for (let attempt = 0; attempt < 30 && !url; attempt += 1) {
    await sleep(1000)
    url = tunnelUrl(run('docker', [...COMPOSE, 'logs', 'tunnel'], { capture: true }))
  }
  if (!url) {
    throw new Error('Der Tunnel hat keine Adresse gemeldet. Log: docker compose -f n8n/docker-compose.yml logs tunnel')
  }

  run('supabase', ['secrets', 'set', `N8N_WEBHOOK_URL=${url}${WEBHOOK_PATH}`])
  console.log(`\nTunnel läuft: ${url}`)
  console.log('Supabase kennt die neue Adresse (Secret N8N_WEBHOOK_URL).')

  // A new tunnel needs a few seconds until it answers from outside.
  let status
  for (let attempt = 0; attempt < 8; attempt += 1) {
    await sleep(5000)
    status = await webhookStatus(url)
    if (status !== undefined && status < 500) break
  }
  if (status === 401) {
    console.log('Geprüft: Der Webhook antwortet von außen und lehnt Anfragen ohne Secret ab (401).')
  } else if (status === 404) {
    console.log('Achtung: Der Webhook antwortet mit 404. Der Workflow ist nicht veröffentlicht: npm run n8n:import')
  } else {
    console.log(`Hinweis: Der Webhook war von hier noch nicht erreichbar (Status: ${status ?? 'keine Antwort'}).`)
    console.log('Das kann bei einem neuen Tunnel bis zu einer Minute dauern.')
  }
  console.log('\nDie Adresse gilt, bis der Tunnel stoppt. Nach jedem Neustart: npm run tunnel:start')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(`\nFehler: ${error.message}`)
    process.exit(1)
  })
}
