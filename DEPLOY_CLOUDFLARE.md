# Deploy no Cloudflare Workers

O app roda num Worker (`gerador-assinatura`, conta `Bruno@podiapp.com.br's Account`). O banco
continua no Supabase (projeto `xyysrfidbbrwbkstnaci`).

- **URL:** https://assinaturas.taclashopping.com.br (pela ponte) e
  https://gerador-assinatura.taclalabs.workers.dev
- **Frontend:** `dist/` servido pelo binding de assets, com fallback para o `index.html` do SPA.
  O `Cache-Control` imutável de `/assets/*` vem de `public/_headers`.
- **API:** só `/api/*` chega ao Worker (`run_worker_first`). `worker/index.ts` roteia para os
  mesmos handlers de `api/`, escritos para `@vercel/node`, por meio de `worker/vercel-adapter.ts`.

## Publicar

```bash
npm run deploy          # vite build + wrangler deploy
```

## Local

```bash
npm run dev:worker      # build + wrangler dev em http://localhost:8787
```

Os segredos ficam em `.dev.vars` (fora do git), no formato do `.env.example`. Use aspas
simples no `COMPANY_APPROVERS`, porque o dotenv não desfaz `\"` dentro de aspas duplas.

## Segredos

`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`,
`ADMIN_PASSWORD`, `ADMIN_JWT_SECRET`, `CRON_SECRET`, `COMPANY_APPROVERS`. `APP_URL` é `var`,
no `wrangler.jsonc`.

```bash
printf %s '<valor>' | npx wrangler secret put NOME
npx wrangler secret list
```

## Domínio assinaturas.taclashopping.com.br

A zona fica na conta **PODI Cloudflare** (`87b5a048eac554beb927234553e2e23b`), e não na
podiapp. Como a Cloudflare só liga um domínio a um Worker da mesma conta, o domínio chega ao app
por um Worker **ponte** (`cloudflare/ponte`, nome `gerador-assinatura-ponte`), publicado na PODI
como Custom Domain. A ponte repassa cada pedido ao workers.dev.

Pela ponte, o `cf-connecting-ip` que chega ao app é o da própria ponte. O IP real vai em
`x-forwarded-for`, e o app só aceita esse header junto com o segredo `PONTE_SECRET`, que é o
mesmo nos dois Workers. Sem isso, o limite de consultas por IP em `/api/requests` valeria para
todos os usuários juntos.

A ponte usa um login do wrangler separado, com acesso à PODI:

```bash
XDG_CONFIG_HOME=$HOME/.config/cloudflare-podi npx wrangler deploy --config cloudflare/ponte/wrangler.jsonc
```

Para trocar o segredo, rode `wrangler secret put PONTE_SECRET` nos dois Workers. Na ponte, use
o mesmo `XDG_CONFIG_HOME` e `--config`.

A troca foi feita em 23/10/2026. O CNAME antigo foi apagado, e o
backup da zona está em `~/Documents/tacla-assinaturas-backup-dns/backup-20261022.bind`. O
webhook do Resend aponta para `https://assinaturas.taclashopping.com.br/api/webhooks/resend`.

## Cron

O resumo semanal (`/api/cron/weekly-digest`) sai toda segunda às 12h UTC (9h de Brasília), pelo
handler `scheduled` do Worker. O agendamento é `"0 12 * * MON"`, no `wrangler.jsonc`. Use `MON`, e
não `1`: na Cloudflare o dia 1 da semana é domingo.

## Rollback

`npx wrangler deployments list` e `npx wrangler rollback <version-id>`.

O projeto antigo na Vercel foi excluído em 22/12/2026, então não há mais como voltar o domínio
para lá. Os links dos e-mails enviados antes de 23/10/2026 apontavam para ele e não abrem mais.
