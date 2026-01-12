# AI Career Tailor (Next.js App Router)

## Quickstart

1. Copy environment variables:
   - `copy .env.example .env.local`
2. Run the dev server:
   - `npm run dev`

## Auth

Google OAuth / NextAuth has been removed for now (you can add it back later).

## OpenRouter (AI)

Set `OPENROUTER_API_KEY` in `.env.local` to enable `/api/ai/generate`.
This project calls the OpenRouter OpenAI-compatible endpoint at `https://openrouter.ai/api/v1/chat/completions`.

Auth route handler lives at `src/app/api/auth/[...nextauth]/route.ts`.

## API Routes

App Router route handlers live under `src/app/api/**/route.ts`.

Example:
- `GET /api/health` → `src/app/api/health/route.ts`

## Local Storage

Use client components for browser-only APIs like `localStorage`.

Example hook:
- `src/hooks/useLocalStorage.ts`
