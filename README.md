# Compras de TI

Solicitações de compra de TI com aprovação por faixa de valor e controle de orçamento por centro de custo.

Next.js 16 (App Router), TypeScript, SQLite (better-sqlite3), Drizzle ORM, Zod, Tailwind e Vitest.

## Como rodar

```bash
npm install
npm run setup   # cria o banco (sqlite.db) e grava os dados iniciais
npm run dev     # http://localhost:3000
```

| Comando | O que faz |
| --- | --- |
| `npm test` | Testes, em um banco em memória |
| `npm run typecheck` / `npm run lint` | Tipos / ESLint |
| `npm run db:update` | Gera e aplica migrations a partir de `src/db/schema.ts` |
| `npm run db:seed` | Recria centros de custo e regras de aprovação. Recusa se já houver solicitações |
| `npm run db:seed -- --force` | **Apaga tudo**, inclusive solicitações, lançamentos e auditoria, e recria os dados iniciais |

O app usa `sqlite.db`, ou o arquivo em `DATABASE_FILE`. As migrations (`drizzle.config.ts`) usam sempre `sqlite.db`.

## Fluxo de uma solicitação

```
DRAFT ──enviar──> PENDING ──aprovar──> APPROVED ──comprar──> PURCHASED
                     │                    │
                     └──rejeitar──> REJECTED
                                          └──cancelar──> CANCELLED
```

| Ação | Quem pode | Efeito no orçamento |
| --- | --- | --- |
| Criar | Qualquer usuário | Nenhum |
| Enviar | Quem criou | Nenhum. Copia de `approval_rules` o papel exigido |
| Aprovar | O papel exigido, exceto quem criou | `RESERVE` do valor total, se houver saldo |
| Rejeitar | O papel exigido, exceto quem criou | Nenhum. O motivo é obrigatório |
| Cancelar | Quem criou | `RELEASE` do valor total |
| Comprar | O papel exigido | `SPEND` do valor total |

Regras do seed: até R$ 2.000,00 decide um `MANAGER`; acima disso, um `DIRECTOR`. O papel precisa ser exatamente o exigido, então um `DIRECTOR` não aprova a faixa do `MANAGER`.

Repetir a aprovação com o mesmo usuário devolve a solicitação como está, sem reservar de novo.

## Como o código está organizado

```
src/
  db/          schema, conexão única e seed
  services/    toda regra de negócio e acesso a dados
  lib/         erros, respostas HTTP, formatação e usuário atual
  app/api/     rotas: validam a entrada, chamam um service e respondem
  app/         páginas: leem direto dos services
  components/  formulário, ações e seletor de usuário
drizzle/       migrations
```

**Leitura:** página → service → banco. **Ação:** componente → `fetch` na API → service → banco, e depois `router.refresh()` recarrega os dados da página.

### Decisões importantes

- **Dinheiro é inteiro em centavos.** Só a tela formata em reais (`src/lib/format.ts`).
- **O saldo nunca é armazenado.** Ele é calculado de `budget_entries`, em uma única consulta (`src/services/cost-centers.ts`):
  - reservado = `RESERVE` − `RELEASE` − `SPEND`
  - gasto = `SPEND`
  - disponível = orçamento − reservado − gasto
- **Cada mudança é uma transação `immediate`** (`src/services/requests.ts`). Ela trava a escrita antes de ler status e saldo, para que duas aprovações não usem o mesmo dinheiro.
- **O banco também protege o orçamento:** índices únicos impedem duas reservas da mesma solicitação, ou liberar e gastar a mesma reserva.
- **Auditoria:** a criação e cada transição gravam tipo, autor e payload em `audit_events`, na mesma transação.
- **Erros de negócio** ficam só em `src/lib/errors.ts`. `src/lib/http.ts` os converte em resposta; qualquer outro erro vira um 500 genérico e vai para o log.

## API

Sucesso: `{ "data": ... }`. Erro: `{ "error": { "code", "message" } }`.

| Rota | Descrição |
| --- | --- |
| `GET /api/cost-centers`, `GET /api/reports/budget` | Centros de custo com saldo (mesma resposta) |
| `GET /api/requests?status=&costCenterId=` | Lista. Os filtros são opcionais; omita os que não usar |
| `POST /api/requests` | Cria um rascunho |
| `GET /api/requests/:id` | Solicitação com itens |
| `POST /api/requests/:id/submit`, `approve`, `cancel`, `purchase` | Ações, sem corpo |
| `POST /api/requests/:id/reject` | Corpo: `{ "reason": "..." }` |

Todo `POST` exige os headers `x-user-name` e `x-user-role` (`REQUESTER`, `MANAGER` ou `DIRECTOR`).

```bash
curl -X POST http://localhost:3000/api/requests \
  -H 'content-type: application/json' -H 'x-user-name: Ana' -H 'x-user-role: REQUESTER' \
  -d '{"costCenterId":"<id>","title":"Mouse","items":[{"description":"Mouse","quantity":2,"unitPriceCents":9990}]}'
```

Status: 400 entrada inválida, 403 sem permissão, 404 não encontrado, 409 estado inválido, saldo insuficiente ou valor sem regra de aprovação.

## Limitações conhecidas

- **Não há login.** O usuário vem dos headers, e a tela o escolhe em um seletor salvo no `localStorage`. Qualquer pessoa pode se passar por outra: não exponha o app sem autenticação.
- As rotas `GET` não exigem usuário.
- Rascunhos e solicitações pendentes não podem ser editados nem cancelados.
- Nenhum teste cobre dois processos aprovando ao mesmo tempo.
