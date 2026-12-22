import { Readable } from 'node:stream'
import type { VercelRequest, VercelResponse } from '@vercel/node'

export type VercelHandler = (req: VercelRequest, res: VercelResponse) => unknown

type Options = {
  /** Parâmetros da rota (`[id]`, `[token]`), mesclados em `req.query` como na Vercel. */
  params?: Record<string, string>
  /** `false` equivale a `config.api.bodyParser = false`: o handler lê o corpo bruto em stream. */
  parseBody?: boolean
  /** IP do cliente, entregue aos handlers em `x-forwarded-for`, como na Vercel. */
  clientIp?: string | null
}

/**
 * Roda um handler escrito para @vercel/node a partir do Request do Worker.
 *
 * Cobre só o que os handlers de api/ usam: method, headers, query, body (com o
 * mesmo parse da Vercel), o corpo bruto via `req.on('data')` e
 * `res.status().json()`.
 */
export async function runVercelHandler(
  handler: VercelHandler,
  request: Request,
  ctx: ExecutionContext,
  { params = {}, parseBody = true, clientIp }: Options = {}
): Promise<Response> {
  const url = new URL(request.url)
  const raw = request.method === 'GET' || request.method === 'HEAD' ? '' : await request.text()

  const headers: Record<string, string> = {}
  request.headers.forEach((value, key) => {
    headers[key] = value
  })
  delete headers['x-forwarded-for']
  if (clientIp) headers['x-forwarded-for'] = clientIp

  const query: Record<string, string | string[]> = {}
  for (const key of new Set(url.searchParams.keys())) {
    const values = url.searchParams.getAll(key)
    query[key] = values.length > 1 ? values : values[0]
  }
  Object.assign(query, params)

  let body: unknown
  if (parseBody) {
    const type = (headers['content-type'] ?? 'text/plain').split(';')[0].trim().toLowerCase()
    if (type === 'application/json') {
      try {
        body = raw ? JSON.parse(raw) : {}
      } catch {
        return Response.json({ error: 'Invalid JSON' }, { status: 400 })
      }
    } else if (type === 'text/plain') {
      body = raw
    }
  }

  const req = Object.assign(Readable.from(raw ? [raw] : []), {
    method: request.method,
    url: url.pathname + url.search,
    headers,
    query,
    body,
  }) as unknown as VercelRequest

  let statusCode = 200
  const responseHeaders = new Headers()
  let send!: (response: Response) => void
  const sent = new Promise<Response>((resolve) => {
    send = resolve
  })

  const res = {
    status(code: number) {
      statusCode = code
      return res
    },
    setHeader(name: string, value: string | number) {
      responseHeaders.set(name, String(value))
      return res
    },
    json(payload: unknown) {
      responseHeaders.set('content-type', 'application/json; charset=utf-8')
      send(new Response(JSON.stringify(payload), { status: statusCode, headers: responseHeaders }))
      return res
    },
  } as unknown as VercelResponse

  // O handler pode seguir trabalhando depois de responder; o waitUntil o
  // mantém vivo e registra a exceção, que o wrangler não imprime sozinho.
  const running = Promise.resolve().then(() => handler(req, res))
  ctx.waitUntil(
    running.catch((err) => console.error(`[worker] ${request.method} ${url.pathname} falhou:`, err))
  )
  const response = await Promise.race([sent, running.then(() => null, () => null)])
  return response ?? Response.json({ error: 'Internal Server Error' }, { status: 500 })
}
