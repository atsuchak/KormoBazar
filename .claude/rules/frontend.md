---
paths:
  - "frontend/**/*"
---

# Frontend Rules

Follow KormoBazar SRS as the product requirements source of truth.

## Scope and stack
- Use the existing Next.js, TypeScript, and Tailwind CSS setup.
- Build one mobile-first responsive web application. Do not create a separate native mobile app or duplicate frontend codebase without approval.
- MVP focuses on labor hiring and the core booking lifecycle.
- Machinery rental is approved, see SRS Section 16. Advanced recurring home-service scheduling, AI assistance, SMS fallback, and advanced analytics are later-phase scope. Do not implement them early.

## UX and visual design
- Design for users with limited digital experience. Use simple language, clear actions, readable typography, and large touch targets.
- Keep the interface practical and minimal. Avoid decorative gradients, excessive glass effects, oversized marketing sections, unnecessary pill chips, and generic AI-looking patterns.
- Mobile navigation should use a bottom navigation pattern where needed, not a desktop sidebar. Keep mobile flows direct and avoid unnecessary landing-page steps.
- Desktop may use wider layouts and different navigation when useful.
- Exception: the admin panel under `/admin` is desktop first (1280 to 1920 px, usable at 1024 px), with a sidebar, dense tables and English text only. Its shared parts are in `frontend/src/components/admin/`.
- Keep the UI Bangla-friendly and ready for English text resources.
- Never communicate booking or payment state through color alone. Include text or accessible labels.
- Provide clear loading, empty, error, pending, success, expired, and disabled states.
- Do not invent UI controls or policy text for business decisions marked OPEN in the SRS.

## Product behavior
- An account is either Customer or Worker. Worker covers home services. Both may rent out machines without approval, but only customers rent them. A customer cannot work as a worker.
- Logging in must not automatically set a provider Online.
- Distinguish Online/Offline presence from availability for a specific date and time.
- The backend is authoritative for provider eligibility, availability, booking state, and payment state.
- A job application or price offer does not reserve a time slot.
- Real-time booking: provider accepts, backend creates a temporary slot hold, customer confirms, then booking becomes confirmed. No advance payment is required in the initial real-time flow.
- Advance booking: provider accepts, backend creates a temporary hold, customer pays the configured booking amount (initially BDT 500), and booking is confirmed only after backend-verified payment.
- Show hold expiry/countdown where relevant, but treat the frontend countdown as informational only.
- Failed, abandoned, or expired payments must never appear as confirmed bookings. Handle late-payment reconciliation without claiming an expired booking was confirmed.
- Use validated API booking states. Do not invent frontend-only states.
- Group jobs must show each provider allocation separately. Group payment calculation is OPEN; do not assume per-group or per-worker charging.
- Persisted in-app notifications are required. Real-time updates may arrive through WebSocket.
- Unlock contact and communication only according to the confirmed-booking policy.
- Reviews are available only after eligible completed bookings.
- Before a no-show report, tell the user that it cancels the booking or rental, and ask once more. Present other allegations as pending reports, not as facts.

## Code quality
- Keep components focused and reusable. Separate presentation, API access, and business decisions.
- Use TypeScript types for API requests and responses. Avoid `any` without a documented reason.
- Keep API calls in the established service/API layer. Handle errors explicitly.
- Never place secrets, payment credentials, or private API keys in client code.
- Client validation improves usability but is not a security or business-rule boundary.
- Avoid unnecessary state duplication, effects, location polling, and repeated geolocation requests.
- Label form controls, support keyboard navigation, and show field-level validation errors.
- Paginate marketplace results. Do not load unbounded lists.
- Do not expose precise private locations beyond what the feature requires.

## Testing and completion
- Test mobile, tablet, and desktop layouts, including loading, empty, error, expired, and permission-denied states.
- Test registration/login, provider profile/gig, job post/application, nearby search, presence, booking, payment status, cancellation, notifications, and reviews.
- Use the browser E2E tool selected by the project. SRS v0.3 names Selenium as recommended and says Playwright is not also required. Do not add both without an explicit decision.
- Run available lint, type-check, and test commands. Report commands and results.
