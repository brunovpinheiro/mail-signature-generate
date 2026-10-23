// Ponte entre o domínio e o app. A zona taclashopping.com.br fica na conta PODI Cloudflare e o
// app (Worker `gerador-assinatura`) na conta podiapp; a Cloudflare só liga domínio a Worker da
// mesma conta. Este Worker, na PODI, atende assinaturas.taclashopping.com.br e repassa cada
// pedido para o app no workers.dev.
const APP = 'https://gerador-assinatura.bruno-87b.workers.dev'

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    // Do outro lado, o cf-connecting-ip é o desta ponte. O IP real vai em x-forwarded-for,
    // que o app só aceita com o segredo compartilhado (limite de consultas por IP).
    const headers = new Headers(request.headers)
    headers.set('X-Forwarded-For', request.headers.get('CF-Connecting-IP') ?? '')
    headers.set('X-Forwarded-Host', url.host)
    headers.set('X-Forwarded-Proto', 'https')
    headers.set('X-Ponte-Secret', env.PONTE_SECRET)

    const response = await fetch(new URL(url.pathname + url.search, APP), {
      method: request.method,
      headers,
      body: request.body,
      redirect: 'manual',
    })

    // Redirect absoluto para o host interno volta para o domínio público
    const location = response.headers.get('Location')
    if (location?.startsWith(APP)) {
      const rewritten = new Response(response.body, response)
      rewritten.headers.set('Location', url.origin + location.slice(APP.length))
      return rewritten
    }
    return response
  },
}
