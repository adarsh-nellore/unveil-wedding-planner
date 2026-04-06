# WedAgent — AI-Powered Wedding Budget Planner

## Overview
WedAgent is a full-stack AI-powered wedding budget planning web application. It helps couples manage their wedding budget, vendors, guests, milestones, payments, and planning tasks — all in one place.

## Architecture

### Stack
- **Frontend**: React + TypeScript (Vite), Tailwind CSS, shadcn/ui, Wouter routing
- **Backend**: Express.js (TypeScript), Passport.js (local auth with sessions)
- **Database**: PostgreSQL (Replit built-in) via Drizzle ORM
- **AI**: Context-aware placeholder response system (`client/src/lib/ai-helper.ts`)

### Project Structure
```
client/src/
  pages/          # App pages (dashboard, builder, quote-normalizer, etc.)
  components/     # Shared components including layout/Shell.tsx
  lib/            # Utilities and ai-helper.ts
  hooks/          # React hooks (use-auth, etc.)
server/
  index.ts        # Express server entry point
  routes.ts       # All API routes
  storage.ts      # DatabaseStorage (Drizzle ORM)
  db.ts           # Drizzle + pg pool connection
  auth.ts         # Passport.js auth setup
shared/
  schema.ts       # Drizzle schema + Zod insert schemas
```

## Database Tables
All tables live in the Replit PostgreSQL database:
- `users` — Auth users (username, password, yourName, partnerName)
- `guests` — Guest list with RSVP, dietary, table assignment
- `vendors` — Vendor tracker per category
- `notes` — Free-form notes with tags
- `milestones` — Planning milestones with sortOrder
- `planning_tasks` — Tasks with status/assignee
- `payments` — Payment timeline entries
- `budget` — Top-level budget (one row per user)
- `budget_categories` — Budget category buckets with targets
- `budget_items` — Line items within budget categories

## Key Features
- **Financial Dashboard**: Budget overview, spending by category, payment timeline, trade-offs
- **Smart Budget Builder**: Multi-step wizard to allocate budget by category and line items
- **True Cost Quote Normalizer**: Upload and compare vendor quotes, surfaces hidden fees
- **Guest List Manager**: RSVP tracking, dietary needs, table assignments
- **Vendor Tracker**: Per-category vendor status, contracts, payment due dates
- **Planning Milestones & Tasks**: Checklist-style milestone tracker with sorting
- **Notes**: Tagged notes with full-text editing
- **AI Assistant**: Context-aware chat panel in the sidebar (placeholder responses)
- **Marketing Home Page**: Public landing page at `/`

## Running the App
```bash
npm run dev       # Starts Express + Vite dev server on port 5000
npm run db:push   # Push schema changes to PostgreSQL
```

## Design Notes
- Primary color: deep plum/purple (`--primary` CSS variable)
- Dashboard uses full-tone design (no transparency), bold `bg-primary` hero
- Chat panel in Shell defaults to closed, collapsible
- No red colors — amber for over-budget warnings, green for on-track

## Auth
- Session-based auth with Passport.js local strategy
- Demo mode bypass available via `useAuth()` hook
- Passwords hashed with bcrypt
