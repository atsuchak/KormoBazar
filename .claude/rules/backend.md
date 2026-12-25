---
paths:
  - "backend/**/*"
---

# Backend Rules

Follow KormoBazar SRS as the product requirements source of truth.

## Architecture
- Use Java and Spring Boot in a modular monolith. Do not introduce microservices.
- Keep clear module boundaries: Identity and Access, User Profiles, Provider Profiles/Skills/Gigs, Job Posts/Applications, Presence/Availability, Geospatial Search, Matching/Dispatch, Booking/Scheduling, Payments/Refunds, Notifications, Ratings/Reliability, Complaints, and Admin Audit.
- Implement MVP scope before later-phase modules. Machinery rental is approved, build it as written in SRS Section 16.
- Do not introduce Redis, STOMP, Docker, SMS, AI, advanced home-service scheduling, or analytics unless approved for the relevant phase. Redis and STOMP are optional in the SRS.
- Use Spring Security, Bean Validation, and Spring Data JPA/Hibernate if JPA is selected for PostgreSQL access.

## API and application structure
- Keep controllers thin. Put business rules in application/service/domain layers.
- Use request/response DTOs. Do not expose persistence entities as API contracts.
- Validate all incoming data server-side, including IDs, dates, time ranges, quantities, prices, and requested state transitions.
- Return consistent errors without leaking stack traces, SQL details, secrets, or internal exception messages.
- Document API behavior and update documentation when contracts change.
- Paginate list/search endpoints.
- Isolate SSLCommerz, OTP delivery, maps/geocoding, and notification delivery behind clear interfaces/adapters.
- Do not describe deterministic rule-based matching as AI-powered.

## Accounts and permissions
- An account is either Customer or Worker. Worker covers home services. Both may rent out machines without approval, but only customers rent them. A customer cannot work as a worker.
- Worker and home-service provider are one provider capability.
- Login does not automatically set provider presence to Online.
- Enforce account status, capability, ownership, and resource-level permissions on every protected operation.
- Never rely on frontend role checks for authorization.
- Admin operations require explicit admin authorization and audit records.

## Marketplace, availability, and matching
- Support provider profiles, skills, categories, gigs, customer job posts, requirements, applications, and price offers.
- Applications and price offers do not reserve availability.
- Provider eligibility considers category/skills, service area, active account status, request type/presence, schedule, capacity, confirmed bookings, and active holds.
- Keep Online/Offline separate from date/time availability.
- Use transparent, configurable rule-based matching. Possible factors include skill/category match, distance, availability/response, rating/review quality, completed jobs, verified cancellation/no-show history, and price compatibility.
- Store matching weights in configuration/policy settings, not scattered constants.
- Initial development defaults are configurable, not permanent commitments: 60-second real-time response window; 5-minute temporary hold; 5 km initial radius, expanding by 5 km up to 20 km.
- Batched dispatch must avoid duplicate active requests to one provider for the same request, record attempts/outcomes, and stop outstanding requests when assigned, cancelled, or expired.

## Booking and scheduling invariants
- Backend and database are authoritative for availability and booking state.
- Provider acceptance must create an atomic temporary slot hold after a conflict check.
- An active hold blocks overlapping booking attempts for that provider until confirmed, expired, or released.
- Confirmed bookings reserve the relevant time range. Cancellation or expiry releases the reservation.
- Protect concurrent booking attempts with transactions, appropriate locking, and constraints. Frontend checks are insufficient.
- Real-time: provider acceptance -> temporary hold -> customer confirmation -> confirmed booking. No advance payment is required in the initial real-time flow.
- Advance: provider acceptance -> temporary hold -> configured booking payment (initially BDT 500) -> backend verifies SSLCommerz -> confirmed booking.
- A frontend payment-success redirect is never proof of payment.
- Failed/abandoned payment or expired hold must not confirm a booking.
- Late payment callbacks must be reconciled safely and must not create a conflicting booking.
- Use explicit, validated state transitions. Record actor, timestamp, previous state, new state, and reason.
- Group jobs track each provider allocation independently. Group payment amount and partial-group refund behavior are OPEN.
- Provider cancellation of a confirmed advance booking triggers the applicable refund and replacement workflow.
- Customer cancellation policy is proposed and requires approval before production enforcement.
- When the other side did not come after the booked time, the report cancels at once and counts like a cancellation of that side (user decision, for workers and for machine rentals). Every other allegation needs a response or review before it affects anyone.

## Payments and notifications
- Use SSLCommerz sandbox initially.
- Verify payment callbacks on the backend and make callback processing idempotent.
- Prevent duplicate charges, refunds, and booking confirmations.
- Maintain auditable payment/refund records with booking, payer, amount/currency, purpose, method, gateway reference, statuses, and timestamps.
- Record cash settlement separately from online gateway transactions if supported.
- Provider payout and platform commission are OPEN. Do not invent a payout or commission flow.
- Persist required in-app notifications so users can see them after reconnecting.
- Keep notification delivery modular. External push services are optional; SMS is deferred and provider/cost are OPEN.
- WebSocket may deliver immediate chat and booking/status updates. Do not add STOMP unless approved.
- Chat messages must be associated with a booking or job, and access must follow booking/membership permissions.

## Testing and delivery
- Test matching, availability, booking transitions, slot holds, expiry, payment callbacks, refunds, notifications, and authorization.
- Include failures, timeouts, duplicate callbacks, and concurrent booking attempts.
- Verify two simultaneous conflicting requests cannot both reserve the same provider.
- Do not use mock data as production data.
- Implement one roadmap phase at a time. Before coding, state a short plan and affected modules.
- After each phase, report changed files, tests, results, and limitations. Do not start the next phase until acceptance criteria pass.
