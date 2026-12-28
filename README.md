# KiranaMap

Full-stack quick-commerce grocery mobile app clone inspired by Zepto, supporting **Customer**, **Kirana Store (Merchant)**, and **Delivery Agent (Rider)** roles with RBAC, real-time WebSocket updates, and Bengaluru neighborhood seed data.

## Project Structure
- `backend/` — Node.js + Express + `node:sqlite` + WebSockets (`ws`) + JWT RBAC
- `mobile/` — Expo React Native (TypeScript) mobile app with role-based dashboards
- `docs/API_CONTRACT.md` — REST & WebSocket API reference
- `.env.example` — Environment configuration template

## Quick Start

### 1. Backend API
```bash
cd backend
npm install
npm test        # Run order lifecycle & RBAC state-transition tests
npm start       # Starts API & WS on http://localhost:4000 (auto-seeds Bengaluru data)
```

### 2. Mobile App (Expo)
```bash
cd mobile
npm install
npx expo start
```

### Seeded Test Accounts (Password: `password123`)
- **Customer**: `9000000001` (Ananya Rao, Indiranagar)
- **Kirana Store**: `9111111111` (Sri Sai Super Kirana, Indiranagar)
- **Delivery Agent**: `9222222221` (Karthik Kumar, Indiranagar)
- Or use the **Dev Role Switcher** on the login screen for 1-tap switching.
