# AI Chatbot

A full-stack AI chatbot web application built with **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, **Prisma ORM**, **PostgreSQL (Supabase)**, **NextAuth.js**, and **Google Gemini** with real-time Server-Sent Events (SSE) streaming.

---

## Summary

This app provides a ChatGPT / Claude-style conversational interface with persistent user accounts and chat history:

- **Authentication & Route Protection**: Email/password signup, login, and logout with `bcryptjs` password hashing and JWT sessions via NextAuth.js v5. Protected routes (`/dashboard`, `/profile`, `/settings`) are guarded by Edge middleware and server-side checks.
- **Real-Time Streaming Chat**: Token-by-token responses streamed from Google Gemini over SSE, with **Stop generating** and **Regenerate response** controls, multi-turn conversation memory, auto-scroll, loading states, and `Enter` to send / `Shift+Enter` for a new line.
- **Rich Markdown Rendering**: GitHub Flavored Markdown (`remark-gfm`) with tables, lists, links, and syntax-styled code blocks featuring a one-click **Copy code** button.
- **Chat History Management**: Collapsible sidebar (desktop + mobile drawer) ordered newest-first, with **New Chat**, auto-generated titles from the first prompt, search by title, inline rename, and delete.
- **Profile & Settings**:
  - **Profile (`/profile`)**: Update display name and avatar URL, change password, or permanently delete your account.
  - **Settings (`/settings`)**: Switch between **Light** and **Dark** themes, choose between `gemini-3.5-flash-lite` and `gemini-flash-latest`, set custom system instructions, or clear all chats.
- **Security**: Server-only `GOOGLE_API_KEY`, Zod input validation across all routes, in-memory per-user rate limiting on `/api/chat` (20 requests/minute), and strict `userId` ownership checks on all conversation operations.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework** | Next.js 15 (App Router), React 19, TypeScript |
| **Styling & UI** | Tailwind CSS v4, Lucide Icons (`lucide-react`) |
| **Markdown** | `react-markdown`, `remark-gfm` |
| **Authentication** | NextAuth.js v5 (`next-auth`), `@auth/prisma-adapter`, `bcryptjs` |
| **Database & ORM** | PostgreSQL (Supabase), Prisma ORM (`@prisma/client`) |
| **AI Streaming** | Google Gemini REST API (`streamGenerateContent?alt=sse`) |
| **Validation** | Zod (`zod`) |

---

## How It Works

1. **Authentication Flow (`src/auth.ts`, `src/auth.config.ts`, `src/middleware.ts`)**
   - Users register via `POST /api/auth/signup`, which validates inputs with Zod, hashes passwords using `bcryptjs` (cost factor 12), and creates both a `User` and default `UserSettings` record in PostgreSQL.
   - Logging in validates credentials against the stored hash and issues an encrypted HTTP-only JWT session cookie (`session: { strategy: "jwt" }`).
   - `src/middleware.ts` checks `authorized()` in `src/auth.config.ts` to redirect unauthenticated users away from `/dashboard`, `/profile`, and `/settings`, and redirects logged-in users away from `/login` and `/signup`.

2. **Streaming Chat Flow (`src/app/api/chat/route.ts`, `src/lib/ai/provider.ts`)**
   - When a user sends a prompt from `ChatWorkspace.tsx`, the request is authenticated, rate-limited (`src/lib/rate-limit.ts`), and validated with Zod.
   - If no `conversationId` is provided, a new `Conversation` is created using the first message as its title (`buildConversationTitle`).
   - Up to the last 40 messages from PostgreSQL are passed to `streamAIResponse()` in `src/lib/ai/provider.ts` alongside the user's `customInstructions` and chosen model.
   - Tokens from Gemini's SSE stream are forwarded as `meta`, `delta`, and `done` SSE events to the browser. Once streaming completes (or is aborted), the assistant message is saved to the `Message` table.

3. **Data Persistence (`prisma/schema.prisma`)**
   - **`User`**: Account credentials and profile info (`id`, `name`, `email`, `password`, `image`).
   - **`UserSettings`**: Per-user `theme` (`dark` / `light`), `model`, and `customInstructions`.
   - **`Conversation`** & **`Message`**: Owner-scoped chat threads and ordered message history with cascade deletion.

---

## Project Structure

```text
ai-chatbot/
├── prisma/
│   └── schema.prisma                  # PostgreSQL models (User, Conversation, Message, UserSettings)
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── auth/[...nextauth]/route.ts
│   │   │   ├── auth/signup/route.ts   # Account registration
│   │   │   ├── chat/route.ts          # SSE streaming + rate limit
│   │   │   ├── conversations/
│   │   │   │   ├── route.ts           # List, search, create, clear all
│   │   │   │   └── [id]/route.ts      # Get, rename, delete
│   │   │   ├── profile/route.ts       # Update profile, change password, delete account
│   │   │   └── settings/route.ts      # Theme, model, custom instructions
│   │   ├── dashboard/
│   │   │   ├── page.tsx               # New chat workspace
│   │   │   └── [id]/page.tsx          # Existing conversation view
│   │   ├── login/page.tsx
│   │   ├── signup/page.tsx
│   │   ├── profile/page.tsx
│   │   ├── settings/page.tsx
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── auth/
│   │   │   ├── LoginForm.tsx
│   │   │   └── SignupForm.tsx
│   │   ├── chat/
│   │   │   ├── ChatWorkspace.tsx
│   │   │   └── MarkdownContent.tsx
│   │   ├── profile/ProfileClient.tsx
│   │   └── settings/SettingsClient.tsx
│   ├── lib/
│   │   ├── ai/provider.ts             # Swappable Gemini SSE streaming client
│   │   ├── chat-data.ts               # Server-side dashboard loader
│   │   ├── prisma.ts                  # PrismaClient singleton
│   │   ├── rate-limit.ts              # Sliding/fixed window rate limiter
│   │   └── validations.ts             # Zod schemas & model list
│   ├── types/next-auth.d.ts
│   ├── auth.config.ts
│   ├── auth.ts
│   └── middleware.ts
├── .env.example
├── next.config.ts
├── package.json
└── tsconfig.json
```

---

## Getting Started

### 1. Install Dependencies

```bash
cd ai-chatbot
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```bash
cp .env.example .env
```

```env
# PostgreSQL (Supabase Session Pooler URI recommended for IPv4 networks)
DATABASE_URL="postgresql://postgres.<project-ref>:YOUR_PASSWORD@aws-1-<region>.pooler.supabase.com:5432/postgres"

# NextAuth (generate with: npx auth secret)
AUTH_SECRET="your-auth-secret-at-least-32-characters-long"
NEXTAUTH_URL="http://localhost:3000"

# Google Gemini API Key (Google AI Studio)
GOOGLE_API_KEY="your-google-gemini-api-key"
```

### 3. Push Database Schema & Generate Prisma Client

```bash
npx prisma db push
npx prisma generate
```

### 4. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), create an account at `/signup`, and start chatting.

To inspect your database tables locally:

```bash
npx prisma studio
```

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Build the production bundle |
| `npm run start` | Start the production server |
| `npm run lint` | Run Next.js ESLint checks |
| `npm run db:push` | Push Prisma schema changes to PostgreSQL |
| `npm run db:generate` | Generate Prisma Client |

---

## Switching AI Providers

The streaming logic is isolated in `src/lib/ai/provider.ts` (`streamAIResponse`). To switch to OpenAI or Anthropic, update `streamAIResponse` to stream from that provider's SDK or REST API while yielding text chunks through the same `AsyncGenerator<string>` interface.
