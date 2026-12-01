# Fundly — Smart Personal Savings & Collaborative Group Wallet Platform

Fundly is a full-stack MERN (MongoDB, Express.js, React.js, Node.js) web application for goal-based personal savings and collaborative group trip wallets featuring a granular, owner-controlled **spending authorization system**.

> **Prototype Disclaimer:** Fundly is an academic and portfolio prototype. All wallet balances, contributions, spending requests, refunds, and charity allocations are **simulated** in Indian Rupees (₹). Do not connect real UPI, banking, or payment processing systems.

---

## Core Modules

1. **Personal Savings Module**
   - Create goal-based savings targets across categories (`Trips`, `Bikes`, `Cars`, `Gadgets`, `Education`, `Emergency`, `Custom`).
   - Add simulated deposits, monitor remaining amount and percentage progress, edit goals, delete goals, and inspect full contribution history.

2. **Collaborative Group Trip Wallets**
   - Create trip groups with destination, dates, target budget, and status (`Planning`, `Active`, `Completed`).
   - Invite registered Fundly users via email and manage pending invitations (`Accept` / `Reject`).
   - Pool simulated contributions from any member with immutable per-member contribution and remaining balance tracking.

3. **Spending Authorization System (Key Differentiator)**
   - Every group member controls how other members can use **their** contributed funds:
     - **Mode 1 (`ASK_EVERY_TIME`)**: Manual approval required from the fund owner for every request.
     - **Mode 2 (`LIMITED_TRANSACTIONS`)**: Pre-authorizes up to *N* transactions (expires automatically once exhausted).
     - **Mode 3 (`AMOUNT_LIMITED`)**: Pre-authorizes up to *₹X* per transaction (optionally combined with a transaction count cap).
     - **Mode 4 (`NO_AUTHORIZATION`)**: Revokes pre-authorization and requires manual approval for all future requests.
   - When a member requests spending:
     1. Their own unspent balance is allocated first (always authorized).
     2. Any remaining amount is allocated proportionally across other members' unspent balances using exact paise arithmetic.
     3. Active pre-authorizations auto-approve eligible slices; remaining slices notify the respective fund owners.
     4. Simulated deduction occurs **only** when every affected slice is approved (or auto-approved). Rejected or pending requests deduct zero money.
     5. Atomic conditional MongoDB updates (and multi-document transactions when running on a replica set) prevent double-spending.

4. **Trip Completion & Settlement**
   - Group admin can preview settlement using **Proportional** (default, based on unspent contribution) or **Equal Split** policies.
   - **Charity Rule**: If the total remaining pool is **less than ₹50**, it is allocated to a simulated charity record instead of individual refunds.
   - Finalizing settlement marks the trip as `Completed`, locks new spending requests, preserves transaction history, and creates simulated refund or charity records.

---

## Project Structure

```text
fundly/
  client/                 # React + Vite frontend
    src/
      components/         # Reusable UI primitives (Modal, StatCard, ProgressBar, StatusBadge, etc.)
      context/            # AuthContext for JWT session state
      layouts/            # AppLayout (responsive sidebar, topbar, notifications)
      pages/              # 12 application pages
      services/           # Axios API client & error formatter
      styles/             # Design tokens & fintech CSS system
      utils/              # INR currency & date formatters
  server/                 # Node.js + Express backend
    config/               # MongoDB connection & transaction support check
    controllers/          # Thin REST route controllers
    middleware/           # JWT auth middleware & centralized error handler
    models/               # 10 Mongoose schemas
    routes/               # Modular Express routers
    services/             # Spending authorization & settlement business logic
    tests/                # Core logic verification tests
    utils/                # Seed script, validators, currency helpers
  README.md
  .gitignore
```

---

## Setup & Running Locally

### Prerequisites
- Node.js `v18+` (tested on `v24.20.0`)
- MongoDB (Local `mongod` or MongoDB Atlas connection string)

### 1. Configure Backend (`fundly/server`)
```bash
cd fundly/server
npm install
```
Create a `.env` file in `fundly/server/` based on `.env.example`:
```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/fundly
JWT_SECRET=your_long_random_jwt_secret
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5173
```

### 2. Seed Simulated Demo Data (Optional)
```bash
cd fundly/server
npm run seed
```
This seeds 3 demo accounts (all with password `demo1234` for local testing):
- `aarav@fundly.demo` (Admin of Goa Beach Escape, personal bike & laptop goals)
- `priya@fundly.demo` (Admin of Coorg Coffee Trail, `LIMITED_TRANSACTIONS` permission configured)
- `rohan@fundly.demo` (Has a pending spending approval in Goa & pending group invite for Coorg)

### 3. Start Backend Server
```bash
cd fundly/server
npm run dev
```
Backend runs on `http://localhost:5000` (health check: `GET /api/health`).

### 4. Configure & Start Frontend (`fundly/client`)
```bash
cd fundly/client
npm install
npm run dev
```
Frontend runs on `http://localhost:5173` and proxies `/api` requests to `http://localhost:5000`.

### 5. Run Verification Checks
```bash
node fundly/server/tests/verifyCoreLogic.js
cd fundly/client && npm run build
```
