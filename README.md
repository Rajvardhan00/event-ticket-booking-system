# EventBook — Event Ticket Booking System

A full-stack **Event Ticket Booking System** built using strict **Test-Driven Development (TDD)** (`Red → Green → Refactor`), layered backend architecture, atomic SQLite transactions via Prisma, and a responsive React + TypeScript + Tailwind CSS single-page application.

---

## Table of Contents

- [Project Overview & Architecture](#project-overview--architecture)
- [Approved Design Decisions & Assumptions](#approved-design-decisions--assumptions)
- [API Contract](#api-contract)
- [Local Setup & Running](#local-setup--running)
- [Seeded Demo Credentials](#seeded-demo-credentials)
- [Application Screenshots](#application-screenshots)
- [Test Report](#test-report)
- [My AI Usage](#my-ai-usage)

---

## Project Overview & Architecture

### Repository Layout

```text
├── backend/       # Node.js, TypeScript, Express, Prisma (SQLite), Zod, JWT, bcrypt, Vitest + Supertest
├── frontend/      # React, TypeScript, Vite, Tailwind CSS, React Router, Vitest + RTL
├── docs/          # Screenshots (docs/assessment.pdf is excluded via .gitignore)
├── prompts/       # Verbatim AI session transcripts (session-1 & session-2)
└── README.md
```

### Backend Design (`/backend`)

- **Layered Separation**: `routes/` → `controllers/` → `services/` → `repositories/`, with Zod request validation (`validators/`) and one central error-handling middleware (`middleware/errorHandler.ts`).
- **Injectable Clock (`src/utils/clock.ts`)**: All time-sensitive rules (upcoming event filtering, past-date rejection, started-event booking/cancellation/add-seats guards) read `clock.now()` rather than calling `new Date()` inline, making boundary behavior deterministically testable.
- **Atomic Concurrency (`src/repositories/bookingRepository.ts` & `src/utils/sqliteRetry.ts`)**: Ticket booking and booking cancellation run inside `prisma.$transaction(...)` using conditional `updateMany` statements first (`seatsAvailable >= tickets` & `dateTime > now` for booking; `status === 'CONFIRMED'` for cancellation) plus transient SQLite lock/conflict retry logic so parallel requests never oversell, double-refund, or throw `500`.

### Frontend Design (`/frontend`)

- **Pages & Flows**:
  - `LoginPage` & `RegisterPage`: JWT auth flow storing session in `localStorage` via `AuthContext`.
  - `DashboardPage`: Upcoming events grid, multi-criteria search/filter bar, and `BookingModal` with live INR total calculation. Book button is disabled when an event is sold out or has already started.
  - `MyBookingsPage`: Lists user bookings with status badges, booking timestamps, and conditional **Cancel** button (only shown for `CONFIRMED` bookings whose event has not started).
  - `AdminEventsPage`: Protected `ADMIN`-only console to create, edit, delete events, and add seats.

---

## Approved Design Decisions & Assumptions

1. **Deleting an Event with Bookings**: Returns `409 Conflict` if any booking (including `CANCELLED`) exists for that event, preserving audit history.
2. **Currency (INR)**: The backend stores and transfers monetary values as **integer paise** (`pricePaise`, `totalPricePaise`). The frontend formats amounts in INR (`₹`) and accepts rupee inputs, converting to integer paise before sending payloads.
3. **Search Excludes Started Events**: `GET /api/events/search` always excludes events whose `dateTime <= clock.now()`.
4. **Strict Registration Schema**: `POST /api/auth/register` uses Zod `.strict()`, rejecting `role` or any unknown field with `400 Bad Request`. Admin accounts are provisioned via database seed (`prisma/seed.ts`).
5. **Adding Seats to Started Events**: `POST /api/events/:id/add-seats` on an event that has already started returns `409 Conflict`.
6. **Past Event Dates**: Creating an event or updating an event's `dateTime` to a past/current time (`<= clock.now()`) returns `400 Bad Request`.
7. **Atomic Transactions**: Bookings and cancellations run atomically inside Prisma transactions with zero `500` responses under concurrent requests.
8. **Case-Insensitive & Normalized Search**: Event `category` is trimmed and lowercased on save and search; search performs case-insensitive matching on `name`, `venue`, and `category`.
9. **UTC API / Local UI Dates**: All API timestamps and `YYYY-MM-DD` date filters operate in UTC (`YYYY-MM-DD` expands to `00:00:00.000Z`–`23:59:59.999Z`). The frontend converts user-selected local date ranges to UTC start/end of the user's local day and renders timestamps in the user's local timezone.
10. **Clean Architecture**: Routes, controllers, services, repositories, central error handler, and injectable `Clock`.

---

## API Contract

All `/api/events/*` and `/api/bookings/*` routes require `Authorization: Bearer <jwt>`. Missing or invalid tokens return `401`. Non-admin access to admin-only routes returns `403`.

| Method & Path | Access | Description | Key Status Codes |
| :--- | :--- | :--- | :--- |
| `GET /api/health` | Public | API & SQLite connectivity check | `200` |
| `POST /api/auth/register` | Public | Register a `USER` (strict schema) | `201`, `400`, `409` |
| `POST /api/auth/login` | Public | Authenticate and receive JWT | `200`, `400`, `401` |
| `GET /api/auth/me` | Authenticated | Return current user profile | `200`, `401` |
| `GET /api/events` | Authenticated | List upcoming events (`dateTime > now`) | `200`, `401` |
| `GET /api/events/search` | Authenticated | Filter upcoming events (`name`, `venue`, `category`, `dateFrom`, `dateTo`, `minPricePaise`, `maxPricePaise`) | `200`, `400`, `401` |
| `POST /api/events` | Admin | Create an upcoming event | `201`, `400`, `401`, `403`, `409` |
| `PUT /api/events/:id` | Admin | Update event details | `200`, `400`, `401`, `403`, `404`, `409` |
| `DELETE /api/events/:id` | Admin | Delete event (blocked if any booking exists) | `200`, `401`, `403`, `404`, `409` |
| `POST /api/events/:id/add-seats` | Admin | Add seats to an upcoming event | `200`, `400`, `401`, `403`, `404`, `409` |
| `POST /api/events/:id/book` | Authenticated | Book whole-number tickets atomically | `201`, `400`, `401`, `404`, `409` |
| `GET /api/bookings/me` | Authenticated | List logged-in user's bookings | `200`, `401` |
| `POST /api/bookings/:id/cancel` | Booking Owner | Cancel own booking before event starts | `200`, `400`, `401`, `403`, `404`, `409` |

---

## Local Setup & Running

### Prerequisites

- **Node.js** `v20+` (verified on `v22.14.0`) and **npm** `v10+`

### 1. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
npx prisma migrate dev
npm run seed
npm run dev
```

The backend runs on `http://localhost:4000` (with SQLite stored at `backend/prisma/dev.db`).

### 2. Frontend Setup

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

The Vite dev server runs on `http://localhost:5173` and proxies `/api/*` requests to `http://localhost:4000`.

### 3. Running Tests & Builds

```bash
# Backend tests (uses isolated backend/prisma/test.db) + coverage + build
cd backend
npm test
npm run test:coverage
npm run build

# Frontend tests (Vitest + React Testing Library) + coverage + build
cd frontend
npm test
npm run test:coverage
npm run build
```

---

## Seeded Demo Credentials

Running `npm run seed` in `/backend` creates:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@eventbook.in` | `Admin@123` |
| **User** | `user@eventbook.in` | `User@123` |

---

## Application Screenshots

### 1. Sign In
![Sign In Screen](docs/screenshots/01-login.png)

### 2. Upcoming Events Dashboard & Filters
![Upcoming Events Dashboard](docs/screenshots/02-dashboard.png)

### 3. Booking Modal (Live INR Total)
![Booking Modal](docs/screenshots/03-booking-modal.png)

### 4. My Bookings (Conditional Cancel)
![My Bookings](docs/screenshots/04-my-bookings.png)

### 5. Admin Event Management
![Admin Event Management](docs/screenshots/05-admin-events.png)

---

## Test Report

### Backend (`vitest run --coverage` against isolated `backend/prisma/test.db`)

- **Test Files**: `4 passed (4)` (`health.test.ts`, `auth.test.ts`, `events.test.ts`, `bookings.test.ts`)
- **Tests**: `37 passed (37)` — includes JWT/role guards, strict schema rejection, UTC date-range and case-insensitive search, injectable `Clock` time boundaries, delete-with-bookings `409`, add-seats-on-started `409`, and parallel `Promise.all` booking & cancellation concurrency race tests (zero `500`s).
- **Coverage Summary**:
  - Statements: **91.93%**
  - Branches: **85.71%**
  - Functions: **98.83%**
  - Lines: **91.93%**

### Frontend (`vitest run --coverage` with React Testing Library & jsdom)

- **Test Files**: `6 passed (6)` (`formatters.test.ts`, `App.test.tsx`, `AuthPages.test.tsx`, `DashboardPage.test.tsx`, `MyBookingsPage.test.tsx`, `AdminEventsPage.test.tsx`)
- **Tests**: `17 passed (17)` — covers INR paise/rupee conversion, local-to-UTC date bound conversion, auth forms & redirects, role-based route protection, disabled Book states (sold out / started), booking modal, conditional Cancel button, and admin CRUD + add seats.
- **Coverage Summary**:
  - Statements: **94.55%**
  - Branches: **81.33%**
  - Functions: **96.25%**
  - Lines: **94.55%**

### Live End-to-End Browser Verification

Verified against the running Express + SQLite backend (`http://localhost:4000`) and Vite frontend (`http://localhost:5173`):
1. Unauthenticated access redirects to `/login`.
2. Signing in as `user@eventbook.in` loads upcoming events with INR formatting and disables the `Sold Out` button on `THE-MUM-04`.
3. Booking `2` tickets for `CON-HYD-05` calculates `₹2,998.00`, decrements available seats from `64` to `62`, and shows the confirmation banner.
4. `My Bookings` displays the confirmed bookings with active `Cancel` actions.
5. Signing in as `admin@eventbook.in` opens `/admin` with event creation, editing, deletion, and seat addition controls.

---

## My AI Usage

### AI Tools Used
- **Antigravity (Google DeepMind AI Assistant, Gemini)**: Used across two sessions (planning and full-stack TDD implementation).

### How AI Was Used
1. **Session 1 (Planning & Clarification)**: Read `docs/assessment.pdf`, identified specification ambiguities (such as deleting events with cancelled bookings, INR paise vs rupees, UTC vs local date bounds, strict registration schema, and SQLite transaction atomicity), and finalized the folder layout, Prisma schema, API contract, and TDD phase plan.
2. **Session 2 (TDD Implementation & Verification)**:
   - Scaffolded `/backend` and `/frontend` project tooling and isolated `test.db` configuration.
   - Authored failing Vitest + Supertest integration tests (`test:` commits) prior to implementing each backend module (`feat:` commits), followed by refactoring shared async controller error handling (`refactor:` commit).
   - Authored failing Vitest + React Testing Library tests before building the React utilities, context, pages, and role-guarded routing.
   - Executed live browser verification against the seeded SQLite database to capture screenshots and verify UI flows end-to-end.
### Reflection

Working with Antigravity in a phased, strict TDD workflow helped me catch design ambiguities before writing code—such as storing INR as integer paise, converting local UI date filters to UTC day bounds, blocking event deletion when any booking exists (409 Conflict), and preventing SQLite read-to-write lock conflicts under concurrent booking/cancellation requests. Writing failing tests before each implementation and reviewing each phase kept me in control of every architectural decision, API status code, and edge case rather than accepting blind code generation.
