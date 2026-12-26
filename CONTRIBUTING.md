# Contribuindo com o backendeventos-public-api

Para participar, chame um dos [líderes do projeto](https://github.com/Comunidade-Cafe-Bugado/.github/blob/main/CONTRIBUTING.md#líderes). Só quem é do time abre issues e pull requests.

## Fluxo de branches

Este repositório usa duas branches de longa duração:

- **`main`** — reflete o que está (ou vai) para produção. Protegida:
  só recebe Pull Requests vindos de `develop` ou de branches `hotfix/*`
  (para correções urgentes). Push direto é bloqueado.
- **`develop`** — branch de integração. Todo o trabalho do dia a dia
  acontece aqui. Push direto também é bloqueado; toda mudança entra via PR.

Branches de feature/correção **nascem sempre a partir de `develop`**
(nunca de `main`, exceto hotfix) e são apagadas depois do merge.

Convenção de nomes:

| Prefixo     | Uso                                                 |
|-------------|------------------------------------------------------|
| `feat/`     | nova funcionalidade                                   |
| `fix/`      | correção de bug                                       |
| `chore/`    | manutenção, build, dependências, configuração         |
| `docs/`     | documentação                                          |
| `refactor/` | refatoração sem mudança de comportamento              |
| `test/`     | testes                                                |
| `hotfix/`   | correção urgente indo direto para `main`        |

Exemplo de fluxo:

```bash
git checkout develop
git pull origin develop
git checkout -b feat/endpoint-busca-por-tag
# ... commits ...
git push -u origin feat/endpoint-busca-por-tag
# abrir PR: feat/endpoint-busca-por-tag -> develop
```

## Conventional Commits

As mensagens de commit seguem o padrão [Conventional Commits](https://www.conventionalcommits.org/pt-br/),
validado automaticamente pelo commitlint (hook `commit-msg` do Husky) antes
mesmo do push. Formato:

```
<tipo>(<escopo opcional>): <descrição no imperativo>
```

Exemplos em português:

```
feat: adiciona endpoint de listagem de eventos por tag
fix: corrige serialização de data_evento no controller de eventos
docs: atualiza README com instruções de setup local
chore: atualiza dependências de desenvolvimento
refactor: extrai validação de slug para um pipe reutilizável
test: cobre cenário de contribuidor duplicado no service
```

Tipos aceitos: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`,
`build`, `ci`, `chore`, `revert`.

**O título do PR importa:** PRs entram em `develop` por squash, então o
título do PR vira a mensagem do commit (e define a próxima versão, veja
abaixo). O check `pr-title` (`.github/workflows/pr-title.yml`) bloqueia títulos
fora do padrão, como `atualiza coisas` ou `fix: Corrige algo` (a descrição não
pode começar com maiúscula).

## Versionamento e releases

As releases são geradas automaticamente pelo [semantic-release](https://semantic-release.gitbook.io/)
(job `release` do CI, configuração em `.releaserc.json`), sempre **depois**
que `lint`, `build`, `unit-tests` e `e2e-tests` passam num push:

A versão é publicada só na `main`, como release estável (ex.: `v0.2.0`). A `develop` não gera versão.

A versão é calculada pelos commits desde a última release:

| Commits                                                   | Próxima versão                  |
|-----------------------------------------------------------|---------------------------------|
| só `fix:` / `perf:`                                       | patch: `0.2.0` → `0.2.1`        |
| algum `feat:`                                             | minor: `0.2.1` → `0.3.0`        |
| `feat!:` ou rodapé `BREAKING CHANGE:`                     | minor enquanto estivermos em `0.x`: `0.3.0` → `0.4.0` |
| só `chore` / `docs` / `test` / `ci` / `style` / `refactor` / `build` | **nenhuma release**   |

> Enquanto a API não estabilizar, breaking change **não** leva a `1.0.0`. Ir
> para `1.0.0` é uma decisão do time: remover a regra
> `{ "breaking": true, "release": "minor" }` do `.releaserc.json`.

As notas de cada release (em português, agrupadas por tipo, com link para cada
PR) ficam em **Releases** no GitHub e são postadas no `#api-github` do
Discord. Nada é commitado nas branches: não existe `CHANGELOG.md` e a versão
do `package.json` não é atualizada.

### Desfazer uma release

```bash
gh release delete vX.Y.Z --cleanup-tag
```

## Ambiente local com Docker

Para rodar a API com dados, **ninguém precisa de credencial do Supabase**. O
`docker compose` sobe um Postgres na sua máquina com o mesmo schema da
produção, dados fictícios e a mesma role somente leitura
(`public_api_readonly`). O banco de produção nunca é tocado.

Pré-requisitos: Node 22 (`.nvmrc`) e Docker Desktop (ou Docker Engine) rodando.

```bash
git clone https://github.com/Comunidade-Cafe-Bugado/backendeventos-public-api.git
cd backendeventos-public-api
cp .env.example .env     # já vem apontando para o banco local, não precisa editar
pnpm install
pnpm db:up            # sobe o Postgres em localhost:5433 com schema + seed
pnpm start:dev        # API em http://localhost:3000, Swagger em /docs
```

Para conferir se está tudo certo, com a API rodando, em outro terminal:

```bash
pnpm test:smoke       # ~22 verificações contra a API + banco local
```

### Comandos do banco local

| Comando | O que faz |
|---|---|
| `pnpm db:up` | Sobe o banco (cria e popula na primeira vez). |
| `pnpm db:down` | Para o banco, mantendo os dados. |
| `pnpm db:reset` | Apaga tudo e recria do zero (schema + seed). |
| `pnpm db:logs` | Mostra os logs do Postgres (erros de init aparecem aqui). |
| `pnpm db:psql` | Abre um `psql` como superusuário dentro do container. |
| `pnpm db:schema` | Regenera `docker/postgres/init/01-schema.sql` a partir do `schema.prisma`. |

### Como o banco local é montado

Os arquivos de `docker/postgres/init/` rodam em ordem, **só quando o volume
está vazio** (primeiro `db:up` ou depois de um `db:reset`):

| Arquivo | Conteúdo | Quem mantém |
|---|---|---|
| `01-schema.sql` | Tabelas, índices e FKs | **Gerado** do `prisma/schema.prisma` (`pnpm db:schema`). Não edite à mão. |
| `02-constraints.sql` | Defaults de `id` e CHECK constraints que o Prisma não descreve | À mão |
| `03-readonly-role.sql` | Role `public_api_readonly` (senha local `readonly_local`) | À mão |
| `04-seed.sql` | Dados fictícios. Datas relativas ao dia de criação do banco | À mão |

O seed cobre de propósito os casos das regras da API: eventos `rascunho`,
`recusado` e `em_analise` (que nunca podem aparecer), um evento passado, um
com data "A definir", álbum de galeria ligado a rascunho etc. **Nunca coloque
dados reais da produção no seed**, porque o repositório é público.

### Quando mudar o `schema.prisma`

Na mesma PR:

1. `pnpm db:schema` para regenerar o `01-schema.sql` (o job `db-schema` do CI
   falha se você esquecer).
2. Coluna nova `NOT NULL` sem default? Inclua-a nos `INSERT` do `04-seed.sql`.
   Senão o banco não sobe (o job `smoke-local` do CI também pega isso).
3. CHECK constraint ou default novo no banco real? Atualize o `02-constraints.sql`.
4. `pnpm db:reset && pnpm start:dev` e depois `pnpm test:smoke`. Se mudou a
   quantidade de registros do seed, ajuste as contagens em
   `scripts/smoke-local.mjs`.

Depois de um `git pull` que mexeu em `docker/postgres/init/`, rode
`pnpm db:reset`. O volume antigo não é atualizado sozinho.

### Problemas comuns

| Sintoma | Causa provável | Como resolver |
|---|---|---|
| `db:up` termina com "O banco local não ficou pronto" | Um `.sql` do init falhou | `pnpm db:logs`, procure `ERROR` (mostra arquivo e linha), corrija e rode `pnpm db:reset` |
| `db:up` falha logo depois de um init que deu erro | Volume ficou pela metade e o init não roda de novo | `pnpm db:reset` |
| `error during connect` / `dockerDesktopLinuxEngine` | Docker Desktop fechado | Abra o Docker Desktop e espere ficar "running" |
| `port is already allocated` na 5433 | Outra coisa usando a porta | `DB_PORT=5440 pnpm db:up` e troque a porta no `.env` |
| `db:up` sobe sem erro, mas a API cai com `P1000` / `Authentication failed ... public_api_readonly` (mesmo depois de `db:reset`) | Um PostgreSQL instalado na máquina já escuta na 5433, e a API conecta nele em vez do container. No Windows é comum: o instalador usa a 5433 quando a 5432 já está ocupada | Veja o item [Porta 5433 ocupada por outro Postgres](#porta-5433-ocupada-por-outro-postgres) |
| API cai com `P1001: Can't reach database server at localhost:...`, com o container saudável | Em algumas máquinas Windows, o Prisma não alcança o container pelo nome `localhost`, só pelo IP | Use `127.0.0.1` no lugar de `localhost` no `DATABASE_URL` e no `DIRECT_URL`, como no `.env.example` |
| `column "x" does not exist` na API | Banco criado antes de uma mudança de schema | `pnpm db:reset` |
| `/events/upcoming` vazio | Banco criado há muito tempo e as datas do seed já passaram | `pnpm db:reset` |
| `permission denied for table ...` | Algo tentou escrever no banco: a role é somente leitura **de propósito** | Esta API não escreve. Reveja o código |

#### Porta 5433 ocupada por outro Postgres

Quando um PostgreSQL instalado na máquina já escuta na 5433, o Docker às vezes
sobe o container sem reclamar. Mesmo assim, a porta 5433 da máquina responde pelo
Postgres instalado, onde a role `public_api_readonly` não existe. O sintoma é a
API cair com `P1000`, mesmo com o `db:reset` passando sem erro.

Para ver quem está escutando na porta:

```powershell
# Windows (PowerShell)
Get-NetTCPConnection -LocalPort 5433 -State Listen | % { Get-Process -Id $_.OwningProcess } | select Id, ProcessName
```

```bash
# Linux / macOS
lsof -iTCP:5433 -sTCP:LISTEN
```

Se aparecer `postgres`, a porta não é do container: no Windows, o processo do
Docker aparece como `com.docker.backend` ou `wslrelay`. Para resolver, suba o
container em outra porta:

1. Acrescente `DB_PORT=5440` ao `.env`. O `docker compose` lê esse arquivo
   sozinho, então a porta vale para todo `db:up` e `db:reset`.
2. No mesmo `.env`, troque `5433` por `5440` no `DATABASE_URL` e no `DIRECT_URL`.
3. `pnpm db:down && pnpm db:up`.

Se você não usa o Postgres instalado, outra saída é parar o serviço dele
(`services.msc` → `postgresql-x64-…`) e manter a 5433.

## Credenciais e arquivos `.env`

O repositório é **público**. Credenciais de produção existem só nas variáveis
de ambiente da Vercel e não são necessárias para desenvolver: o banco local do
Docker cobre isso.

Há duas proteções automáticas:

- **`.gitignore`:** qualquer `.env*` é ignorado, exceto o `.env.example`.
- **Hook `pre-commit` + CI:** `scripts/check-secrets.mjs` recusa o commit (e
  falha o job `lint` do CI) se encontrar:
  - um arquivo `.env*` versionado (mesmo com `git add -f`);
  - uma URL de conexão do Supabase com senha de verdade em qualquer arquivo.
    Em documentação e exemplos, use um placeholder no lugar da senha (`senha`,
    `SENHA`, `password`, `[YOUR-PASSWORD]` ou `DEFINA-UMA-SENHA-FORTE`).

Para rodar a checagem no repositório inteiro: `pnpm check:secrets`.

Se uma credencial chegou a ser commitada, **tirá-la do arquivo não basta**: ela
continua no histórico do Git. Avise quem administra o banco para **trocar a
senha** imediatamente.

## Rodando localmente antes de abrir a PR

```bash
pnpm install --frozen-lockfile
pnpm exec prisma generate
pnpm lint          # com --fix, corrige o que der automaticamente
pnpm build
pnpm test:cov      # unitários + cobertura (mínimo 80% em events/tags/contributors/gallery)
pnpm test:e2e
pnpm db:schema:check   # só se mexeu no schema.prisma
```

Os testes unitários e e2e usam o Prisma totalmente mockado, então não
precisam de banco nenhum. O `pnpm test:smoke` (seção acima) é o único que
roda contra um Postgres de verdade.

## O que o CI valida

Em todo PR e push para `develop`/`main`, o workflow `CI`
(`.github/workflows/ci.yml`) roda em paralelo:

- **`lint`** — ESLint sem `--fix` (falha se houver algo para corrigir) e
  busca de credenciais versionadas (`pnpm check:secrets`) e geração das
  notas de release (`pnpm check:release-notes`). O job `release` só roda
  depois do merge, e esta checagem pega antes uma atualização incompatível das
  ferramentas de release
- **`build`** — `prisma generate` + `nest build`
- **`unit-tests`** — testes unitários com cobertura mínima obrigatória
- **`e2e-tests`** — testes end-to-end
- **`db-schema`** — confere se `docker/postgres/init/01-schema.sql` está em
  dia com o `prisma/schema.prisma`
- **`smoke-local`** — sobe o Postgres local (schema + seed), inicia a API e
  roda `pnpm test:smoke` contra ela
- **`release`** — só em push para a `main`, depois dos
  seis acima: gera a release (veja "Versionamento e releases")

Em PRs com destino `main`, o workflow `Origem do PR`
(`.github/workflows/origem-pr.yml`) também roda e bloqueia o merge
se o PR não vier de `develop` ou de uma branch `hotfix/*`.

Um workflow separado (`CodeQL`) roda análise estática de segurança em todo
push/PR para `main`/`develop` e semanalmente — não bloqueia PRs,
mas gera alertas na aba **Security** do repositório.

## Regras de merge

| Branch | Aprovações | Checks obrigatórios | Como entra |
|---|---|---|---|
| `develop` | **1** | `lint`, `build`, `unit-tests`, `e2e-tests`, `db-schema`, `smoke-local`, `pr-title`, `Vercel` | **squash** |
| `main` | **2** | os da `develop` + `Origem do PR` | **merge commit**, nunca squash |

As conversas do review precisam estar resolvidas.

PRs de quem não é colaborador só rodam os workflows depois que um
colaborador aprovar a execução.
