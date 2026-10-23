# Deploy no Cloudflare Workers

O app roda num Worker (`gerador-assinatura`, conta `Bruno@podiapp.com.br's Account`). O banco
continua no Supabase (projeto `xyysrfidbbrwbkstnaci`).

- **URL:** https://assinaturas.taclashopping.com.br (pela ponte) e
  https://gerador-assinatura.bruno-87b.workers.dev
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

A troca foi feita em 23/10/2026. O CNAME antigo, que apontava para a Vercel, foi apagado, e o
backup da zona está em `~/Documents/tacla-assinaturas-backup-dns/backup-20261022.bind`. O
webhook do Resend aponta para `https://assinaturas.taclashopping.com.br/api/webhooks/resend`.

## Cron

O resumo semanal (`/api/cron/weekly-digest`) tem um handler `scheduled` no Worker, mas ele está
desligado (`"crons": []`). O cron da Vercel continua ativo enquanto o projeto de lá estiver no
ar, porque ligar os dois mandaria o resumo em dobro. Quando a Vercel sair, ligue
`"0 12 * * 1"` no `wrangler.jsonc`.

## Rollback

- **Código:** `npx wrangler deployments list` e `npx wrangler rollback <version-id>`.
- **Domínio:** remova o Custom Domain da ponte, recrie o CNAME `assinaturas` →
  `776d4acb1555f789.vercel-dns-017.com` (sem proxy) na zona e volte o webhook do Resend para
  `https://project-jtvjn.vercel.app/api/webhooks/resend`.

O projeto `gerador-assinatura` na Vercel continua no ar. Os links dos e-mails enviados antes da
troca apontam para `project-jtvjn.vercel.app`.
