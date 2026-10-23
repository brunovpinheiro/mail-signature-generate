# Deploy no Cloudflare Workers

O app roda num Worker (`gerador-assinatura`, conta `Bruno@podiapp.com.br's Account`). O banco
continua no Supabase (projeto `xyysrfidbbrwbkstnaci`).

- **URL:** https://gerador-assinatura.bruno-87b.workers.dev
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

## Cron

O resumo semanal (`/api/cron/weekly-digest`) roda pelo handler `scheduled` do Worker. Enquanto
o domínio aponta para a Vercel, o cron fica desligado no `wrangler.jsonc` (`"crons": []`),
para não mandar o resumo em dobro. Na troca do domínio, ligue `"0 12 * * 1"` aqui e
remova o cron do `vercel.json`.

## Troca de domínio (pendente)

1. Ligar `assinaturas.taclashopping.com.br` ao Worker. A zona está na conta PODI Cloudflare,
   que não é a do Worker.
2. Trocar `APP_URL` no `wrangler.jsonc` e publicar de novo.
3. Ligar o cron, como descrito acima.
4. No Resend, apontar o webhook (hoje em `https://project-jtvjn.vercel.app/api/webhooks/resend`)
   para `https://assinaturas.taclashopping.com.br/api/webhooks/resend`.

## Rollback

```bash
npx wrangler deployments list
npx wrangler rollback <version-id>
```

O projeto `gerador-assinatura` na Vercel continua intacto até o domínio novo ser verificado.
