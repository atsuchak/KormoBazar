---
paths:
  - "frontend/**/*"
  - "backend/**/*"
  - "database/**/*"
  - "db/**/*"
  - "migrations/**/*"
  - ".github/**/*"
---

# Security Rules

Follow KormoBazar SRS. Enforce security in the backend and database. Frontend restrictions are not security boundaries.

## Authentication and account protection
- Use Spring Security for backend authentication and authorization.
- Phone numbers are not verified by OTP (SRS v0.5). Email is verified by link.
- Rate-limit login and OTP endpoints. Also rate-limit search and request endpoints.
- Avoid unnecessarily revealing whether an account exists through login/OTP errors.
- Never log OTP values, passwords, access/refresh tokens, payment credentials, or secret keys.
- Finalize the session/JWT/refresh-token design before implementation. JWT with refresh tokens is recommended, not fully finalized in the SRS.
- If passwords are used, store only properly hashed passwords. Never store plaintext passwords.
- Enforce account status and suspension on every protected operation.

## Authorization
- Enforce authorization on every protected HTTP endpoint and WebSocket destination/action.
- Check capability and resource ownership. Having customer/provider capability does not grant access to another user's resources.
- An account is either Customer or Worker. Worker covers home services. Both may rent out machines without approval, but only customers rent them. A customer cannot work as a worker.
- Admin operations require explicit admin authorization.
- Do not rely on hidden buttons, route guards, client-side role checks, or request-supplied user IDs as proof of permission.
- Chat access follows booking/job association and conversation membership.
- Protect contact details until the applicable confirmed-booking/contact-unlock condition.
- Audit sensitive admin actions.

## Input and application security
- Validate and normalize all untrusted input on the server.
- Use parameterized queries or safe ORM query mechanisms. Never concatenate untrusted input into SQL.
- Use explicit request DTOs and allow-listed fields to prevent mass assignment.
- Check ownership and authorization before reading, updating, or deleting resources.
- Validate uploaded files by size, type, and content where possible. Do not trust file extensions or client MIME types.
- Render user-provided text and uploaded content safely. Avoid unsafe HTML injection.
- Do not expose stack traces, database errors, internal paths, or sensitive implementation details to clients.
- Use HTTPS in deployed environments and secure cookie/session settings appropriate to the chosen authentication design.
- Configure CORS narrowly for trusted origins. Do not use wildcard origins with credentials.

## Booking and payment security
- Booking availability, slot holds, confirmation, cancellation, and expiry are backend/database responsibilities.
- Prevent race conditions and double booking with transactional conflict checks, locking, and database constraints.
- Never trust a frontend payment-success screen or client-submitted payment status.
- Verify SSLCommerz callbacks/server-side transaction status before confirming advance booking.
- Validate transaction reference, amount, currency, and expected booking/payment association.
- Make callback processing idempotent. Prevent replayed callbacks, duplicate charges, refunds, and booking confirmation.
- A late payment callback must not create a conflicting booking. Route it to reconciliation/refund review according to policy.
- Keep real-time booking confirmation separate from advance booking payment. Initial real-time booking has no advance payment.
- Do not invent provider payout, platform commission, group payment, or unresolved cancellation behavior.
- Never expose payment gateway secrets to browser code.

## Privacy and sensitive data
- Collect only personal information needed for the feature.
- Do not expose private phone numbers, precise home locations, or sensitive profile data to unauthorized users.
- NID verification is later-phase and its exact policy is OPEN. Do not assume NID is mandatory for every category.
- Never expose NID numbers or verification documents publicly.
- Restrict complaints, no-show reports, payment records, and uploaded evidence to relevant parties and authorized reviewers.
- A no-show report is only accepted by the server after the booked time and without a recorded start or handover. Other unverified allegations must not automatically penalize users.
- Handover and return photos of a machine are evidence. Only the two sides of the rental, and later an admin, may see them.

## Realtime, uploads, and operations
- Authenticate and authorize WebSocket connections, subscriptions, and message actions.
- Validate message size/content. Associate messages with the correct booking/job and enforce membership.
- Rate-limit abusive or high-volume messaging/request behavior.
- Store uploads in controlled storage. Use non-guessable object names and access checks. Keep private evidence private.
- Store secrets in environment variables or a secret manager. Commit only placeholder example env files.
- Exclude `.env`, credentials, private keys, tokens, and local database dumps from version control.
- Use least-privilege database and deployment credentials.
- Keep production errors generic while retaining protected diagnostic logs.

## Audit and release checks
- Audit sensitive admin actions and important booking/payment state changes.
- Test authorization failures, ownership violations, OTP rate limits, invalid input, upload restrictions, payment callback replay/duplicates, late callbacks, and concurrent booking attempts.
- Do not weaken security controls to make a demo pass.
- Before release, review dependencies, environment configuration, CORS, HTTPS, logging, and exposed endpoints.
