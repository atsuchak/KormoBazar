
# KormoBazar

KormoBazar is a digital marketplace where people can hire workers, rent machinery, and find home service providers directly.

The platform connects customers with workers and service providers without middlemen. Users can search for nearby workers, check availability, compare prices, and send booking requests from one place.

## Features

### Labor Marketplace

- Create worker profiles with skills, expected wages, and location.
- Search for workers by category and location.
- Hire multiple workers at once.
- OTP and NID-based profile verification.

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

Copy `.env.example` to `.env` in the root folder and update the values for your local machine:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

### 2. Run the Backend (Spring Boot)

Make sure `DB_URL`, `DB_USERNAME`, and `DB_PASSWORD` are set in your environment (or exported from `.env`), then run:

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
