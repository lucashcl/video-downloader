# Video Downloader

Projeto para estudo de arquitetura orientada a eventos (Event-Driven Architecture) em pequena escala.

## Descricao do Projeto

Este projeto foi desenvolvido para que eu pudesse aprender melhor Event-Driven Architecture em um cenario menor, controlado e pratico.

A ideia central e modelar um fluxo assincorno completo de downloads (video e audio), onde cada etapa emite atualizacoes de estado e o sistema reage a esses eventos.

Com isso, consigo praticar conceitos como:

- Processamento assincorno com workers.
- Atualizacao de progresso em tempo real com SSE.
- Persistencia e retomada de jobs com MongoDB.
- Reprocessamento de falhas (retry) e controle de estado dos jobs.

## Arquitetura

- `api/`: backend em Node.js + TypeScript + Express.
- `client/`: app React Router (template inicial; ainda nao integrado ao fluxo da API).
- `docker-compose.yml`: sobe API e banco MongoDB.

Fluxo resumido:

1. Cliente envia `POST /downloads` com `url` e `type`.
2. API cria/enfileira um job no banco.
3. Worker processa o download com `yt-dlp`.
4. API atualiza progresso/status no MongoDB.
5. Cliente acompanha por `GET /downloads/:id/sse`.
6. Quando concluir, cliente baixa por `GET /downloads/:id/file`.

## Stack

- API: Express, TypeScript, MongoDB Driver, Zod, Worker Threads, `ytdlp-nodejs`
- Infra: Docker, Docker Compose
- Frontend: React 19 + React Router 7 + Vite

## Pre-requisitos

- Node.js 20+
- npm 10+
- Docker + Docker Compose (opcional, mas recomendado)

## Configuracao da API

A API le variaveis de ambiente em `api/.env`.

Variaveis esperadas:

- `PORT` (padrao: `3000`)
- `NODE_ENV` (`development` ou `production`)
- `DATABASE_URL` (obrigatoria)
- `API_KEY` (obrigatoria)
- `DOWNLOADS_DIR` (padrao: `~/downloads`)

Exemplo:

```env
PORT=3000
NODE_ENV=development
DATABASE_URL=mongodb://admin:password@localhost:27017/video_downloader?authSource=admin
API_KEY=change-me
DOWNLOADS_DIR=C:/Users/seu-usuario/Downloads/video-downloader
```

## Rodando Localmente (sem Docker)

Instalar dependencias na raiz (workspaces):

```bash
npm install
```

Subir apenas a API em modo dev:

```bash
npm run dev --workspace api
```

Opcional: subir o client (estado inicial/template):

```bash
npm run dev --workspace client
```

## Rodando com Docker Compose

```bash
docker compose up --build
```

Servicos:

- API: `http://localhost:3000`
- MongoDB: `mongodb://admin:password@localhost:27017`

Observacao: no container da API, os arquivos baixados sao gravados em `/app/downloads`.

## API

Todas as rotas exigem header:

```http
x-api-key: <sua-chave>
```

### Healthcheck

```http
GET /
```

Resposta:

```json
"ok"
```

### Criar download

```http
POST /downloads
Content-Type: application/json
x-api-key: <sua-chave>
```

Body:

```json
{
	"url": "https://www.youtube.com/watch?v=...",
	"type": "video"
}
```

`type`: `video` ou `audio`.

Resposta (`202`): job criado/enfileirado.

### Listar downloads

```http
GET /downloads
```

Retorna estrutura paginada (pagina padrao 1, pageSize 10):

```json
{
	"data": [],
	"total": 0,
	"page": 1,
	"pageSize": 10,
	"hasNextPage": false
}
```

### Buscar download por id

```http
GET /downloads/:id
```

### Acompanhar progresso em tempo real (SSE)

```http
GET /downloads/:id/sse
```

Exemplo com curl:

```bash
curl -N \
	-H "x-api-key: change-me" \
	http://localhost:3000/downloads/<id>/sse
```

### Baixar arquivo pronto

```http
GET /downloads/:id/file
```

Regras:

- `409` se ainda nao concluiu.
- `404` se job/arquivo nao existir.
- Download direto quando `status = completed` e `outputPath` valido.

### Reprocessar download com falha

```http
POST /downloads/:id/retry
```

Regras:

- Apenas jobs com `status = failed` podem ser reenfileirados.
- `400` para status invalido.
- `404` se id nao existir.

## Modelo de Job

```ts
type Job = {
	id: string;
	url: string;
	type: "video" | "audio";
	status: "pending" | "progress" | "completed" | "cancelled" | "failed";
	progress: number;
	error: string | null;
	outputPath: string | null;
	createdAt: Date;
	updatedAt: Date;
}
```

## Comportamentos Importantes

- Idempotencia: requests com mesma combinacao (`url`, `type`) retornam o job existente.
- Worker pool com concorrencia configurada para 3 workers.
- API tenta retomar jobs `pending`/`progress` ao iniciar.
- Atualizacao de progresso e logs do worker sao enviados continuamente.

## Roadmap

- Enviar arquivo baixado para S3.
