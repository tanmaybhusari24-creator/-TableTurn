# TableTurn

Backend service for the TableTurn project. It is at an early stage: the current version provides the project setup, a health-check endpoint, a Docker build and a staging deployment on Render.

## Tech stack

- Node.js 22
- TypeScript
- Express
- Docker
- Render (staging)

## Project structure

```
.
├── src/
│   └── index.ts      # App entry point and /health route
├── Dockerfile
├── .dockerignore
├── .gitignore
├── package.json
├── package-lock.json
└── tsconfig.json
```

## Getting started

```bash
git clone https://github.com/tanmaybhusari24-creator/-TableTurn.git
cd ./-TableTurn
```

### Run with Docker (recommended)

Requires Docker Desktop.

```bash
docker build -t tableturn .
docker run --rm -p 3000:3000 tableturn
```

### Run without Docker

Requires Node.js 22.

```bash
npm ci
npm run build
npm start
```

The app runs at http://localhost:3000. Set the `PORT` environment variable to use a different port.

## API

| Method | Path      | Response                      |
|--------|-----------|-------------------------------|
| GET    | `/health` | `200 OK` with `{"status":"ok"}` |

## Staging

- URL: https://tableturn-staging-rngl.onrender.com
- Health check: https://tableturn-staging-rngl.onrender.com/health

Render builds the service from the `Dockerfile`. On a free instance, the first request after a period of inactivity can be slow.

## Contributing

1. Create a branch from `main`.
2. Make your changes and check that the Docker build succeeds.
3. Open a pull request.

Do not commit secrets, `.env` files or client documents.
