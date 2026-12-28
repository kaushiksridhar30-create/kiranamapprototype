# KiranaMap API Contract

Base URL: `http://localhost:4000`
WebSocket URL: `ws://localhost:4000`

All protected routes require `Authorization: Bearer <jwt_token>`.

## Auth & Onboarding
- `POST /api/auth/register` — Register `customer`, `store`, or `agent`
- `POST /api/auth/login` — Login with `phone` & `password`
- `POST /api/auth/dev-switch` — Dev-only rapid role switcher (`{ "role": "customer" | "store" | "agent" }`)
- `GET /api/auth/me` — Current user profile
- `POST /api/auth/onboard` — Save neighborhood & address

## Customer (`role: customer`)
- `GET /api/customer/stores?neighborhood=Indiranagar` — List active nearby kirana stores
- `GET /api/customer/stores/:storeId/products?category=&q=` — Filterable store catalog
- `POST /api/customer/orders` — Place order (`storeId`, `items`, `deliveryAddress`, `deliverySlot`, `couponCode`)
- `GET /api/customer/orders` — List customer orders with live status & delivery OTP

## Kirana Store (`role: store`)
- `GET /api/store/profile` & `PATCH /api/store/profile` — Hours, service radius, active/offline toggle
- `GET /api/store/products`, `POST /api/store/products`, `PATCH /api/store/products/:id` — Inventory & pricing
- `GET /api/store/orders` — Incoming order queue
- `PATCH /api/store/orders/:id/items/:itemId/pack` — Packing checklist toggle
- `PATCH /api/store/orders/:id/status` — `STORE_ACCEPTED`, `PACKED` (broadcasts job), `CANCELLED`
- `GET /api/store/summary` — Daily sales, order count, settlement summary

## Delivery Agent (`role: agent`)
- `GET /api/agent/profile` & `PATCH /api/agent/toggle` — Online/offline availability
- `POST /api/agent/location` — Live GPS ping (`{ lat, lng }`)
- `GET /api/agent/jobs/available` & `GET /api/agent/jobs/active` — Available & assigned jobs
- `POST /api/agent/jobs/:orderId/accept` — Accept packed job
- `POST /api/agent/jobs/:orderId/pickup` — Confirm pickup with `pickup_otp` -> `OUT_FOR_DELIVERY`
- `POST /api/agent/jobs/:orderId/deliver` — Complete delivery with `delivery_otp` -> `DELIVERED`
- `GET /api/agent/earnings` — Completed trips, incentives, total earnings
