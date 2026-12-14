# backendeventos-public-api

API pública, **somente-leitura**, dos eventos do Café Bugado. Implementada em Node.js/NestJS,
consumida exclusivamente pelo frontend [`cafebugado/eventos`](https://github.com/cafebugado/eventos)
(<https://eventos.cafebugado.com.br>).

- **Produção:** <https://v3.api.eventoscafebugado.cafebugado.com.br> (Swagger em
  [`/docs`](https://v3.api.eventoscafebugado.cafebugado.com.br/docs)).
- **Documentação detalhada:** [Wiki](https://github.com/cafebugado/backendeventos-public-api/wiki)
  (arquitetura, endpoints, segurança, CI/CD) e [CONTRIBUTING.md](CONTRIBUTING.md) (fluxo de
  branches, commits, releases e ambiente local).

Este projeto é **independente** de [`cafebugado/eventosBackend`](https://github.com/cafebugado/eventosBackend)
(a API Python/FastAPI que concentra CRUD, autenticação e RBAC). Os dois projetos leem do
**mesmo Postgres do Supabase**, mas com credenciais diferentes: a API Python usa uma
credencial privilegiada (bypass RLS),
enquanto este projeto usa uma **role dedicada somente-leitura** (`public_api_readonly`) —
nunca escreve no banco, nem por engano. Isso é garantido em duas camadas independentes:

1. **Código**: nenhuma camada (repository, service, controller) implementa `create`/`update`/
   `delete`/`insert`. Auditável com uma busca simples no repositório.
2. **Banco**: a role `public_api_readonly` só tem `GRANT SELECT`. Um `INSERT`/`UPDATE` manual
   com essa role falha com erro de permissão do Postgres — a prova real de isolamento não
   depende de o código estar correto.

## Stack

- NestJS 12 (TypeScript 6, strict mode)
- Prisma **6.x** + `@prisma/client` (ver nota de versão abaixo)
- Postgres do Supabase (pooler transacional em runtime, conexão direta só para tooling)
- class-validator / class-transformer, Swagger (`@nestjs/swagger`), `@nestjs/throttler`
- Vitest + Supertest (unitários, e2e e teste de contrato)

### Nota sobre o NestJS 12 e o formato de módulo

Os pacotes do NestJS 12 são publicados **só em ESM**, mas este projeto continua em
**CommonJS**. Em runtime isso funciona porque o Node carrega ESM via `require()` a partir do
**22.12** (por isso `engines.node >= 22.12.0`). Os testes usam **Vitest** em vez de Jest,
porque o Jest não consegue carregar os pacotes ESM a partir de um projeto CommonJS (#88). O
Vitest compila com SWC (`unplugin-swc`), já que o esbuild padrão dele não emite os metadados
de decorators de que a injeção de dependências do Nest precisa.

> ⚠️ **Na Vercel o `require(esm)` vem desligado.** Sem a variável
> `NODE_OPTIONS=--experimental-require-module`, a API cai na inicialização com
> `ERR_REQUIRE_ESM` (500 `FUNCTION_INVOCATION_FAILED` em todas as rotas). Os testes locais e o
> CI **não pegam** isso, porque no Node comum o recurso vem ligado. Para reproduzir
> localmente: `npm run build && node --no-experimental-require-module dist/main`. Veja
> [Deploy na Vercel](#deploy-na-vercel).

**Por que `chokidar` está nas devDependencies sem ser importado:** a CLI do Nest 12 usa o
`@angular-devkit`, que declara o `chokidar@^5` como dependência **opcional**. O npm 11 (usado
pelo Dependabot e por quem tem npm novo) deixa esse pacote fora do lockfile, e o `npm ci` do
npm 10 (o do Node 22, usado no CI) recusa o lock. Declarando o `chokidar@^5` explicitamente,
o npm 10 e o npm 11 geram **o mesmo** lockfile. Não remova. Ele precisa ficar na **mesma
versão** que o `@nestjs/cli` usa (hoje `5.0.0`): o chokidar 6 deixou o lock fora de
sincronia no `npm ci` (#120), e por isso o Dependabot ignora as majors dele (#135). Liberar
quando o `@nestjs/cli` passar a usar o `@angular-devkit` 22.3+, que pede o `chokidar@^6`.

### Nota sobre a versão do Prisma

O Prisma 7 (a major mais recente na época deste sprint) removeu o suporte a `url`/`directUrl`
diretamente no `datasource` do `schema.prisma` — a conexão passa a ser configurada via um
`prisma.config.ts` novo, e o `PrismaClient` passou a exigir um "driver adapter" explícito no
código (`@prisma/adapter-pg`). Isso é uma mudança arquitetural grande e ainda pouco
documentada/testada em produção. Para manter o padrão clássico (`url`/`directUrl` inline no
schema, como o pooler+conexão direta do Supabase recomenda) com o mínimo de risco, este
projeto está fixado em `prisma@6.19.3` (`--save-exact`, sem `^`), a última série estável antes
dessa mudança. Reavaliar a migração para Prisma 7 só quando o driver-adapter model estiver
mais maduro/documentado.

## Arquitetura

```
Controller (NestJS) -> Service (regra de negócio) -> Repository (interface + implementação Prisma) -> PrismaClient
                                    |
                                DTO (class-validator / @ApiProperty)
```

- `src/config`: carregamento e validação de variáveis de ambiente (`class-validator`).
- `src/prisma`: `PrismaService`/`PrismaModule` (módulo global, conecta/desconecta com o
  ciclo de vida da aplicação).
- `src/common`: filtro global de exceções, interceptors (`Cache-Control`, logging de
  requisições), o decorator `@CacheTtl`, o pipe `ParseOptionalIntPipe`, o middleware de
  Basic Auth do Swagger, constantes (tetos de listagem e janelas de cache) e o parse de
  datas `DD/MM/YYYY`.
- `src/modules/health`: `GET /health`, executa `SELECT 1` via Prisma.
- `src/modules/events`, `tags`, `contributors` e `gallery`: um módulo por domínio, todos no
  mesmo padrão. O repository fica por trás de uma interface (ex.: `IEventoRepository`,
  token de injeção via `Symbol`) para permitir troca/mock sem tocar no service. Os DTOs de
  resposta são mapeados campo a campo e nunca expõem campos internos (`status`,
  `created_by`, `motivo_recusa`, `storage_path` etc.). O teste de contrato
  (`test/contract.spec.ts`) trava isso.

## Configuração

Copie `.env.example` para `.env`. Para desenvolver, **não precisa editar nada**: ele já
aponta para o Postgres local do Docker.

- `PORT`: porta local (default `3000`).
- `CORS_ORIGINS`: origens do frontend liberadas no CORS, separadas por vírgula.
- `DATABASE_URL`: em dev, o banco local (`localhost:5433`). Em produção, o pooler
  transacional do Supabase (porta `6543`, `pgbouncer=true&connection_limit=1`).
- `DIRECT_URL`: em dev, o mesmo banco local. Em produção, a conexão direta ao Postgres
  (porta `5432`), usada **só** por `npx prisma db pull` / `migrate`, nunca pela aplicação.

As credenciais do Supabase só existem nas variáveis de ambiente do deploy. A role de
produção é criada pelo mantenedor com o script `prisma/setup-readonly-role.sql`, que fica
fora do Git (gitignorado). Esse script não faz parte do setup de quem contribui.

### Deploy na Vercel

Na Vercel, cada variável vale **só para os ambientes marcados nela**. Uma variável que
falta derruba a API na inicialização: a validação de `src/config/env.validation.ts` lança
erro, e a função responde 500 em todas as rotas. Configuração esperada:

| Variável                                         | Production | Preview (só a branch `development`) | Por quê                                                      |
| ------------------------------------------------ | ---------- | ----------------------------------- | ------------------------------------------------------------ |
| `DATABASE_URL`                                   | ✅         | ✅                                  | Pooler do Supabase, role `public_api_readonly`               |
| `DIRECT_URL`                                     | ✅         | ✅                                  | Obrigatória na validação de env                              |
| `CORS_ORIGINS`                                   | ✅         | ✅                                  | Obrigatória na validação de env                              |
| `NODE_OPTIONS` = `--experimental-require-module` | ✅         | ✅                                  | **NestJS 12 é ESM-only**: sem ela, `ERR_REQUIRE_ESM` no boot |
| `PORT`                                           | opcional   | —                                   | A Vercel ignora                                              |
| `SWAGGER_USER` / `SWAGGER_PASSWORD`              | opcional   | opcional                            | Basic Auth no `/docs`                                        |

- **Previews de PR não recebem credencial, de propósito.** O código de um PR não deve ter
  acesso ao banco. A validação de PRs contra um Postgres real é feita pelo job `smoke-local`
  do CI, com o banco do Docker. Por isso o Preview de um PR responde 500: é esperado.
- **Variável nova:** cadastre em **Production** e no **Preview da branch `development`**.
  Senão o ambiente de desenvolvimento cai (foi o caso da #84).
- **Antes de promover algo que muda o runtime** (versão do Node, framework, formato de
  módulo), confira primeiro o deploy de `development`. Ele é o único ambiente que roda com
  as restrições reais da Vercel.

## Rodando localmente

Precisa de Node 22 e Docker. Sem credenciais, sem acesso à produção:

```bash
npm install
cp .env.example .env   # já aponta para o banco local
npm run db:up          # Postgres com schema + dados fictícios em localhost:5433
npm run start:dev
```

A API sobe em `http://localhost:3000`. Swagger em `http://localhost:3000/docs`.
Detalhes do banco local, comandos e solução de problemas: veja
[CONTRIBUTING.md › Ambiente local com Docker](CONTRIBUTING.md#ambiente-local-com-docker).

## Testes

```bash
npm run test         # unitários (mockam Prisma — não dependem de rede/credenciais)
npm run test:e2e     # e2e + teste de contrato (Prisma mockado via overrideProvider)
npm run test:cov     # cobertura, com gate de 80% em events, tags, contributors e gallery
npm run lint:check   # ESLint sem --fix, como no CI (`npm run lint` corrige o que der)
```

Todos os testes (unitários e e2e) usam um `PrismaService` mockado (`vitest-mock-extended`) —
rodam completos sem exigir conexão real ao Supabase. Para testar contra um Postgres de
verdade, use o banco local: `npm run db:up`, `npm run start:dev` e, em outro terminal,
`npm run test:smoke`. Se o smoke reclamar de `upcoming` (menos eventos futuros que o
esperado), o banco local é antigo e as datas do seed já passaram: rode `npm run db:reset`.

## Endpoints implementados

| Método | Rota                            | Descrição                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------ | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/health`                       | Verifica a aplicação e a conexão com o banco (`SELECT 1`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `GET`  | `/events/published`             | Eventos com `status = 'publicado'`, ordenados por `created_at DESC`. Aceita `?limit=1-100`, `?offset=>=0`, `?cidade=` e `?modalidade=` (ambos case-insensitive), todos opcionais e combináveis. DTO completo (16 campos de apresentação + metadados).                                                                                                                                                                                                                                                                                                                                   |
| `GET`  | `/events/featured`              | Os últimos eventos cadastrados (`status = 'publicado'`, ordenados por `created_at DESC`). Aceita `?limit=1-10`, default `3`. DTO **enxuto** — só `id, slug, nome, descricao, data_evento, horario, imagem, created_at`, os únicos campos que o card de destaque da home (`E:\agendas_eventos`) lê. Feito pra ser o mais rápido possível: usa `select` do Prisma pra não trazer colunas que não vão ser usadas.                                                                                                                                                                          |
| `GET`  | `/events/slug/:slugOrId`        | Busca um evento único por `slug` **ou** `id` (UUID), com `status = 'publicado'`. 404 se não existir ou não estiver publicado. DTO completo, igual ao de `/events/published`. Alimenta a página de detalhe (`/eventos/[slug]`) do frontend.                                                                                                                                                                                                                                                                                                                                              |
| `GET`  | `/events/slug/:slugOrId/detail` | Endpoint agregado: evento (mesmo DTO de `/events/slug/:slugOrId`) + tags num único payload `{ evento, tags }`, evitando 2 round-trips sequenciais na página de detalhe. Falha isolada no lookup de tags não derruba a resposta (retorna `tags: []` e loga). Não substitui os endpoints individuais.                                                                                                                                                                                                                                                                                     |
| `GET`  | `/events/:eventoId/tags`        | Tags de um evento específico. 404 se o evento não existir ou não estiver publicado (mesmo padrão de `/events/slug/:slugOrId`).                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `GET`  | `/events/upcoming`              | Eventos publicados com data de hoje em diante (fuso de Brasília), ordenados por data e horário. Aceita `?limit=1-500` (default `500`) e `?offset`. DTO completo, igual ao de `/events/published`. Eventos com `data_evento` fora do formato `DD/MM/YYYY` são ignorados. Feito para a página `/eventos` do frontend buscar tudo em uma chamada.                                                                                                                                                                                                                                          |
| `GET`  | `/events/:id/recommended`       | Até `?limit=1-10` (default `3`) eventos publicados e futuros, excluindo o próprio, ordenados por `(tag em comum, mesma semana ISO, dias até o evento)`. DTO enxuto, igual ao de `/events/featured`.                                                                                                                                                                                                                                                                                                                                                                                     |
| `GET`  | `/tags`                         | Todas as tags, ordenadas por `nome` (`id, nome, cor`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `GET`  | `/events/tags-map`              | Objeto `{ [eventoId]: Tag[] }` só para eventos publicados — usado pela Home, `/eventos` e `/favoritos` do frontend pra não precisar de 1 chamada por evento. Eventos sem nenhuma tag não aparecem como chave. Aceita `?ids=` (opcional): IDs de evento (UUID) separados por vírgula, ex.: `?ids=uuid1,uuid2`, que restringe o mapa a esses eventos. Aceita até 150 IDs; IDs duplicados são ignorados e um ID que não seja UUID ou excesso de IDs retorna 400. Sem `?ids=`, retorna o mapa de todos os publicados. IDs inexistentes ou de eventos não publicados não aparecem no objeto. |
| `GET`  | `/contributors`                 | Todos os contribuidores, ordenados por `nome` (`id, nome, avatar_url, github_url, linkedin_url, portfolio_url`). Omite `github_username`/`created_at`/`updated_at` — existem na tabela, mas nenhum consumidor do frontend lê.                                                                                                                                                                                                                                                                                                                                                           |
| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/health` | Verifica a aplicação e a conexão com o banco (`SELECT 1`). |
| `GET` | `/events/published` | Eventos com `status = 'publicado'`, ordenados por `created_at DESC`. Aceita `?limit=1-100` (se omitido, teto de 100), `?offset=>=0`, `?cidade=` e `?modalidade=` (ambos case-insensitive), todos opcionais e combináveis. DTO completo (16 campos de apresentação + metadados). |
| `GET` | `/events/featured` | Os últimos eventos cadastrados (`status = 'publicado'`, ordenados por `created_at DESC`). Aceita `?limit=1-10`, default `3`. DTO **enxuto** — só `id, slug, nome, descricao, data_evento, horario, imagem, created_at`, os únicos campos que o card de destaque da home do frontend lê. Feito pra ser o mais rápido possível: usa `select` do Prisma pra não trazer colunas que não vão ser usadas. |
| `GET` | `/events/slug/:slugOrId` | Busca um evento único por `slug` **ou** `id` (UUID), com `status = 'publicado'`. 404 se não existir ou não estiver publicado. DTO completo, igual ao de `/events/published`. Alimenta a página de detalhe (`/eventos/[slug]`) do frontend. |
| `GET` | `/events/slug/:slugOrId/detail` | Endpoint agregado: evento (mesmo DTO de `/events/slug/:slugOrId`) + tags num único payload `{ evento, tags }`, evitando 2 round-trips sequenciais na página de detalhe. Falha isolada no lookup de tags não derruba a resposta (retorna `tags: []` e loga). Não substitui os endpoints individuais. |
| `GET` | `/events/:slugOrId/tags` | Tags de um evento específico, buscado por `slug` **ou** `id` (UUID). 404 se o evento não existir ou não estiver publicado (mesmo padrão de `/events/slug/:slugOrId`). |
| `GET` | `/events/stats/public` | `{ totalEventos }`: quantidade de eventos com `status = 'publicado'`. |
| `GET` | `/events/upcoming` | Eventos publicados com data de hoje em diante (fuso de Brasília), ordenados por data e horário. Aceita `?limit=1-500` (default `500`) e `?offset`. DTO completo, igual ao de `/events/published`. Eventos com `data_evento` fora do formato `DD/MM/YYYY` são ignorados. Feito para a página `/eventos` do frontend buscar tudo em uma chamada. |
| `GET` | `/events/:id/recommended` | Até `?limit=1-10` (default `3`) eventos publicados e futuros, excluindo o próprio, ordenados por `(tag em comum, mesma semana ISO, dias até o evento)`. DTO enxuto, igual ao de `/events/featured`. |
| `GET` | `/tags` | Todas as tags, ordenadas por `nome` (`id, nome, cor`). |
| `GET` | `/events/tags-map` | Objeto `{ [eventoId]: Tag[] }` só para eventos publicados — usado pela Home, `/eventos` e `/favoritos` do frontend pra não precisar de 1 chamada por evento. |
| `GET` | `/contributors` | Todos os contribuidores, ordenados por `nome` (`id, nome, avatar_url, github_url, linkedin_url, portfolio_url`). Omite `github_username`/`created_at`/`updated_at` — existem na tabela, mas nenhum consumidor do frontend lê. |
| `GET` | `/gallery/albums/public` | Até 100 álbuns de fotos (mais recentes primeiro), com as fotos em ordem e os nomes de evento, comunidade e autores já resolvidos. Nome e data de um evento que não está publicado saem como `null`. Nunca expõe ids de usuário nem o `storage_path` das fotos. |

Erros saem sempre no mesmo envelope, montado pelo `HttpExceptionFilter`:
`{ statusCode, timestamp, path, message }`. Query param desconhecido responde `400`
(`forbidNonWhitelisted`). Detalhes de cada rota, regras e exemplos na
[wiki › Endpoints da API](https://github.com/cafebugado/backendeventos-public-api/wiki/Endpoints-da-API).

### Cache HTTP

As rotas de dados respondem com `Cache-Control: public, max-age=<fresco>, stale-while-revalidate=<janela>`,
aproveitado pela CDN da Vercel. A janela é declarada por controller ou por rota com
`@CacheTtl(...)` (`src/common/decorators/cache-ttl.decorator.ts`), usando os valores de
`src/common/constants/cache-ttl.ts`:

| Janela      | `max-age` | `stale-while-revalidate` | Rotas                                                                                          |
| ----------- | --------- | ------------------------ | ---------------------------------------------------------------------------------------------- |
| `events`    | 60s       | 300s                     | listagens, detalhe, tags do evento e recomendações                                             |
| `reference` | 300s      | 3600s                    | `/tags`, `/events/tags-map`, `/contributors`, `/gallery/albums/public`, `/events/stats/public` |
| `default`   | 30s       | 120s                     | rota cacheável sem `@CacheTtl`                                                                 |

### Rate limiting

Global, via `@nestjs/throttler` (`APP_GUARD` em `src/app.module.ts`): **60 requisições por
minuto por IP**. Acima disso, a resposta é `429` com `Retry-After`. O `trust proxy: 1` (em
`src/app.setup.ts`) garante que o IP contado seja o do cliente, não o do proxy da Vercel. O
contador fica na memória de cada instância serverless, então não é compartilhado entre
instâncias. A proteção por IP no Firewall da Vercel está sendo tratada na #39.

## Histórico

O `SPRINT.md` guarda o registro das sprints de construção da API (decisões, consultas ao
banco e critérios de aceite de cada endpoint). Todos os endpoints previstos lá estão
implementados, inclusive a galeria (Sprint 5). A Sprint 8 (melhorias da auditoria de
2026-10-01) ainda tem itens em aberto. O trabalho novo é acompanhado nas
[issues](https://github.com/cafebugado/backendeventos-public-api/issues).

## Independência da API Python

Este repositório não importa nenhum arquivo, pacote ou configuração de
[`cafebugado/eventosBackend`](https://github.com/cafebugado/eventosBackend). A única coisa
compartilhada é o banco de dados Postgres do Supabase (schema `public`), acessado com uma
role diferente e exclusivamente para leitura.
