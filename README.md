
# KormoBazar

KormoBazar is a digital marketplace where people can hire workers, rent machinery, and find home service providers directly.

The platform connects customers with workers and service providers without middlemen. Users can search for nearby workers, check availability, compare prices, and send booking requests from one place.

## Features

### Labor Marketplace

- Create worker profiles with skills, expected wages, and location.
- Search for workers by category and location.
- Hire multiple workers at once.
- Email and NID-based profile verification.

### Machinery Rental

- List machinery such as tractors, harvesters, and excavators.
- Set hourly, daily, or weekly rental prices.
- Manage availability by date.
- Provide operator and delivery options.

### Home Services

- Find plumbers, electricians, AC mechanics, cleaners, and other service providers.
- Search for nearby available providers.
- Compare prices and ratings.

### Common Features

- GPS-based nearby search.
- Worker and service availability status.
- Booking requests with accept and reject options.
- Direct negotiation between customers and providers.
- Online payment integration.
- Ratings and reviews.
- Notifications.
- Admin dashboard.

## Tech Stack

| Category | Technology |
|---|---|
| Frontend | Next.js, Tailwind CSS |
| Backend | Java Spring Boot |
| Database | PostgreSQL, PostGIS |
| Payment | SSLCommerz |
| Maps | Leaflet.js / Google Maps |
| AI Integration | Google Gemini API |
| Version Control | Git, GitHub |
| Frontend Deployment | Vercel |
| Backend Deployment | Render |

## Project Architecture

KormoBazar follows a three-tier architecture:

1. **Presentation Layer:** Next.js frontend.
2. **Application Layer:** Spring Boot REST API and business logic.
3. **Data Layer:** PostgreSQL database with PostGIS for location-based queries.

## Authentication

- Copy `.env.example` to `backend/.env` and set `JWT_SECRET` (at least 32 random characters).
- `POST /api/auth/login` returns a 15-minute JWT access token and sets a 30-day HttpOnly refresh cookie.
- `POST /api/auth/refresh` returns a new access token. `POST /api/auth/logout` revokes the refresh token.
- Profile and dashboard endpoints require `Authorization: Bearer <token>`. The user id comes from the token.
- The browser calls `/api/*` on the Next.js origin, which proxies to `NEXT_PUBLIC_API_URL` (default `http://localhost:8080`).

## Admin Panel

- Set `ADMIN_EMAIL` in `backend/.env` and restart the backend. Emails must work, so `RESEND_API_KEY` and `RESEND_FROM_EMAIL` are needed too.
- Open `/admin/login`, enter that address and press "Send code". The code has 8 digits, works once and for 10 minutes. Admins have no password and cannot use the normal login.
- The first sign-in makes the address an admin. An existing customer or worker account with this address becomes the admin account for good. This is refused while the account still has confirmed work or rentals.
- More admins: they sign up normally, then run `UPDATE users SET role = 'ADMIN' WHERE email = '...';` by hand. Do this only for new accounts without any activity.
- To remove an admin, run `UPDATE users SET is_active = FALSE WHERE email = '...';`. Change `ADMIN_EMAIL` as well if it is that address. The backend checks the role on every request.
- Every admin action is kept in `admin_audit_log`. The database refuses to change or delete its rows.

## Notifications While the App Is Closed (Web Push)

1. Run `node backend/scripts/vapid-keys.mjs` once and restart the backend. Without keys, web push stays off.
2. Each user turns it on in the app, under More or Settings. On an iPhone (iOS 16.4 or later) the site first has to be added to the home screen.
3. Browsers allow it only on `localhost` or over HTTPS, so `http://<computer-ipv4>:3000` cannot get push messages.

## Testing on a Phone

1. Connect the phone and computer to the same Wi-Fi, and set `AUTH_COOKIE_SECURE=false` in `backend/.env`.
2. Run `.\mvnw.cmd spring-boot:run` in `backend/` and `npm run dev` in `frontend/`.
3. Open `http://<computer-ipv4>:3000` on the phone.

## Team Members

| Name | Responsibility |
|---|---|
| Md Mostafizur Rahman | Frontend & UI/UX |
| Md Labib Ahsan | Database, Testing & Deployment |
| Ahnaf Tajwar Suchak | Backend & AI Integration |
| Kashfia Shams Chowdhury Badhan | Frontend & UI/UX |
| Md Rohan | Backend & Payment Integration |

## Project Goal

Our goal is to make worker hiring, machinery rental, and home services easier to access. KormoBazar aims to save time, reduce extra costs, and help customers and service providers connect directly.

## Project Status

Currently under development.

## Local Setup

### Prerequisites

- Node.js 20+ and npm (for `frontend/`)
- Java 21 (for `backend/`, uses the included Maven Wrapper `mvnw` / `mvnw.cmd`)
- PostgreSQL with PostGIS extension (for database features)

### 1. Environment Variables

Copy `.env.example` to `backend/.env` and update the values for your local machine. Do not also create a root `.env`, it overrides `backend/.env`.

```bash
cp .env.example backend/.env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example backend/.env
```

### 2. Run the Backend (Spring Boot)

Make sure `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` are set in your environment (or in `backend/.env`), then run:

**Windows (PowerShell):**

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

**macOS / Linux:**

```bash
cd backend
./mvnw spring-boot:run
```

Backend runs at `http://localhost:8080` (health check: `GET /api/health`).

### 3. Run the Frontend (Next.js)

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at `http://localhost:3000`.

---

**KormoBazar**  
Direct hiring. No middlemen. develop by pentabyte
