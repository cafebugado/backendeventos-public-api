# API Pública de Eventos

[![CI](https://github.com/Comunidade-Cafe-Bugado/backendeventos-public-api/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/Comunidade-Cafe-Bugado/backendeventos-public-api/actions/workflows/ci.yml)
[![Licença: MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-blue.svg)](LICENSE)

API somente leitura que fornece os dados do [site de eventos](https://github.com/Comunidade-Cafe-Bugado/eventos) da Comunidade Café Bugado. O cadastro e a aprovação dos eventos ficam em outra API, a [eventosBackend](https://github.com/Comunidade-Cafe-Bugado/eventosBackend).

**Documentação interativa: [v3.api.eventoscafebugado.cafebugado.com.br/docs](https://v3.api.eventoscafebugado.cafebugado.com.br/docs)**

## Funcionalidades

- Eventos publicados, próximos, em destaque e recomendados
- Busca de um evento por slug ou id, com as tags
- Tags, contribuidores e galeria de fotos
- Cache HTTP e limite de requisições por IP
- Acesso ao banco com uma role que só permite leitura

## Tecnologias

Node.js, NestJS, TypeScript, Prisma, PostgreSQL (Supabase), Vitest e Docker.

## Como rodar

Você precisa do [Node.js](https://nodejs.org/) 22, do [pnpm](https://pnpm.io/pt/installation) e do [Docker](https://www.docker.com/). O banco local já vem com dados fictícios, sem precisar de credenciais.

```bash
git clone https://github.com/Comunidade-Cafe-Bugado/backendeventos-public-api.git
cd backendeventos-public-api
pnpm install
cp .env.example .env
pnpm db:up
pnpm start:dev
```

Abra http://localhost:3000/docs. As variáveis de ambiente estão descritas no [`.env.example`](.env.example).

## Comandos

| Comando | O que faz |
|---|---|
| `pnpm start:dev` | Inicia a API em modo de desenvolvimento |
| `pnpm build` | Gera a versão de produção |
| `pnpm db:up` | Sobe o banco local |
| `pnpm db:reset` | Recria o banco local do zero |
| `pnpm test` | Roda os testes unitários |
| `pnpm test:e2e` | Roda os testes de ponta a ponta |
| `pnpm test:smoke` | Testa a API em execução com o banco local |
| `pnpm lint` | Verifica o código e corrige o que for possível |

## Documentação

A [wiki](https://github.com/Comunidade-Cafe-Bugado/backendeventos-public-api/wiki) tem a arquitetura, a lista de rotas, o modelo de dados, a segurança, os testes e a publicação.

## Contribuição

Para participar, chame um dos [líderes do projeto](https://github.com/Comunidade-Cafe-Bugado/.github/blob/main/CONTRIBUTING.md#líderes). Depois, crie sua branch a partir da `develop` e abra o pull request para ela. O passo a passo está no [guia deste projeto](CONTRIBUTING.md).

Encontrou um problema? Quem é do time pode abrir uma [issue](https://github.com/Comunidade-Cafe-Bugado/backendeventos-public-api/issues). Para falhas de segurança, use o [relato privado](https://github.com/Comunidade-Cafe-Bugado/backendeventos-public-api/security/advisories/new).

## Autores

- Dario Reis ([@darioreisjr](https://github.com/darioreisjr))

Veja também [todas as pessoas que contribuíram](https://github.com/Comunidade-Cafe-Bugado/backendeventos-public-api/graphs/contributors).

## Licença

Distribuído sob a licença [MIT](LICENSE). Feito pela [Comunidade Café Bugado](https://cafebugado.com.br).
