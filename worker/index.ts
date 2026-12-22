import requests from '../api/requests.js'
import requestById from '../api/requests/[id].js'
import approve from '../api/approve/[token].js'
import adminLogin from '../api/admin/login.js'
import adminRequests from '../api/admin/requests.js'
import adminDecide from '../api/admin/requests/[id]/decide.js'
import adminBulk from '../api/admin/bulk.js'
import weeklyDigest from '../api/cron/weekly-digest.js'
import resendWebhook from '../api/webhooks/resend.js'
import { runVercelHandler, type VercelHandler } from './vercel-adapter.js'

/**
 * Worker do gerador de assinaturas. Os arquivos de dist/ saem direto do
 * binding de assets (com fallback para o index.html do SPA); só /api/* chega
 * aqui (`run_worker_first` no wrangler.jsonc). Os handlers de api/
 * usam a assinatura do @vercel/node e rodam pelo adaptador.
 */
const routes: Array<{ pattern: RegExp; handler: VercelHandler; parseBody?: boolean }> = [
  { pattern: /^\/api\/requests$/, handler: requests },
  { pattern: /^\/api\/requests\/(?<id>[^/]+)$/, handler: requestById },
  { pattern: /^\/api\/approve\/(?<token>[^/]+)$/, handler: approve },
  { pattern: /^\/api\/admin\/login$/, handler: adminLogin },
  { pattern: /^\/api\/admin\/requests$/, handler: adminRequests },
  { pattern: /^\/api\/admin\/requests\/(?<id>[^/]+)\/decide$/, handler: adminDecide },
  { pattern: /^\/api\/admin\/bulk$/, handler: adminBulk },
  { pattern: /^\/api\/cron\/weekly-digest$/, handler: weeklyDigest },
  // A assinatura do webhook é conferida sobre o corpo bruto (bodyParser: false).
  { pattern: /^\/api\/webhooks\/resend$/, handler: resendWebhook, parseBody: false },
]

/**
 * O domínio chega por um Worker ponte em outra conta (cloudflare/ponte), e aí o
 * cf-connecting-ip é o da ponte. Ela manda o IP real em x-forwarded-for, que só
 * vale junto com o segredo compartilhado; sem isso, o limite de consultas por
 * IP seria um só para todos os usuários.
 */
function getClientIp(request: Request): string | null {
  const ponteSecret = process.env.PONTE_SECRET
  if (ponteSecret && request.headers.get('x-ponte-secret') === ponteSecret) {
    return request.headers.get('x-forwarded-for')
  }
  return request.headers.get('cf-connecting-ip')
}

export default {
  async fetch(request, _env, ctx) {
    const { pathname } = new URL(request.url)

    for (const { pattern, handler, parseBody } of routes) {
      const match = pattern.exec(pathname)
      if (!match) continue
      const params = Object.fromEntries(
        Object.entries(match.groups ?? {}).map(([key, value]) => [key, decodeURIComponent(value)])
      )
      return runVercelHandler(handler, request, ctx, { params, parseBody, clientIp: getClientIp(request) })
    }

    return Response.json({ error: 'Not found' }, { status: 404 })
  },

  // Resumo semanal (triggers.crons no wrangler.jsonc): chama a rota com o CRON_SECRET que ela confere.
  async scheduled(_controller, _env, ctx) {
    const cronSecret = process.env.CRON_SECRET
    const request = new Request('https://worker.internal/api/cron/weekly-digest', {
      headers: cronSecret ? { authorization: `Bearer ${cronSecret}` } : {},
    })
    const response = await runVercelHandler(weeklyDigest, request, ctx)
    if (!response.ok) {
      throw new Error(`weekly-digest respondeu ${response.status}: ${await response.text()}`)
    }
  },
} satisfies ExportedHandler
