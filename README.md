# AI Feedback Analyzer

A full-stack customer feedback management and AI sentiment analysis web application built with React (Vite), Node.js, Express, MongoDB, Redis, and LLM APIs.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Features](#features)
3. [Technology Stack](#technology-stack)
4. [Complete Folder Structure](#complete-folder-structure)
5. [High-Level Architecture Diagram](#high-level-architecture-diagram)
6. [API Flow Diagram](#api-flow-diagram)
7. [Database Schema](#database-schema)
8. [Installation & Setup](#installation--setup)
9. [Environment Variable Configuration](#environment-variable-configuration)
10. [MongoDB Connection](#mongodb-connection)
11. [Redis Configuration & Caching Strategy](#redis-configuration--caching-strategy)
12. [AI Integration Explanation](#ai-integration-explanation)
13. [API Documentation](#api-documentation)
14. [Testing Instructions](#testing-instructions)
15. [GitHub Actions CI/CD Configuration](#github-actions-cicd-configuration)
16. [Vercel Deployment (Frontend)](#vercel-deployment-frontend)
17. [Render Deployment (Backend)](#render-deployment-backend)

---

## Project Overview

**AI Feedback Analyzer** enables product teams and businesses to collect customer feedback across products, automatically classify sentiment (`Positive`, `Negative`, or `Neutral`) using an LLM API, extract key issues and keywords, and generate executive AI summaries of recurring complaints, delivery/quality problems, and product improvement recommendations.

---

## Features

- **JWT Authentication & Role-Based Access Control (RBAC)**:
  - User registration and login with `bcryptjs` password hashing.
  - Protected API routes and role-based permissions (`user` and `admin`).
  - Feedback ownership enforcement (users can edit/delete only their own feedback; admins can manage all feedback, products, and user roles).
- **Interactive Analytics Dashboard**:
  - Total, Positive, Negative, and Neutral feedback metrics.
  - Sentiment distribution donut/pie chart and time-series feedback trend line chart via Recharts.
  - Recent feedback feed and frequently reported issues list.
- **Feedback Management**:
  - Search by text, AI summary, or keywords.
  - Filter by Product, Category, and AI Sentiment.
  - Paginated table with inline Edit modal, Delete confirmation, and **Retry AI** action for pending analyses.
- **Automated AI Sentiment Classification & Insights**:
  - Real-time LLM classification on feedback submission and updates.
  - Graceful fallback: if the LLM API is unavailable, feedback is safely stored with `analysisStatus: "pending"` so it can be retried later.
  - AI Insights page summarizing common complaints, quality issues, delivery issues, customer suggestions, and improvement recommendations.
- **Redis Caching Layer**:
  - Caches dashboard analytics (`analytics:dashboard`) and AI issue summaries (`ai:summary`) with a 5-minute (300s) TTL.
  - Automatically invalidates cached keys on feedback/product mutations.
  - Falls back cleanly to MongoDB if Redis is unavailable.
- **Security Hardening**:
  - `helmet` HTTP security headers, `express-rate-limit` throttling, input validation with `express-validator`, NoSQL operator sanitization, and centralized error handling.

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React.js (Vite), HTML5, CSS3, JavaScript, Axios, React Router DOM, Recharts |
| **Backend** | Node.js, Express.js, Mongoose, JWT (`jsonwebtoken`), `bcryptjs`, `helmet`, `express-rate-limit`, `express-validator` |
| **Database** | MongoDB / MongoDB Atlas |
| **Caching** | Redis (`redis` v4+) |
| **AI / LLM** | Google Gemini API or OpenAI-compatible Chat Completions API via Axios |
| **Testing** | Jest, Supertest, `mongodb-memory-server` |
| **CI/CD & Hosting** | GitHub Actions, Vercel (Frontend), Render (Backend), MongoDB Atlas, Managed Redis |

---

## Complete Folder Structure

```text
AI_Feedback_Analyzer/
|-- .github/
|   |-- workflows/
|       |-- ci.yml
|-- Backend/
|   |-- config/
|   |   |-- db.js
|   |   |-- env.js
|   |   |-- redis.js
|   |-- controllers/
|   |   |-- aiController.js
|   |   |-- analyticsController.js
|   |   |-- authController.js
|   |   |-- feedbackController.js
|   |   |-- productController.js
|   |   |-- userController.js
|   |-- middleware/
|   |   |-- authMiddleware.js
|   |   |-- errorMiddleware.js
|   |   |-- rateLimiter.js
|   |   |-- validateMiddleware.js
|   |-- models/
|   |   |-- Feedback.js
|   |   |-- Product.js
|   |   |-- User.js
|   |-- routes/
|   |   |-- aiRoutes.js
|   |   |-- analyticsRoutes.js
|   |   |-- authRoutes.js
|   |   |-- feedbackRoutes.js
|   |   |-- productRoutes.js
|   |   |-- userRoutes.js
|   |-- services/
|   |   |-- aiService.js
|   |   |-- analyticsService.js
|   |-- tests/
|   |   |-- auth.test.js
|   |   |-- feedback.test.js
|   |   |-- setup.js
|   |-- utils/
|   |   |-- seed.js
|   |-- app.js
|   |-- server.js
|   |-- package.json
|   |-- .env.example
|-- Frontend/
|   |-- src/
|   |   |-- components/
|   |   |   |-- AuthContext.jsx
|   |   |   |-- Icons.jsx
|   |   |   |-- Layout.jsx
|   |   |   |-- LoadingSpinner.jsx
|   |   |   |-- ProtectedRoute.jsx
|   |   |   |-- SentimentBadge.jsx
|   |   |   |-- Sidebar.jsx
|   |   |-- pages/
|   |   |   |-- AddFeedbackPage.jsx
|   |   |   |-- AiInsightsPage.jsx
|   |   |   |-- DashboardPage.jsx
|   |   |   |-- FeedbackManagementPage.jsx
|   |   |   |-- LoginPage.jsx
|   |   |   |-- ProductManagementPage.jsx
|   |   |   |-- ProfilePage.jsx
|   |   |   |-- RegisterPage.jsx
|   |   |-- services/
|   |   |   |-- aiService.js
|   |   |   |-- analyticsService.js
|   |   |   |-- api.js
|   |   |   |-- authService.js
|   |   |   |-- feedbackService.js
|   |   |   |-- productService.js
|   |   |-- App.css
|   |   |-- App.jsx
|   |   |-- main.jsx
|   |-- index.html
|   |-- package.json
|   |-- vercel.json
|   |-- vite.config.js
|   |-- .env.example
|-- render.yaml
|-- .gitignore
|-- README.md
```

---

## High-Level Architecture Diagram

```mermaid
flowchart LR
    User["Customer / Admin Browser"] --> ReactApp["React + Vite Frontend (Vercel)"]
    ReactApp -->|"HTTPS REST + JWT"| ExpressAPI["Node.js + Express API (Render)"]
    ExpressAPI -->|"Read / Write Documents"| MongoDB["MongoDB Atlas"]
    ExpressAPI -->|"Cache Lookup / Invalidation (5m TTL)"| Redis["Managed Redis"]
    ExpressAPI -->|"Sentiment & Summary Prompts"| LLM["LLM API (Gemini / OpenAI)"]
```

---

## API Flow Diagram

```mermaid
sequenceDiagram
    actor User
    participant FE as React Frontend
    participant API as Express Backend
    participant AI as LLM API
    participant DB as MongoDB
    participant Cache as Redis Cache

    User->>FE: Submit product feedback & rating
    FE->>API: POST /api/feedback (JWT Bearer)
    API->>API: Validate & sanitize input
    API->>AI: Classify sentiment, mainIssue, keywords
    alt AI API available
        AI-->>API: Structured JSON analysis
        API->>DB: Save feedback (analysisStatus: completed)
    else AI API unavailable / error
        API->>DB: Save feedback (sentiment: Pending, analysisStatus: pending)
    end
    API->>Cache: Invalidate analytics:dashboard & ai:summary
    API-->>FE: 201 Created + feedback payload

    User->>FE: Open Dashboard / AI Insights
    FE->>API: GET /api/analytics or /api/ai/summary
    API->>Cache: Check cached key
    alt Cache Hit
        Cache-->>API: Return cached JSON
    else Cache Miss
        API->>DB: Aggregate metrics / feedback records
        API->>Cache: Store result (EX = 300s)
    end
    API-->>FE: 200 OK + analytics/insights
```

---

## Database Schema

### `User` (`Backend/models/User.js`)
| Field | Type | Notes |
| --- | --- | --- |
| `name` | String | Required, 2–80 chars |
| `email` | String | Required, unique, lowercase |
| `password` | String | Required, bcrypt-hashed, `select: false` |
| `role` | String | Enum: `user` (default), `admin` |
| `createdAt` | Date | Auto-generated timestamp |

### `Product` (`Backend/models/Product.js`)
| Field | Type | Notes |
| --- | --- | --- |
| `name` | String | Required, 2–120 chars |
| `category` | String | Required, max 60 chars |
| `description` | String | Optional, max 500 chars |
| `createdBy` | ObjectId | Ref: `User` |
| `createdAt` | Date | Auto-generated timestamp |

### `Feedback` (`Backend/models/Feedback.js`)
| Field | Type | Notes |
| --- | --- | --- |
| `userId` | ObjectId | Ref: `User`, required |
| `productId` | ObjectId | Ref: `Product`, required |
| `feedbackText` | String | Required, 5–2000 chars |
| `rating` | Number | Required, integer 1–5 |
| `sentiment` | String | Enum: `Positive`, `Negative`, `Neutral`, `Pending` |
| `mainIssue` | String | Primary issue/highlight extracted by AI |
| `keywords` | `[String]` | Important extracted keywords |
| `aiSummary` | String | Concise AI-generated feedback summary |
| `analysisStatus` | String | Enum: `pending`, `completed`, `failed` |
| `createdAt` / `updatedAt` | Date | Auto-managed Mongoose timestamps |

---

## Installation & Setup

### Prerequisites
- **Node.js** v20+ and **npm**
- **MongoDB** (local MongoDB Community Server or MongoDB Atlas URI)
- **Redis** (optional for local dev; app falls back gracefully to MongoDB if omitted)
- **Gemini API Key** or **OpenAI API Key** (optional; app saves pending status if omitted)

### Backend Setup

```bash
cd Backend
npm install
cp .env.example .env
# Edit Backend/.env with your MONGO_URI, JWT_SECRET, and optional REDIS_URL / LLM keys
```

Optionally seed sample users, products, and feedback (after setting `SEED_ADMIN_PASSWORD` and `SEED_USER_PASSWORD` in `Backend/.env`):

```bash
npm run seed
```

Start the backend server:

```bash
npm run dev
```

The API runs on `http://localhost:5000`.

### Frontend Setup

```bash
cd Frontend
npm install
cp .env.example .env
# Ensure VITE_API_URL=http://localhost:5000/api (or use the built-in Vite proxy)
npm run dev
```

The frontend runs on `http://localhost:5173`.

---

## Environment Variable Configuration

### Backend (`Backend/.env`)
| Variable | Description | Default / Example |
| --- | --- | --- |
| `PORT` | Express server port | `5000` |
| `NODE_ENV` | Runtime mode (`development`, `production`, `test`) | `development` |
| `FRONTEND_URL` | Allowed CORS origin(s), comma-separated | `http://localhost:5173` |
| `MONGO_URI` | MongoDB or MongoDB Atlas connection string | `mongodb://127.0.0.1:27017/ai_feedback_analyzer` |
| `JWT_SECRET` | Secret key used to sign/verify JWT tokens | Required in dev/prod |
| `JWT_EXPIRES_IN` | JWT expiration duration | `7d` |
| `REDIS_URL` | Redis connection URL (optional) | `redis://127.0.0.1:6379` |
| `CACHE_TTL_SECONDS` | Redis TTL in seconds | `300` |
| `LLM_PROVIDER` | `gemini` or `openai` | `gemini` |
| `GEMINI_API_KEY` | Google Gemini API key | Optional |
| `GEMINI_MODEL` | Gemini model name | `gemini-2.0-flash` |
| `OPENAI_API_KEY` | OpenAI API key | Optional |
| `OPENAI_MODEL` | OpenAI model name | `gpt-4o-mini` |
| `OPENAI_BASE_URL` | OpenAI-compatible base URL | `https://api.openai.com/v1` |

### Frontend (`Frontend/.env`)
| Variable | Description | Example |
| --- | --- | --- |
| `VITE_API_URL` | Backend REST API base URL | `http://localhost:5000/api` |

---

## MongoDB Connection

Connection logic lives in `Backend/config/db.js`. Provide either a local URI (`mongodb://127.0.0.1:27017/ai_feedback_analyzer`) or a **MongoDB Atlas** SRV string (`mongodb+srv://<user>:<password>@<cluster>.mongodb.net/ai_feedback_analyzer?retryWrites=true&w=majority`) in `MONGO_URI`.

---

## Redis Configuration & Caching Strategy

Redis integration is implemented in `Backend/config/redis.js`:

- **Cached Keys**:
  - `analytics:dashboard`: Dashboard summary counts, sentiment pie distribution, time-series trends, frequent issues, and recent feedback.
  - `ai:summary`: Structured executive AI insights summary across recent feedback.
- **Expiration**: Both keys use a **5-minute TTL** (`EX: 300` seconds).
- **Cache Invalidation**: `invalidateFeedbackCaches()` deletes `analytics:dashboard` and `ai:summary` whenever feedback is created, updated, deleted, or re-analyzed, as well as when products are modified.
- **Resilience**: If `REDIS_URL` is unset or Redis is unreachable, `getCache` returns `null` and `setCache` no-ops cleanly so MongoDB serves requests without crashing the server.

---

## AI Integration Explanation

Implemented in `Backend/services/aiService.js`:

1. **Input Validation**: Express validators check `productId`, `rating` (1–5), and `feedbackText` (5–2000 chars) before calling the AI service.
2. **LLM Prompting**: Sends product context, rating, and feedback text to the configured LLM (`Gemini` or `OpenAI`), requesting strict JSON (`sentiment`, `mainIssue`, `keywords`, `summary`).
3. **Failure Handling**: All LLM calls run with a configurable timeout (`LLM_TIMEOUT_MS`). If the API key is missing, rate-limited, or unreachable, feedback is still persisted in MongoDB with `analysisStatus: "pending"` and `sentiment: "Pending"`. Users can retry classification anytime via `POST /api/ai/analyze`.
4. **AI Summary (`GET /api/ai/summary`)**: Synthesizes overall sentiment analysis, common complaints, frequently reported issues, AI-generated summaries, customer suggestions, product quality issues, delivery issues, satisfaction trends, and product improvement recommendations.

---

## API Documentation

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new user (`{ name, email, password }`).
- `POST /api/auth/login` — Authenticate and receive JWT (`{ email, password }`).
- `GET /api/auth/me` — Fetch current authenticated user profile (Protected).
- `PUT /api/auth/profile` — Update name or password (Protected).

### Users (`/api/users`) — *Admin Only*
- `GET /api/users` — List all registered users.
- `PUT /api/users/:id/role` — Update a user's role (`user` or `admin`).

### Products (`/api/products`)
- `GET /api/products` — List products with `?search=`, `?category=`, `?page=`, `?limit=` (Protected).
- `POST /api/products` — Create a product (Admin only).
- `PUT /api/products/:id` — Update a product (Admin only).
- `DELETE /api/products/:id` — Delete a product (Admin only).

### Feedback (`/api/feedback`)
- `GET /api/feedback` — List feedback with `?search=`, `?productId=`, `?category=`, `?sentiment=`, `?page=`, `?limit=` (Protected).
- `POST /api/feedback` — Submit feedback and run AI sentiment classification (Protected).
- `GET /api/feedback/:id` — Fetch single feedback item (Protected).
- `PUT /api/feedback/:id` — Update feedback and re-run AI analysis (Owner or Admin).
- `DELETE /api/feedback/:id` — Delete feedback (Owner or Admin).

### AI Analysis (`/api/ai`)
- `POST /api/ai/analyze` — Retry AI analysis for `{ feedbackId }` or analyze raw `{ feedbackText, rating }` (Protected).
- `GET /api/ai/summary` — Retrieve cached or freshly generated AI insights summary; pass `?refresh=true` to regenerate (Protected).

### Analytics (`/api/analytics`)
- `GET /api/analytics` — Retrieve cached or live dashboard analytics; pass `?refresh=true` to bypass cache (Protected).

---

## Testing Instructions

The test suite uses **Jest**, **Supertest**, and **mongodb-memory-server**, with external LLM HTTP calls (`axios`) mocked and Redis disabled in test mode—meaning **no real API keys or running Redis/MongoDB instances are required**.

```bash
cd Backend
npm test
```

Covered test scenarios:
- Successful user registration and bcrypt password hashing
- Invalid input validation (`400 Bad Request`)
- Successful login and invalid credentials (`401 Unauthorized`)
- Unauthorized access to protected routes (`401`) and non-admin restriction (`403`)
- Feedback creation with mocked LLM classification
- Search, filtering, and pagination on feedback retrieval
- Ownership authorization (preventing users from modifying/deleting others' feedback while allowing admins)
- Graceful AI service failure (`analysisStatus: "pending"`) and retry via `POST /api/ai/analyze`
- Dashboard analytics & AI summary fallback without Redis or live LLM access

---

## GitHub Actions CI/CD Configuration

The workflow file at `.github/workflows/ci.yml` runs on every `push` and `pull_request` to `main`:
1. Installs Backend and Frontend dependencies.
2. Runs `npm run check` (Backend syntax verification).
3. Runs `npm audit --omit=dev --audit-level=high` on both Backend and Frontend.
4. Executes the Jest + Supertest automated test suite (`npm test`).
5. Builds the React frontend (`npm run build`).
6. On pushes to `main` where all checks succeed, triggers production deployment to **Vercel** and **Render** using repository secrets:
   - `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`
   - `RENDER_DEPLOY_HOOK_URL`

---

## Vercel Deployment (Frontend)

1. Push the repository to GitHub.
2. In **Vercel**, import the repository and set the **Root Directory** to `Frontend`.
3. Build settings:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
4. Add environment variable:
   - `VITE_API_URL` = `https://<your-render-backend>.onrender.com/api`
5. `Frontend/vercel.json` is preconfigured to rewrite all routes to `/index.html` for React Router SPA navigation.

---

## Render Deployment (Backend)

1. Provision a **MongoDB Atlas** cluster and a managed **Redis** instance (e.g. Upstash Redis or Render Key Value).
2. In **Render**, create a **Web Service** (or use `render.yaml` Blueprint) pointing to this repository:
   - **Root Directory**: `Backend`
   - **Runtime**: `Node`
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/api/health`
3. Configure environment variables in Render Dashboard:
   - `NODE_ENV=production`
   - `MONGO_URI=<your-mongodb-atlas-uri>`
   - `REDIS_URL=<your-managed-redis-url>`
   - `JWT_SECRET=<strong-random-secret>`
   - `FRONTEND_URL=https://<your-vercel-app>.vercel.app`
   - `LLM_PROVIDER=gemini` (or `openai`)
   - `GEMINI_API_KEY=<your-gemini-key>` (or `OPENAI_API_KEY`)
4. Copy the Render **Deploy Hook URL** into GitHub Secrets as `RENDER_DEPLOY_HOOK_URL` to enable automatic CI/CD deployment after tests pass.

