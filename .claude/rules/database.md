---
paths:
  - "backend/**/*"
  - "database/**/*"
  - "db/**/*"
  - "migrations/**/*"
---

# Database Rules

Follow KormoBazar SRS. The database is part of the correctness boundary for booking, payment, and location search.

## Technology and scope
- Use PostgreSQL with PostGIS.
- Use spatial geography/geometry fields and appropriate spatial indexes for nearby-provider search.
- Keep the application as a modular monolith. Do not introduce a separate database per module or microservice.
- Machinery rental is approved and uses its own tables in the same database (SRS Section 16). Advanced recurring schedules and other later-phase entities must not delay MVP schema work.
- Flyway is optional in the SRS. If adopted, use ordered, versioned migrations. Do not assume it is installed until decided.

## Schema design
- Use primary keys, foreign keys, NOT NULL, appropriate UNIQUE and CHECK constraints, and indexes where they protect integrity or query performance.
- Use appropriate numeric precision for money. Store currency where needed. Never use floating-point types for monetary values.
- Use consistent timestamp handling and store timestamps needed to audit state changes and expiry.
- Avoid duplicating derived values as independent sources of truth without a consistency strategy.
- Do not finalize unresolved ERD relationships by guessing. The exact relationship between Booking and BookingProvider must be decided in the ERD.
- MVP entity candidates include User, UserCapability, ProviderProfile, ProviderSkill, ServiceCategory, Gig, JobPost, JobRequirement, JobApplication, PriceOffer, ProviderAvailability, Booking, optional BookingProvider, BookingStatusHistory, AvailabilityReservation, MatchingRequest, MatchingAttempt, Payment, Refund, Notification, optional Conversation/ConversationMember/Message, Review, ReliabilityEvent, Complaint, NoShowReport, AdminAuditLog, and PolicySetting.
- Treat this list as a planning baseline, not an instruction to create every table before its workflow is implemented.

## Booking and reservation integrity
- A job application or price offer must not reserve a time slot.
- Represent confirmed reservations and temporary holds so overlapping allocations can be detected.
- A temporary hold starts only after provider acceptance and has an expiry timestamp.
- A confirmed booking reserves the provider's relevant time range.
- Expired, cancelled, or released holds must no longer block availability.
- Enforce conflict prevention at database/transaction level, not only with an application pre-check.
- Use appropriate transaction isolation/locking and suitable constraints to prevent concurrent overlapping reservations for one provider.
- A future booking blocks only its relevant date/time range.
- Keep each provider allocation in a group job individually trackable.
- Record booking state history with actor, previous state, new state, reason, and timestamp.
- Make expiry processing safe to retry. Reprocessing an expired hold must not corrupt state or release another active reservation.

## Payment integrity
- Store payment and refund records separately from booking state.
- Store gateway transaction reference and enforce uniqueness where appropriate.
- Store amount, currency, payment purpose, method, payer, related booking, gateway status, refund status, and timestamps.
- Design callback processing to be idempotent.
- Prevent duplicate successful payment records, duplicate refunds, and duplicate booking confirmation.
- Do not mark payment successful based only on a browser redirect.
- Record late callbacks for reconciliation without violating booking/slot integrity.
- Do not create payout/commission schema or logic based on assumptions. Provider payout and platform commission are OPEN.
- Do not implement group payment calculation until approved.

## Geospatial and query performance
- Create and use PostGIS spatial indexes for nearby search.
- Index actual query patterns, including foreign keys and frequently filtered status/date fields where justified.
- Paginate marketplace results.
- Avoid unnecessary location updates and storing more precise location history than required.
- Validate coordinate ranges and geometry SRID consistently.
- Use query plans and realistic test data before adding speculative indexes or caching.

## Migrations and data changes
- Never silently edit an already-applied migration in a shared environment. Add a new migration.
- Keep migrations small, ordered, and reversible where practical.
- Do not delete or rewrite user data as a side effect of schema changes without an explicit migration plan.
- Keep seed/demo data separate from production data.
- Do not insert fake users, bookings, payments, or reviews into production.
- Test migrations against a clean database and, where practical, an existing database snapshot.
- Update ERD/schema documentation when relationships or constraints change.
