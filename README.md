# FinTrack — Personal Finance Application

A full-stack personal finance application where users can record income and expenses, categorize transactions, set monthly budgets, and view spending statistics through charts.

## Pages
- Landing
- Register
- Login
- Dashboard
- Transactions
- Add Transaction
- Categories
- Budgets
- Reports
- Profile

## Backend APIs
- POST `/api/auth/register`
- POST `/api/auth/login`
- GET/POST `/api/transactions`
- GET/PUT/DELETE `/api/transactions/:id`
- GET/POST `/api/categories`
- GET/POST `/api/budgets`
- GET `/api/reports`

## Stack
- React + Vite
- Express.js
- JWT authentication
- JSON file persistence (no database installation required)
- Recharts
- Axios

## Run locally
Requires Node.js 18+.

```bash
npm install
npm run install:all
npm run dev
```

Open `http://localhost:5173`.

The API runs on `http://localhost:5000`.

For production, set `JWT_SECRET` to a strong secret and replace the JSON persistence layer with a proper database such as PostgreSQL, MySQL, or MongoDB.
