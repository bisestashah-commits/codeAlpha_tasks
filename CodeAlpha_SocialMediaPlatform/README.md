# 🌐 Pulse Social

**A full-featured mini social media platform built with vanilla JS and Node.js**


---

## ✨ Features

| Feature | Status |
|---|---|
| User registration & login | ✅ |
| JWT authentication | ✅ |
| User profiles with bio & stats | ✅ |
| Edit profile | ✅ |
| Create / delete posts (280 chars) | ✅ |
| Like / unlike posts | ✅ |
| Comment on posts | ✅ |
| Follow / unfollow users | ✅ |
| Following feed | ✅ |
| Notifications (likes, follows, comments) | ✅ |
| Explore / search users & posts | ✅ |
| Trending section | ✅ |
| "Who to Follow" suggestions | ✅ |
| Responsive design | ✅ |

---

## 🚀 Quick Start

### Option A — Frontend Only (Zero Setup)

No installation required. Just open `index.html` directly in your browser — all data is stored in-memory via `localStorage`.

```bash
open index.html
```

### Option B — Full Stack with Express + SQLite

```bash
# 1. Install dependencies
npm install

# 2. Start the server
npm start

# 3. Open in your browser
open http://localhost:3000
```

> **Note:** Copy `index.html` into the `public/` folder so Express can serve it automatically.

---

## 🔑 Demo Accounts

Three accounts are pre-seeded for you to explore the app right away:

| Username | Password |
|----------|----------|
| `alice`  | `pass`   |
| `bob`    | `pass`   |
| `carol`  | `pass`   |

---

## 📂 Project Structure

```
pulse-social/
├── index.html        # Standalone frontend (works without a server)
├── server.js         # Express.js API + SQLite integration
├── package.json
├── README.md
├── pulse.db          # Auto-created on first run
└── public/
    └── index.html    # Copy here when using the full-stack setup
```

---

## 🗄️ Database Schema

The app uses SQLite via `better-sqlite3`. The schema is auto-created on first run.

```sql
-- Core tables
users         (id, username, name, bio, password, color, created_at)
posts         (id, author, content, created_at)
comments      (id, post_id, author, text, created_at)

-- Relationship tables (composite primary keys)
likes         (post_id, username)
follows       (follower, following)

-- Activity
notifications (id, to_user, from_user, type, post_id, created_at)
```

---

## 🔌 API Reference

All endpoints are prefixed with `/api`. Protected routes require a `Bearer` token in the `Authorization` header.

### Auth

| Method | Endpoint | Body | Description |
|--------|----------|------|-------------|
| `POST` | `/auth/register` | `{ username, name, bio, password }` | Create a new account |
| `POST` | `/auth/login` | `{ username, password }` | Log in and receive a JWT |

### Users

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/users` | List all users (Explore page) |
| `GET` | `/users/:username` | Get a user's profile and stats |
| `PATCH` | `/users/me` | Update your own profile |
| `POST` | `/users/:username/follow` | Toggle follow / unfollow |

### Posts

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/posts?feed=forYou\|following&page=1` | Paginated feed |
| `GET` | `/posts/user/:username` | All posts by a specific user |
| `POST` | `/posts` | Create a new post `{ content }` |
| `DELETE` | `/posts/:id` | Delete your post |
| `POST` | `/posts/:id/like` | Toggle like / unlike |

### Comments

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/posts/:id/comments` | Add a comment `{ text }` |
| `DELETE` | `/comments/:id` | Delete your comment |

### Notifications & Search

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/notifications` | Get your notifications |
| `GET` | `/search?q=query` | Search users and posts |

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Pure HTML, CSS, Vanilla JS |
| **Backend** | Node.js + Express.js |
| **Database** | SQLite via `better-sqlite3` |
| **Auth** | JWT + bcryptjs |
| **Fonts** | Syne + DM Sans (Google Fonts) |