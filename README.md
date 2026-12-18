# Knowledge Assistant

A React and Spring AI starter application organized as a small monorepo.

## Stack

- Frontend: React, TypeScript, Vite, Tailwind CSS v4, shadcn/ui
- Backend: Java 21, Spring Boot 4.2, Spring AI 2.1
- AI provider: OpenAI and Gemini, configured exclusively through environment variables

## Requirements

- Node.js 22.12 or newer
- Java 21

## Run locally

1. Set `OPENAI_API_KEY` in your shell. `OPENAI_MODEL` is optional and defaults to `gpt-4o-mini`.
2. Start the backend:

   ```sh
   cd backend
   ./mvnw spring-boot:run
   ```

3. In a second terminal, install frontend dependencies and start Vite:

   ```sh
   cd frontend
   npm ci
   npm run dev
   ```

Open the URL printed by Vite. Its development server proxies `/api` and `/actuator` to the backend on port 8080.

## Checks

```sh
cd frontend
npm ci
npm test
npm run lint
npm run build
```

```sh
cd backend
./mvnw test
```

The backend exposes `POST /api/chat` with a JSON body such as `{"message":"Hello"}`. The message is required and limited to 4,000 characters. Liveness/readiness health information is available at `/actuator/health`.

## Security notes

Keep API keys in environment variables or a managed secret store; never commit them. Actuator exposure is limited to health and info. The starter does not include user authentication, persistent chat history, or document retrieval, so add and review those controls before deploying it beyond a trusted development environment.
