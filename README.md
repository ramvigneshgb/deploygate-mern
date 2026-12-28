# DeployGate — Release Readiness & Deployment Gate (MERN)

DeployGate is a full-stack MERN release readiness and deployment gate application built for the Frigga Cloud Labs Software Developer Intern technical assessment. It lets engineering teams track categorized release checklists, calculate live readiness percentages, block premature deployments when critical checks are incomplete, filter releases by status and environment, and execute rollbacks with recorded reasons.

## Tech Stack
- **Frontend:** React (Vite), CSS, Fetch API (`VITE_API_URL`)
- **Backend:** Node.js, Express, Mongoose
- **Database:** MongoDB Atlas
- **Testing:** Node.js / Express backend regression suite (7 tests)
- **AI Tooling:** Code0 (CodeZero)

## Key Features
- **Categorized Readiness Checklists:** Checklist items are grouped using schema-validated categories (`Pre-Deploy`, `Database`, `Post-Deploy Verification`, `Rollback Plan`) with critical-check flags.
- **Live Readiness Percentage:** Automatically computes completion percentage across each release's checklist items.
- **Server-Side Deployment Gate (HTTP 400):** Blocks transitioning a release to `deployed` while any `critical` checklist item remains unchecked, returning HTTP 400 with a descriptive error message.
- **Rollback Lifecycle:** Deployed releases can be rolled back to `rolled_back` status with an optional `rollbackReason` persisted in MongoDB and displayed on the card.
- **Query Filtering:** Filter releases by `status` and `environment` using query parameters (`?status=...&environment=...`).
- **Invalid ID Handling:** Returns clean HTTP 400 responses on malformed MongoDB ObjectIds (`CastError`).

## Project Structure
```text
deploygate-mern/
├── client/                 # React + Vite frontend
│   ├── src/
│   │   ├── App.jsx
│   │   ├── App.css
│   │   └── index.css
│   └── .env.example
├── server/                 # Express + Mongoose backend
│   ├── config/
│   ├── controllers/
│   │   └── releaseController.js
│   ├── middleware/
│   ├── models/
│   │   └── Release.js
│   ├── routes/
│   └── test/
│       └── releaseController.test.js
├── screenshots/
│   ├── gate-blocked.png
│   ├── deployed.png
│   └── rolled-back.png
├── .gitignore
└── README.md

API Endpoints
GET /api/releases — List releases (supports optional ?status= and ?environment= query filters)
POST /api/releases — Create a new release with categorized checklist items
PATCH /api/releases/:id — Update release checklist items, status (deployed, rolled_back), and rollbackReason (enforces the HTTP 400 deployment gate when critical checks are incomplete)
DELETE /api/releases/:id — Delete a release

Local Setup
1. Backend (server/)
cd server
npm install

Create server/.env:

MONGO_URI=your_mongodb_atlas_connection_string
PORT=5000

Run the server:

npm start

Run the backend regression tests (7 tests):

npm test
2. Frontend (client/)
cd client
npm install

Copy client/.env.example to client/.env and set your backend URL:

VITE_API_URL=http://localhost:5000

Run the frontend:

npm run dev

## Screenshots

### Deployment Gate Blocked (Critical Checks Incomplete)
![Deployment Gate Blocked](screenshots/gate-blocked.png)

### Release Deployed
![Release Deployed](screenshots/deployed.png)

### Release Rolled Back with Reason
![Release Rolled Back](screenshots/rolled-back.png)

Code0 (CodeZero) Activity Log

All 5 required Code0 activities were executed and documented during development (see .code0/tasks/):

Schema & Architecture Upgrades: Updated the Mongoose Release schema with category enums, rolled_back status, and rollbackReason.
Backend Gate & Filtering Logic: Implemented query-parameter filtering (?status=...&environment=...), rollback state transitions, and CastError handling in releaseController.js.
Frontend Integration: Wired VITE_API_URL (with client/.env.example), category bindings, status/environment filter bar, and interactive rollback actions in client/src/App.jsx.
Bug Fix (Rollback Handler Scope): Diagnosed and fixed the rollback button handler in client/src/App.jsx so it runs inside the component scope, accesses state setters, sends the rolled_back PATCH request, and displays API errors in the UI banner.
Regression Testing & Verification: Added and verified 7 backend regression tests covering the HTTP 400 deployment gate, category persistence, rollback transitions, and invalid MongoDB ObjectId handling.
Independent Verification
Verified live deployment blocking, successful deployment, and rollback persistence (with rollbackReason) across page refreshes in the browser.
Confirmed client lint passed without warnings and production build succeeded.
Confirmed server/.env and node_modules are gitignored and untracked from main.