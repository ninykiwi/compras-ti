## Projeto: Compras de TI (sessão de 50 min)

Stack: Next.js 16 (App Router) + TypeScript + SQLite (better-sqlite3) + Drizzle ORM 0.45 + Zod + Vitest + Tailwind.

### Comandos
- `npm run dev` · `npm run db:update` (generate + migrate) · `npm run db:seed` · `npm run setup`
- `npm test` · `npm run lint` · `npm run typecheck`
- Antes de dizer que terminou: rode lint, typecheck e testes e mostre a saída.

### Arquitetura
- `src/db/schema.ts` define as tabelas; `src/db/client.ts` tem a conexão única.
- `src/services/*` concentra TODA regra de negócio e acesso a dados, em funções síncronas que não importam `next/*`.
- `src/app/api/**/route.ts` só valida a entrada (Zod), chama um service e traduz erros. Nenhuma regra de negócio aqui.
- Páginas (Server Components) leem via services. Ações do usuário usam `fetch` na API e depois `router.refresh()`.

### Convenções
- Dinheiro: inteiro em centavos (colunas `*_cents`). Nunca float. Formatar em BRL só na UI.
- IDs: texto UUID (`crypto.randomUUID()`). Datas: inteiro em ms (`timestamp_ms`).
- Sucesso: `{ data }`. Erro: `{ error: { code, message } }` via `AppError(code, message, status)`.
- Status HTTP: 400 validação, 403 sem permissão, 404 não encontrado, 409 estado inválido ou saldo insuficiente.
- Usuário atual: headers `x-user-name` e `x-user-role` (REQUESTER, MANAGER ou DIRECTOR). Sem login real.

### Armadilhas (leia antes de codar)
- better-sqlite3 é SÍNCRONO. Use `db.transaction((tx) => { ... })` com callback síncrono (sem async/await) e, dentro dele, `.get()`, `.all()` e `.run()`. Escritas com checagem de saldo: `{ behavior: 'immediate' }`.
- Next 16: `params` em páginas e route handlers é uma Promise (`const { id } = await params`).
- Páginas que leem o banco precisam de `export const dynamic = 'force-dynamic'`. Cache Components está desligado.
- Drizzle é a linha 0.45 (não a v1/rc): siga os imports já usados no projeto.
- Não adicione dependências sem pedir. Não crie abstrações além do necessário. Não faça commit.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
