# 🔐 SecureAuth — Full Stack Authentication System

A production-ready user authentication web app with JWT, bcrypt, role-based access control, and a stunning dark UI.

## ✨ Features

- **Secure Registration** with email validation + password strength checker
- **JWT Authentication** via HTTP-only cookies (7-day expiry)
- **bcrypt Password Hashing** (12 salt rounds)
- **Rate Limiting** — blocks brute-force (5 failed attempts = 15 min lockout)
- **Role-Based Access Control** — `admin`, `moderator`, `user`
- **Admin Panel** — manage all users, toggle active/inactive, change roles
- **Protected Routes** — dashboard only accessible after login
- **Profile Management** — update name, change password
- **Session Persistence** — stays logged in on page refresh
- **File-Based JSON Database** — zero setup required

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start server
npm start
```

Open http://localhost:3000

## 📋 Default Test Accounts

First registered user automatically becomes **Admin**.

Suggested test accounts:
- Admin: `admin@test.com` / `Admin123!`
- User: `john@test.com` / `John1234`

## 🏗 Architecture

```
secureauth/
├── server.js          # Express app entry point
├── routes/
│   └── auth.js        # All auth endpoints
├── middleware/
│   └── auth.js        # JWT verify + role check
├── db/
│   ├── database.js    # JSON file database
│   └── db.json        # Auto-created data store
└── public/
    └── index.html     # Full SPA frontend
```

## 🔒 Security Features

| Feature | Implementation |
|---|---|
| Password hashing | bcrypt (12 rounds) |
| Session tokens | JWT (HS256, 7d expiry) |
| Token storage | HTTP-only cookies |
| Brute force protection | 5 attempts / 15 min lockout |
| Request rate limiting | 100 req/15min per IP |
| Security headers | Helmet.js |
| Input validation | express-validator |

## 🌐 API Endpoints

| Method | Route | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | ❌ | Create account |
| POST | `/api/auth/login` | ❌ | Sign in |
| POST | `/api/auth/logout` | ❌ | Sign out |
| GET | `/api/auth/me` | ✅ | Get current user |
| PUT | `/api/auth/profile` | ✅ | Update profile |
| GET | `/api/auth/dashboard` | ✅ | Dashboard stats |
| GET | `/api/auth/users` | 👑 Admin | List all users |
| PATCH | `/api/auth/users/:id/toggle` | 👑 Admin | Toggle active status |
| PATCH | `/api/auth/users/:id/role` | 👑 Admin | Change user role |
