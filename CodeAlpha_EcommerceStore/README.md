<div align="center">

# 🛍️ NOVA E-Commerce Store

**A full-stack e-commerce app with a dark luxury UI**

---

## ✨ Features

| Feature | Status |
|---|---|
| Product listings with search & category filter | ✅ |
| Product detail page with quantity selector | ✅ |
| Shopping cart (add, remove, update quantity) | ✅ |
| User registration & login with hashed passwords | ✅ |
| Order processing with inventory tracking | ✅ |
| Order history per user | ✅ |
| Session-based authentication | ✅ |
| SQLite database | ✅ |
| Transactions to prevent race conditions on stock | ✅ |
| Free shipping on orders ≥ $100 | ✅ |

---

## 🚀 Quick Start

### Option A — Frontend Only (Zero Setup)

Open `ecommerce-app.html` directly in your browser. Fully functional using `localStorage` as the database — no installation needed.

### Option B — Full Stack with Express + SQLite

```bash
# 1. Install dependencies
npm init -y
npm install express express-session bcryptjs better-sqlite3 cors

# 2. Run the server
node server.js

# 3. Open in your browser
open http://localhost:3000
```

> **Setup notes:**
> - Place `server.js` in your project root and create a `public/` folder
> - Move `ecommerce-app.html` → `public/index.html`
> - To use the REST API, replace the `localStorage` calls in the frontend with the endpoints below

---

## 🔌 API Reference

### Auth

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/auth/register` | Register a new user |
| `POST` | `/api/auth/login` | Log in |
| `POST` | `/api/auth/logout` | Log out |
| `GET` | `/api/auth/me` | Get current user |

### Products

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/products` | List all products (supports `?category=` & `?search=`) |
| `GET` | `/api/products/:id` | Get a single product |
| `GET` | `/api/categories` | List all categories |

### Orders

> All order endpoints require authentication.

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/orders` | Place an order |
| `GET` | `/api/orders` | Get the current user's order history |
| `GET` | `/api/orders/:id` | Get a single order |

---

## 🗄️ Database Schema

```sql
users        (id, email, name, password, created_at)
products     (id, name, category, price, description, emoji, badge, stock, rating, reviews)
orders       (id, user_id, subtotal, shipping, total, status, address fields, created_at)
order_items  (id, order_id, product_id, quantity, price_at_time)
```

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Vanilla HTML, CSS, JS — Playfair Display + DM Sans, dark luxury theme |
| **Backend** | Node.js + Express.js |
| **Database** | SQLite via `better-sqlite3` |
| **Auth** | `express-session` + `bcryptjs` |