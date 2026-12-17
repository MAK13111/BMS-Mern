# BMS — Business Management and Point-of-Sale System

MERN stack web application for retail store operations, billing, inventory, credit tracking, and accounting.

## Project Structure

Following `AGENTS.md`, the repository uses a feature-based architecture:

```text
BMS_Mern/
├── AGENTS.md               # Engineering rules & architecture conventions
├── DESIGN.md               # UI/UX design tokens & screen specifications
├── Docs/                   # Functional requirements (FR-01 to FR-30)
├── backend/                # Node.js + Express + Mongoose API (ES modules)
│   ├── src/
│   │   ├── app.js          # Express app setup, health check, feature mounting
│   │   ├── server.js       # Server startup, DB connection, process handlers
│   │   ├── config/         # Environment & MongoDB connection
│   │   ├── core/           # featureLoader, eventBus, errorHandler, asyncHandler, AppError, logger
│   │   ├── shared/         # Generic shared utilities & middleware (no business logic)
│   │   └── features/       # Isolated feature modules
│   ├── .env
│   ├── .env.example
│   ├── .gitignore
│   └── package.json
├── frontend/               # React + Vite application (ES modules)
│   ├── src/
│   │   ├── app/            # App shell, router, providers
│   │   ├── shared/         # Generic UI components, hooks, utils
│   │   └── features/       # Isolated feature UI modules
│   ├── vite.config.js
│   └── package.json
├── .gitignore
└── README.md
```

## Setup

### 1. Backend Environment

Configure `backend/.env` based on `backend/.env.example`:

```env
PORT=5000
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_secret_key
CORS_ORIGIN=http://localhost:5173
```

### 2. Install Dependencies

```bash
# Frontend
cd frontend
npm install

# Backend
cd ../backend
npm install
```

## Development Commands

**Run both Backend & Frontend from the root directory:**
```bash
npm run dev
```
- Frontend (Vite): `http://localhost:5173` (proxies `/api` requests to `http://localhost:5000`)
- Backend (Express + Nodemon): `http://localhost:5000`
- Health check endpoint: `GET http://localhost:5000/api/health`

**Or run individually:**
```bash
npm run dev:frontend
npm run dev:backend
```

**Tests, Lint & Build (from root):**
```bash
npm test
npm run lint
npm run build
```
