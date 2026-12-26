# KormoBazar

## Software Requirements Specification (SRS)

**Version:** 0.15  
**Status:** Revised implementation baseline  
**Project type:** Location-based, two-sided digital marketplace  
**Primary platforms:** Mobile-first responsive web application / Progressive Web App (PWA)

---

## 1. Purpose

KormoBazar is a location-based marketplace that connects customers with workers and service providers. Customers can discover nearby providers, post jobs, request immediate work, and schedule work for a future date.

The platform's core value is reliable location-based matching, scheduling, booking, double-booking prevention, communication, and payment handling.

The first release prioritizes labor hiring and the booking lifecycle. Machinery rental is being built now by decision of the product owner, see Section 16. Advanced home-service workflows are retained as future scope and must not delay the MVP.

## 2. Product Scope

### 2.1 Marketplace categories

| Category | Description | Release |
|---|---|---|
| Labor | Daily, short-term, and advance worker hiring | MVP |
| Home services | Plumbers, electricians, cleaners, AC mechanics, housekeepers, etc. | Later phase, using the provider foundation |
| Machinery | Tractors, harvesters, excavators, tools, and other rentable equipment | In progress, Section 16 |

### 2.2 User capabilities

A user has one account. The account type is chosen at signup: Customer or Worker.

| Capability | Description |
|---|---|
| Customer | Searches for providers, posts jobs, requests workers, and manages bookings |
| Worker / service provider | Creates a provider profile, publishes services, sets availability, and accepts work |
| Machinery owner | Any customer or worker who publishes a machine and manages its rental requests. No approval is needed |
| Admin | Manages accounts, listings, bookings, policies, reports, and disputes |

Worker and home-service provider are one account type, shown to users as Worker.

Capability combinations:

- A customer account cannot also work as a worker.
- Customers and workers can both rent out machines on their own account. Only customers can rent a machine. See Section 16.1.
- Machinery owner cannot be selected at signup.

**Operator policy:** An operator is a person who operates a rented machine. The owner offers and arranges the operator, who needs no KormoBazar account.

## 3. Goals

- Help customers find suitable nearby workers.
- Help workers discover relevant nearby jobs.
- Support immediate and future-dated bookings.
- Prevent overlapping bookings and double allocation.
- Make booking, cancellation, payment, and refund status clear.
- Reduce dependence on informal middlemen.
- Provide a simple mobile-first experience for users with limited digital experience.

## 4. Release Scope

### 4.1 MVP: required

The first usable release must include:

1. Account registration, login, and email verification.
2. Customer and worker/provider capabilities.
3. Worker profiles, skills, service categories, and gigs.
4. Customer job posts and provider applications.
5. Location-based provider discovery using PostgreSQL/PostGIS.
6. Provider online/offline presence and availability.
7. Rule-based matching and batched request dispatch.
8. Real-time booking.
9. Advance booking with the BDT 500 booking payment rule.
10. Temporary slot holds, booking expiry, and double-booking prevention.
11. Basic online payment integration, payment verification, and refund handling.
12. In-app notifications and the required booking/status updates.
13. Basic customer-provider communication.
14. Booking history, cancellation, reviews, and basic admin controls.
15. Automated tests for critical booking and payment rules.

### 4.2 Later releases, not MVP blockers

- Advanced recurring home-service schedules and category-specific capacity rules.
- Group booking enhancements and group chat.
- AI-assisted search and job-description generation.
- Demand analytics and advanced operational dashboards.
- SMS notifications and external push-notification services.
- Advanced verification workflows.

The architecture should allow these capabilities to be added without rebuilding the MVP. Do not implement them before the core labor booking workflow is stable.

## 5. Technology Baseline

| Layer | Technology |
|---|---|
| Frontend | Next.js, TypeScript, Tailwind CSS |
| Backend | Java, Spring Boot, REST APIs |
| Database | PostgreSQL with PostGIS |
| Maps | Leaflet.js or Google Maps |
| Online payments | SSLCommerz, sandbox initially |
| AI integration | Google Gemini API, later phase |
| Version control | Git and GitHub |
| Frontend deployment | Vercel |
| Backend deployment | Render |

### 5.1 Required supporting technologies and practices

- **Spring Security:** Authentication and API authorization.
- **Spring WebSocket:** Live in-app chat and immediate booking/status updates when required by the implemented workflow.
- **Database transactions, constraints, and indexes:** Required for booking, payment, and location-search correctness.
- **Testing:** Unit and integration tests for matching, booking transitions, slot holds, payment callbacks, and refunds.
- **Bean Validation:** Validate incoming API data.
- **Spring Data JPA / Hibernate:** Use if the backend uses JPA for PostgreSQL access.

### 5.2 Optional and deferred tools

- **Redis:** Optional. Do not install or implement in the MVP. Reconsider only if measured performance or scaling needs justify it.
- **STOMP:** Optional protocol over Spring WebSocket. Start with the simplest WebSocket implementation that meets the requirements. Add STOMP only if routing/subscription needs justify it.
- **Flyway:** Optional database migration tool. Useful for coordinating schema changes across the team.
- **Docker:** Optional. Defer unless team setup or deployment requires it.
- **Selenium:** Recommended for browser-based end-to-end tests. Playwright is not also required.
- **JUnit 5 and Mockito:** Recommended for backend tests.
- **Testcontainers:** Optional integration-testing helper; commonly requires Docker.
- **Firebase Cloud Messaging / OneSignal:** Optional external push-notification services.
- **SMS provider:** Deferred. SMS fallback is desirable for workers who may not regularly open the app, but provider, cost, and rollout are **OPEN**.
- **OpenAPI / Swagger:** Optional API documentation.
- **JWT with refresh tokens:** A recommended authentication approach; finalize the exact session design during implementation.

Do not introduce microservices. Use a modular monolith in Spring Boot. Do not add tools only for a small performance gain.

## 6. Accounts, Authentication, and Profiles

### 6.1 Registration and authentication

- Users register and sign in with email and password.
- The signup form asks for name, email, password, and account type (Customer or Worker). The first username is the part of the email before the "@", with a number behind it when it is taken. An email name that is too short or only a number gets a generated username.
- Users can change their username in the profile. No two accounts share one. It has 3 to 30 small letters, numbers, dots or underscores, with at least one letter. Links to a worker use the username.
- Phone number and address are added later from the profile.
- Phone number is required before a worker goes online or applies for work, and before a customer posts a job. It is not verified by OTP, because SMS has a cost.
- Email is verified through a link sent to the account email.
- A forgotten password is reset through an emailed link that works once and for 30 minutes. It signs the user out everywhere.
- Emails are sent only for email verification, password reset, a paid advance booking, and the customer's invoice after completed work. All other news uses in-app and push notifications.
- Workers can add service categories later without creating another account.
- Customers and workers can delete their account after a confirmation. It cannot be undone. Name, email, phone, bKash number, photo, address, location, messages, notifications and own posts are removed from the database. Completed work and payment records stay for the other side, without a name, contact details or exact address.
- An account cannot be deleted while work is held, waiting for payment or confirmed, or while money waits for a bKash number.
- Backend authorization must enforce account capabilities and permissions.
- Rate-limit login endpoints. Initial login default: 5 attempts per email in 15 minutes, tune after testing.

### 6.2 User profile

A profile includes name, profile photo, phone number, general location, and account status.

NID verification may be added later according to the final verification policy. Sensitive identity documents must never be publicly exposed.

### 6.3 Worker/provider profile

A provider profile may include:

- Skills and service categories.
- Description and experience.
- Expected wage or service price.
- Service area and travel radius.
- Work samples or relevant documents, where useful.
- Rating and completed-job count.
- Online/offline and looking-for-work controls.
- Availability calendar.
- Published gigs.

## 7. Marketplace and Listings

### 7.1 Provider gigs

Providers can publish gigs describing the work they offer.

A gig includes:

- Title and category.
- Description and required skills.
- Price or expected wage.
- Pricing unit, such as per hour, day, visit, or negotiated.
- Service location or service area.
- Availability information.
- Relevant photos.
- Status: active, paused, or hidden.

A provider can edit, pause, or permanently delete an own gig. Bookings already made from it are not affected.

Customers can browse gigs, filter results, view provider details, and request a booking.

### 7.2 Customer job posts

A job post includes:

- Work title and description.
- Required category/skills.
- Number of workers required.
- Work location.
- Start date, duration, and working hours.
- Proposed wage or budget.
- Optional requirements.
- Status: open, partially filled, filled, waiting for a new time, cancelled, or expired.

The customer needs a phone number in the profile before posting a job.

One post takes at most 50 workers. A booked worker takes one place, and the place opens again when that booking is cancelled or expires. Completed work keeps its place. A full post is not shown to workers.

When the start time passes with free places, the post is hidden from workers and the customer is asked for a new start time or to close it. A new time keeps the duration, and waiting applicants are notified. Workers who are already booked keep their own time. Without an answer the post expires 12 hours after its start time (initial default).

A provider's own service stays visible while the provider is working. Only the booked time is blocked in the calendar.

Providers can discover relevant job posts and apply. They see the photo of the customer on a post, the name only once there is a booking. A job application does not itself reserve the provider's availability.

### 7.3 Job applications and price offers

- Providers can submit an application to a job post.
- A customer can review and accept or reject applications.
- A provider who cancelled the booking of a job post can apply to it again while it is open, and the home screen keeps suggesting it, since the provider may have time again. A provider whom the customer rejected, or who did not come, cannot.
- Application status and history must be stored.
- A price offer can be submitted where the job allows negotiation.
- An offer does not reserve a slot until the required booking flow creates a temporary hold.
- Offer acceptance, rejection, and counter-offer behavior must be auditable.

## 8. Presence, Availability, and Scheduling

### 8.1 Presence

Providers use an explicit **Go Online / Go Offline** control.

- Going online needs a work category and a phone number, then asks for the current location. The saved profile area is used when the phone gives no location.
- Online means the provider can receive eligible real-time requests.
- A provider whose app has been closed for a configured time (initially 60 minutes) goes offline automatically.
- Offline means the provider does not receive new real-time requests.
- Logging in does not automatically mean the provider is online.
- The map on the customer home shows only workers who are online within the matching radius (initially 20 km), at rounded places, with a separate pin for each kind of work.
- A provider may remain visible in static marketplace search while offline, but must not be labelled immediately available.
- A provider may be online but unavailable for a specific date/time due to a booking or temporary hold.

### 8.2 Availability calculation

Availability must be calculated from:

- Provider presence.
- Service category and provider skills.
- Existing confirmed bookings.
- Active temporary slot holds.
- Provider schedule and declared capacity.
- Requested date/time and work duration.

Do not rely on one `is_available` boolean as the only source of truth.

### 8.3 MVP scheduling rules

- Store booking start and end date/time.
- Check for overlapping bookings and active holds before creating a reservation.
- A confirmed booking reserves the relevant time range.
- A temporary hold blocks conflicting booking attempts until it expires or is released.
- Cancellation or expiry releases the relevant reservation.
- Recalculate availability after booking status changes.
- The backend and database must protect against concurrent booking attempts.

Advanced recurring schedules and configurable concurrent capacity are later-phase features.

## 9. Location-Based Search and Matching

### 9.1 Eligibility filtering

A provider is eligible when:

- Their category and skills match the request.
- Their service area covers the requested location.
- Their account is active and not suspended.
- Their presence meets the request type.
- Their schedule and capacity allow the requested work.
- They do not have a conflicting confirmed booking or active hold.

### 9.2 Ranking

The MVP uses a transparent, rule-based weighted score. Possible factors:

- Skill/category match.
- Distance from the job location.
- Availability and response status.
- Provider rating and review quality.
- Completed jobs.
- Cancellation and no-show history.
- Price compatibility.

Current score for real-time requests (points are configurable):

- Distance: up to 50, less the farther the provider is within the current search radius.
- Completed jobs: up to 15, all of them from 20 jobs.
- Price: up to 15, all of them when the provider's usual price is within the customer's offer.
- Cancellations: up to 20 are taken away, by the share of confirmed jobs the provider cancelled.

Low rated providers are still asked after the others (Section 9.4), and a replacement search uses distance alone (Section 13.6).

Weights must be configurable rather than scattered as hard-coded constants. Do not describe the system as AI-powered unless a trained and evaluated model is actually used.

### 9.3 Initial configurable defaults

The following are starting values for development and testing, not permanent business commitments:

| Setting | Initial value | Notes |
|---|---:|---|
| Real-time provider response window | 60 seconds | Admin-configurable |
| Temporary booking hold | 5 minutes | Applies after provider acceptance while customer confirmation/payment is pending |
| Initial search radius | 5 km | Expand in steps if no eligible provider is found |
| Search radius expansion | +5 km per step | Stop at configured maximum |
| Maximum search radius | 20 km | Admin-configurable |
| Matching weights | Configurable | Tune after testing with realistic scenarios |

These values must be stored in configuration/policy settings, not duplicated as constants. The admin must be able to change supported values.

### 9.4 Batched dispatch

- Notify the highest-ranked eligible group first.
- If no provider accepts within the response window, notify the next group.
- Only providers who have the requested work among their profile skills are eligible.
- Providers with a low average rating (initially below 3.5, configurable) are notified after the others. Providers without a rating are not held back.
- Do not send duplicate active requests to the same provider for the same request.
- Stop outstanding requests when the booking is assigned, cancelled, or expired.
- Record dispatch attempts and outcomes.
- A provider acceptance must trigger an atomic temporary slot hold before the customer is allowed to proceed.

## 10. Booking System

The MVP supports real-time and advance labor bookings. Their confirmation rules are deliberately distinct.

### 10.1 Real-time booking flow

1. Customer selects a work category and enters location, work details, required time/duration, and the amount they offer. The worker sees this amount in the request.
2. System finds and ranks eligible online providers.
3. System dispatches requests in ranked batches.
4. Provider accepts or rejects within the response window.
5. When a provider accepts, the backend atomically creates a **temporary slot hold** for the requested time range.
6. The customer receives the accepted provider's details and a confirmation prompt.
7. The customer confirms within the hold period.
8. On customer confirmation, the temporary hold becomes a confirmed booking.
9. If the customer does not confirm before the hold expires, the system expires the pending request and releases the slot.
10. Parties communicate and perform the work. The provider presses "Start work" at the place of work, at most one hour before the booked time. See Section 12.5.
11. Either party submits task completion after the work has started. The other party is asked right away, on any screen. The booking is completed only when they confirm it. If they answer that the work is not done, the first party is notified and either party can submit it again. Without an answer the booking is completed 12 hours after the submission.
12. Both parties may rate each other after completion.

**Real-time payment rule:** No advance booking payment is required for the initial real-time labor flow. Any later payment/settlement is recorded according to the agreed payment method. The booking must not remain unconfirmed merely because no advance payment is collected.

### 10.2 Advance booking flow

1. Customer opens a provider profile or gig.
2. Customer requests a future date/time, duration, number of workers, and work details.
3. Backend checks availability and sends the request to the provider.
4. Provider accepts or rejects.
5. On acceptance, backend atomically creates a temporary slot hold and marks the request as **Accepted, Awaiting Booking Payment**.
6. Customer is asked to pay the configured booking amount, initially **BDT 500**.
7. The customer must complete payment before the temporary hold expires.
8. Backend verifies the payment gateway callback. A frontend success page is not proof of payment.
9. After verified successful payment, the system converts the hold into a confirmed booking and sends confirmation to both parties.
10. If payment fails, is abandoned, or the hold expires, the request expires and the slot is released. Any late payment callback must be reconciled safely and must not create a conflicting booking.
11. Contact details and booking communication are unlocked according to the confirmed-booking policy.

**Several days of one provider (product owner decision):**

- The customer can choose up to 10 days at once. The booking payment is BDT 500 **once**, for any number of days. One verified payment confirms all of them.
- All days are booked together or not at all, at the listed price of the provider, with the same start time and duration. Each day is then its own booking, with its own start, completion, bill and review.
- The BDT 500 counts towards the price of the last day.
- If today is one of the days, it needs no payment. The provider is asked for it separately, as for any booking for today.

### 10.3 Temporary slot hold and timeout rules

- The hold begins only after provider acceptance.
- The hold must be created atomically with a conflict check.
- While a hold is active, another customer cannot reserve an overlapping slot for the same provider.
- The hold has an expiry timestamp and is automatically released on timeout.
- Customer confirmation or verified payment must occur before expiry, according to booking type.
- A failed or expired request must release its hold.
- A late payment callback must not silently confirm an expired booking if the slot has since been reserved by someone else. The system must mark it for reconciliation and refund/review according to the payment policy.
- Hold duration is configurable. Initial development default: 5 minutes.
- Database transactions/locking and appropriate constraints must enforce this behavior. Frontend checks alone are insufficient.

### 10.4 Booking states

Use explicit, validated state transitions. Suggested states:

- Draft.
- Request sent.
- Accepted, awaiting customer confirmation.
- Accepted, awaiting booking payment.
- Temporarily held.
- Confirmed.
- In progress.
- Completion submitted.
- Completed.
- Rejected.
- Cancelled by customer.
- Cancelled by provider.
- Expired.
- Disputed.

The implementation may combine equivalent internal states, but the user-facing status must remain clear. Record actor, timestamp, previous state, new state, and reason for each transition.

## 11. Group Booking

Group booking means one customer needs multiple workers for one job. Each worker must remain individually trackable.

### 11.1 Workflow

1. Customer creates a job with the required worker count.
2. System finds suitable providers.
3. Customer sends requests or the system dispatches requests in batches.
4. Each provider accepts or rejects independently.
5. Each accepted provider receives an individual booking record and individual slot hold.
6. The job tracks progress, such as 6 of 10 positions filled.
7. Dispatch stops when the required worker count is reached or the customer closes the job.
8. Completion and cancellation are tracked per provider.

### 11.2 Group booking payment rule

The booking amount for a multi-worker job is **OPEN**.

The SRS must not assume whether BDT 500 is charged once per group/job or once per worker booking. Before implementing group advance-booking payments, the product owner must decide:

- Whether payment is per job/group or per accepted worker.
- Whether partial group confirmation is allowed.
- How refunds work when only some workers cancel or are replaced.
- Whether the amount changes with worker count or job value.

Until decided, do not implement an assumed group payment calculation.

### 11.3 Group booking behavior

- One worker's cancellation must not automatically cancel other workers.
- Customer can seek a replacement for a cancelled worker.
- Each worker's payment, availability, rating, and task status remain individually trackable.
- Group chat is deferred beyond the MVP unless required for the first demonstration.

## 12. Payment, Refunds, and Provider Payout

### 12.1 MVP payment requirements

- Advance labor booking requires the configured booking payment, initially BDT 500.
- Real-time labor booking does not require an advance booking payment in the initial rules.
- Payment gateway integration uses SSLCommerz sandbox initially.
- Cash settlement, if supported in a flow, must be recorded separately from online gateway transactions.
- Payment status must be verified on the backend.
- Payment callbacks must be idempotent.
- Duplicate charges, duplicate refunds, and duplicate booking confirmation must be prevented.
- Maintain an auditable transaction ledger.

### 12.2 Payment records

Store at minimum:

- Booking reference.
- Payer.
- Intended payee, if applicable.
- Amount and currency.
- Payment purpose/type.
- Payment method.
- Gateway transaction reference.
- Payment status.
- Refund status.
- Timestamps.
- Related cancellation or dispute.

### 12.3 Refund rules

- Provider cancellation of a confirmed advance booking returns the full booking payment to the customer.
- Customer cancellation splits the booking payment as described in Section 13.2.
- A correct payment that arrives too late or twice is returned in full. A risky or wrong payment waits for review by an admin (Section 19.6).
- Refunds and shares go to the bKash number in the user's profile. Without a number they wait until one is saved.
- While SSLCommerz runs in sandbox mode, refunds are recorded and announced, but no real money moves.
- Failed or expired booking attempts must not be treated as confirmed bookings.
- Refund requests and gateway responses must be recorded.
- Prevent duplicate refunds through idempotency and transaction-state checks.

### 12.4 Provider payout and platform commission

Both are **OPEN business decisions**. The SRS does not assume that KormoBazar will collect the full job price or take a commission.

Before enabling platform-collected job payments in production, decide:

- Whether the platform charges a commission.
- Commission type: percentage, fixed amount, or category-specific.
- Who pays the commission: customer, provider, or both.
- Whether providers are paid manually or through a supported payout method.
- Payout timing, minimum payout amount, fees, failed payout handling, and refund/chargeback adjustments.
- Whether the platform holds funds until job completion or uses another settlement process.

Until these decisions are approved, do not invent a payout flow or show an unapproved commission deduction. The MVP may demonstrate booking-payment collection and refund handling in sandbox without claiming that a complete provider payout system exists.

### 12.5 Work time and final bill

- The provider can press "Start work" only within 100 metres of the place of work (configurable). The backend checks the location that the phone sends.
- Work time runs from "Start work" until one side says that the work is done. Without "Start work" no extra time is charged.
- The first 15 minutes beyond the booked duration are free (configurable).
- Each further minute costs a part of the extra hourly rate: agreed price divided by booked hours, plus BDT 100 (configurable).
- The other side sees the bill before confirming that the work is done. If they disagree, the bill is removed.
- After completed work KormoBazar keeps nothing. The whole paid advance counts towards the price and goes to the provider's bKash number (sandbox: recorded only). The customer pays the rest to the provider directly. When the bill is below the advance, the difference goes back to the customer.
- The customer gets the invoice by email.

## 13. Cancellation, Replacement, and Reliability

### 13.1 Cancellation

Support cancellation by:

- Customer.
- Worker/provider.
- Mutual agreement.
- Admin, where required.
- System expiry or timeout.

The customer or provider has to choose a reason before cancelling a request or booking. Each side gets 5 to 7 prepared reasons and "Another reason" with a text of its own. The reason is stored for admin review and is not shown to the other side.

Record the actor, reason, timestamp, and related booking. Cancellation must trigger the correct slot release and payment/refund handling.

### 13.2 Initial advance-booking rule

- Customer cancels a confirmed advance booking: of the BDT 500, 200 go back to the customer, 200 go to the provider and 100 stay with KormoBazar. The amounts are configurable.
- Provider cancels a confirmed advance booking: the customer gets the full BDT 500 back. No replacement search starts.
- Either side can cancel confirmed work until the provider has pressed "Start work" at the place of work, also after the booked start time. Nobody can cancel once one side has said that the work is done.
- Several days with one payment (product owner decision): each day can be cancelled on its own. While other days are left, nobody gets money and the BDT 500 stays with them, no matter which side cancelled or did not come. When the last day that is left ends this way, the rules above apply to it.

### 13.3 Real-time cancellation

- No advance booking payment is required.
- Customer cancellation is free. After more than 3 cancelled confirmed real-time requests (configurable), new requests of this customer are dispatched 15 seconds later and low rated providers are asked first, others if there are none. This is internal and does not change the public rating.
- Provider cancellation affects provider reliability.
- If a provider cancels a real-time booking, the system searches for a replacement at once. See Section 13.6.
- Repeated cancellations or no-shows may trigger warnings, temporary limits, or admin review.

### 13.4 No-show reporting and verification

**Provider does not come (product owner decision, replaces the earlier review workflow):**

1. The provider must press "Start work" within 100 m of the place of work.
2. If the booked start time has passed without it, the customer sees the button "The worker did not come". Work that was booked to start right away, and real-time work, shows it one hour after the start (initial default).
3. Pressing it cancels the booking at once, without a review, also when the provider was there but forgot to press "Start work".
4. A paid advance goes back to the customer in full. The provider gets nothing.
5. It counts like a cancellation by the provider in the internal ranking (Section 9.2). The public star rating does not change.
6. The customer is asked to book another provider from the marketplace. No replacement search starts. The place in a job post opens again.
7. The provider is notified.

**Appeal (user decision):** A provider, machine owner or renter who was marked as a no-show can disagree once within 7 days. An admin accepts or rejects it with a reason that the user reads. An accepted no-show no longer counts in the ranking, the numbers of the user, or the search radius of an owner. The booking or rental stays cancelled and no money moves.

**Customer does not come:** a review workflow is not built yet. Such a report must not automatically penalize the customer.

### 13.5 Reliability

Maintain a reliability record based on completed jobs, verified cancellations, verified no-shows, disputes, and feedback.

Keep public star ratings separate from internal reliability and dispatch signals. Unverified allegations must not reduce a user's reliability score, except a provider no-show under Section 13.4.

### 13.6 Replacement workflow

This applies to real-time bookings only. Marketplace bookings and job posts start no new search. The place in a job post opens again.

When a provider cancels:

1. Mark the original booking as cancelled by provider.
2. Release the provider's reservation.
3. Create a new request with the original job details. Work that should have started already starts now, with the same duration.
4. Continue the search time where it stopped when the provider accepted. It is not reset, but at least 3 minutes are left (configurable).
5. Find other eligible providers. Who cancelled or declined is not asked again.
6. Dispatch requests in batches by distance alone, without holding back low rated providers.
7. Notify the customer about replacement progress.
8. Link the replacement booking to the original booking for audit history.

## 14. Notifications and Communication

### 14.1 MVP notifications

Notifications are required in the MVP because dispatch and booking depend on timely responses.

Support persistent in-app notifications for:

- New real-time work requests.
- Booking accepted or rejected.
- Customer confirmation required.
- Booking payment required, successful, or failed.
- Temporary hold expiring or expired.
- Booking confirmed.
- Booking cancellation and replacement progress.
- Upcoming booking reminders.
- New chat messages, where chat is enabled.
- Task completion and complaints.
- No-show reports and responses.

Critical notifications must be stored so users can see them after reconnecting.

### 14.2 Notification delivery

- In-app notifications are required in the MVP.
- WebSocket may be used for immediate in-app updates.
- External push notification services are optional.
- SMS fallback is deferred and requires a provider/cost decision. Keep notification delivery modular so SMS can be added later.
- Users may configure non-essential notification preferences. Critical booking/payment notifications must remain visible.

### 14.3 Live location on the way

- From one hour before the booked start until the provider presses "Start work", the customer of a confirmed booking sees on a map where the provider is and the way that is left.
- The provider's app sends the location every 5 seconds while it is open, and tells the provider about it. A browser stops this while the phone is locked.
- After 15 seconds without a new location, the customer is told that the provider may be offline. The last known place stays on the map.
- Only that customer can see it. Only the last place is kept, in memory for about an hour, never in the database.

### 14.4 Communication

- Customer and provider can communicate after the applicable booking confirmation/contact-unlock condition.
- Messages must be associated with a booking or job.
- Users can report abusive messages. See Section 19.7.
- Chat access follows booking and membership permissions.
- When the work or rental is completed or cancelled, its chat leaves the message list and nobody can write any more. Both sides can still read it from the details of that work or rental, if there are messages.
- Each side can delete a conversation for itself, also while the work is confirmed. The other side keeps it, and so do reports and disputes. A new message brings the chat back, without the deleted messages.
- A phone-call button may open the device's native dialer with the number prefilled. The app must not silently place a call.

## 15. Ratings and Reviews

- After completion both parties are asked for a rating of one to five stars with an optional message. They can skip it.
- Customer can rate a provider after a completed booking.
- Provider can rate a customer after a completed booking.
- Ratings must be linked to a valid booking.
- Prevent duplicate ratings for the same party and booking.
- Allow users to report abusive or fraudulent reviews.
- Admin can review reported content. A hidden review is not shown and does not count in the rating.
- Rating and reliability score must remain separate.

## 16. Machinery Rental

The rules in this section are decisions of the product owner. They replace the earlier draft with an approved owner application, a counter-offer, and a BDT 2,000 deposit.

| Part | Status |
|---|---|
| Listings, search, calendar, requests, offers, cancellation (16.1 to 16.4) | Built |
| Chat, handover and return (16.6), late return amounts (16.7), ratings (16.8) | Built |
| Deposit (16.5), collecting the late fine | Built, with the SSLCommerz sandbox |
| Damage claims (16.9) and appeals of blocked owners (16.4) | Built |

### 16.1 Owners and listings

- Customers and workers can rent out machines. No admin approval is needed.
- Only customers can rent a machine, from another customer or from a worker. Nobody can rent an own machine.
- Required: 1 to 5 photos, category, name, condition, rent, and location. The gallery is allowed for listing photos. The owner also needs a phone number in the profile.
- The location is the one saved in the profile unless the owner chooses another one.
- The owner chooses rent by the day (default) or by the hour.
- Optional: a description, and an operator with an own fee for the same unit.
- The category is chosen from a short list of groups: vehicles and heavy machines, farming, construction, tools, power and others. The owner writes the kind of machine, such as a grinder, in the name.
- One listing is one machine.
- Customers see only the area until the rental is confirmed by the deposit.
- An owner can change a listing at any time. Requests that were already sent keep their price. A machine with a confirmed rental cannot be removed.

### 16.2 Operator

- The renter decides whether to take the operator. The fee is only added when the renter chooses it.
- Without an operator in the listing, the choice is shown but disabled, with a text that the machine comes without one.

### 16.3 Search, requests, and offers

- A customer with a saved location sees machines within 20 km (initial default), nearest first. Without a saved location the newest machines are shown.
- The calendar shows the days that are taken. A rental by the day starts and ends at midnight in Bangladesh, takes at most 30 days, and can also start today. A rental by the hour takes at most 24 hours. Both start at most 60 days ahead (initial defaults).
- The renter asks at the full price or offers a lower total. The owner always has to accept, also at the full price.
- The owner can only accept or decline. Only the renter can propose a price, and can send a new request after a decline.
- A request does not reserve the machine. Accepting it does, and the database prevents overlapping rentals. Other requests for the same time are declined and their renters notified.
- A request without an answer expires after 24 hours, at the latest at the start of the rental, or at the end of the first day for rent by the day (initial defaults).
- After the deposit is paid both sides see the phone number, the renter sees the full address, and a chat opens. All of this closes when the rental ends, except that both sides can still read the messages (Section 14.4).

### 16.4 Cancellation

- Both sides must give a reason. A renter can withdraw a request that has no answer yet at no cost.
- **Renter cancels a confirmed rental:** the deposit is split into BDT 200 for the owner, BDT 200 back to the renter, and BDT 100 for KormoBazar. The same split applies when the renter does not come.
- **One side does not come:** when the first day has passed without a handover, or the first hour for rent by the hour, the other side can report it. The rental is cancelled at once and it counts like a cancellation by the side that did not come. The one who reports gets no penalty.
- A rental without a handover or a report is closed one day after its end, without a penalty for anyone (initial default). The deposit goes back to the renter in full.
- **Before the deposit is paid:** the renter can withdraw at no cost. The owner cannot step back during these 20 minutes.
- **Owner cancels a confirmed rental:** all machines of this owner are shown 1 km less far, so 20 km becomes 19 km, and so on. The deposit goes back to the renter in full, also when the owner does not come.
- Below 10 km the owner is blocked from renting out machines and from accepting requests. The rest of the account stays open.
- The app does not tell owners the distance (user decision), only admins see it. Before cancelling, owners read that doing it often blocks them.
- A blocked owner can appeal once for each block. An admin accepts or rejects it with a reason that the owner reads. After an accepted appeal the owner starts again with 20 km. The history stays, but only later cancellations count. A rejected appeal is final for that block.

### 16.5 Deposit

- After the owner accepts, the renter has 20 minutes to pay BDT 500 online. The machine is blocked for others during this time. Without the payment the booking ends and the machine is free again.
- The time to pay ends earlier when the rental itself ends earlier.
- The payment must be verified on the backend before the rental is confirmed. A valid payment that comes too late or twice is refunded in full. One that is not valid goes to an admin (Section 19.6).
- The deposit is shared out once, when the rental is completed or cancelled. Rentals that were confirmed before there were deposits go on without one.
- Without damage, the deposit counts towards the rent. The renter pays BDT 500 less to the owner, and the system gives the BDT 500 to the owner.
- When the whole rent is below BDT 500, the renter gets the rest of the deposit back. After a late return, the rent for the extra time and the fine are taken off first.
- With reported damage, the deposit is held until an admin has decided (Section 16.9).
- The rest of the rent is paid in cash.
- KormoBazar takes nothing from a rental that goes well. It only gets BDT 100 when the renter cancels (Section 16.4) and the fine for a late return (Section 16.7).

### 16.6 Handover and return

- **Handover:** from the day of the rental on, the owner takes 4 photos of the machine: front, back, side, and meter or marks. Only then can "handed over" be pressed. The renter confirms that the machine was received, and the rental does not start without that. A machine that is still with an earlier renter cannot be handed over.
- **Return:** the renter takes the same 4 photos. Only then can "returned" be pressed. The owner confirms, or says that the machine is not back. Without an answer the return is completed after 12 hours.
- These photos must be taken live with the camera inside the app. Photos from the gallery are not accepted. The server adds the time.
- A web app cannot fully prevent a manipulated upload, so the photos are evidence and not proof.

### 16.7 Late return

- The renter pays the total rent divided by the booked days for every extra day, plus a fine of BDT 100 once per rental. The owner gets the rent for the extra time and KormoBazar gets the fine. Rent by the hour works the same way with hours.
- A day or hour that has started counts in full. The time stops when the renter submits the return.
- Both sides are notified when a machine is overdue. An overdue machine stays taken in the calendar, and the next renter gets it only after it is back.
- The app shows these amounts and the cash that is left to pay.
- After the end, the owner can report once that the machine is not back. The renter is told, and admins see it with the overdue machines. An admin then calls the renter or sends a reminder.
- An admin cannot end a rental. The deposit is held until the machine is returned.
- KormoBazar keeps the fine from the BDT 500 deposit and never relies on cash for it. The owner then gets BDT 400 from the deposit, and the renter pays the owner everything else in cash, including the BDT 100 that is missing from the deposit.
- Example: rent BDT 2,000 for 2 days, returned 1 day late. The renter owes 2,000 + 1,000 + 100 = BDT 3,100. The deposit covers 500, so the renter pays BDT 2,600 in cash. The owner gets 400 + 2,600 = BDT 3,000 and KormoBazar gets BDT 100.

### 16.8 Ratings

- After a completed rental both sides can rate each other once with 1 to 5 stars.
- A machine shows the average of its renters. Both sides of a rental see the average of the other one.
- These ratings are separate from the ratings of work, so a machine does not change the rating of a worker.

### 16.9 Damage

- Instead of confirming the return, the owner can report damage with a text and an amount, within the 12 hours of the return. Only one report for each rental.
- The renter reads the text and the amount and can answer once. Only admins read that answer. An admin can decide without it.
- Until the decision the rental is disputed: the deposit is held, the 12 hour rule stops, nobody can end or cancel the rental, and the chat stays open. The machine can be booked again for the time after the booked end.
- The admin compares both sets of photos and approves the amount, lowers it, or rejects the claim, never more than the owner asked for. The decision, its reason and both statements are recorded. Both sides read the reason, and the decision is final.
- An approved amount is added to the rent, and the deposit counts once towards the sum. The renter pays the rest to the owner in cash. The rules for a late return stay the same (Section 16.7).
- Example: rent BDT 2,000 and damage BDT 800. The owner gets the BDT 500 of the deposit and BDT 2,300 in cash.
- Normal wear is not damage. AI must never make the final decision.

### 16.10 States

- Built: requested, awaiting deposit, confirmed, handover submitted, in use, return submitted, disputed, completed, declined, cancelled, expired.
- Every change is recorded with the actor, the time, and the reason of a cancellation.

## 17. Home Services, Later Phase

Home services use the same provider account and marketplace infrastructure as labor. They require service-specific booking units and capacity rules.

Examples:

- A plumber may accept separate non-overlapping appointments in one day.
- An electrician may accept multiple short visits.
- A housekeeper may have recurring weekly engagements.
- A long-term engagement may reserve defined working days and hours.

Recurring schedules and advanced service-specific capacity are later-phase features. Do not let them block the MVP labor workflow.

## 18. Verification and Trust

MVP:

- Email verification.
- Account status and suspension controls.
- Basic report/complaint submission.
- Admin review of reported users and content.

Later phase:

- NID verification according to an approved policy.
- Verification document review.
- Advanced appeals workflow.

Do not expose NID numbers or verification documents publicly.

## 19. Admin Panel

MVP admin capabilities:

- View and search users.
- Review provider profiles and gigs.
- Manage service categories.
- View bookings and booking-state history.
- View payment/refund records.
- Review complaints and no-show reports.
- Restrict or suspend accounts.
- Configure supported matching, search, response-window, hold-duration, and booking-payment settings.
- View basic operational activity.

Later-phase capabilities include advanced verification, demand analytics, and expanded policy management.

All sensitive admin actions must be recorded in an audit log.

### 19.1 Access

- There is one admin role. Nobody can sign up as an admin.
- Admins sign in on their own page with a code sent to their email. They have no password.
- The admin address is a server setting. Its first sign-in makes the account an admin, unless it still has confirmed work or rentals.
- The backend checks the role in the database on every admin request. Admins cannot use the customer or worker area.

### 19.2 Users

- Admins search and filter users and see their profile, ratings, work, job posts, gigs, machines, rentals, payments, cancellations and no-shows. bKash numbers are masked.
- Admins can warn a user, suspend a user, end a suspension and write internal notes. Each needs a text. The user reads the reason of a warning or suspension, but never a note.
- An admin cannot warn or suspend another admin or the own account.

### 19.3 Suspension

- A suspended user can still sign in and finish confirmed work and rentals, including payment, chat, completion, handover and return. A booking that the worker has accepted can still be confirmed and paid.
- Everything new is blocked: requests, job posts, applications, gigs, machines, rentals, accepting and going online.
- Open job posts and unanswered requests are closed and the other side is told. They stay closed when the suspension ends.
- Gigs, machines and the worker are hidden from others during the suspension.
- A suspended user cannot delete the account.

### 19.4 Audit log

- It keeps the admin, action, target, reason, old and new values, and time. An action that cannot be logged is not done.
- The database refuses to change or delete entries.

### 19.5 Bookings

- Admins see work requests, job posts and rentals with filters for status, kind, category and day of creation, and search by ID or by the name of either side. These pages are read only.
- Work shows both sides, address, price, extra time, timeline with actor and cancel reason, asked workers, the replaced request, payments and payouts. A job post shows applicants and the work that came from it.
- A rental shows its timeline, the late return, and the handover and return photos side by side, the deposit with its settlement, payments and payouts. Besides the two sides of the rental, only admins can open these photos.

### 19.6 Payments

- Admins see all payments and payouts. bKash numbers are masked. As long as payouts are only recorded, the panel says so.
- Totals follow the payments that arrived in the chosen period: received = refunded to customers + paid to workers and machine owners + held for confirmed work and rentals + kept by KormoBazar. Deposits of rentals are part of all payment lists, totals and exports. Payments in review and closed ones are not counted.
- The amount, currency and risk that the gateway reports are stored with the payment.
- For a payment in review an admin either refunds exactly the amount that arrived, or closes it as not valid. Both need a reason, are final, and never confirm the booking. The customer is told the result, but not the reason.
- When the amount that arrived is not known or not in taka, it cannot be refunded in the panel.
- An account with a payment in review cannot be deleted.

### 19.7 Reports

- Signed-in users can report a worker profile, a review, a gig, a job post they applied to, a machine or a chat they are part of. They choose a reason, "Something else" needs a text. The limit is 10 reports per day, and one open report per user and target.
- The report keeps a copy of the content, so a later change does not hide it. A chat report keeps up to the latest 200 messages. An admin opens them in a step of its own, which is written to the audit log.
- An admin dismisses the report, hides the content, warns or suspends the user. One decision closes all open reports on the same target.
- The reporter is told that the report was looked at, without the result. The reported user never learns who reported.
- When an account is deleted, the copy stays until the case is closed and is then removed.

### 19.8 Disputes about completion

- After one side has rejected "the work is done", either side can ask KormoBazar for help and write what happened. The other side can answer once.
- From then on nobody can end, cancel or start the work or report a no-show, and the 12 hour rule stops, until an admin decides.
- Decisions: completed, completed with the extra time of the last "work is done", cancelled with the customer at fault, or cancelled with the worker at fault. Payouts follow the normal rules for completion and cancellation (Sections 12.4 and 13.2). It counts as a cancellation only for the side at fault, and no replacement search starts.
- Both sides read the reason. A decision is final.

- Damage claims of rentals and appeals of blocked owners have their own lists (Sections 16.9 and 16.4). Overdue machines are listed with the next rental of the same machine and the phone number of the renter. The ones that the owner reported come first. A reminder to the renter needs a text and is in the audit log.
- Admins can read the chat of work with a dispute and of a rental with a damage claim, each on purpose. Every reading is in the audit log.

### 19.9 Hidden content

- Admins can hide and show gigs, job posts, machines and reviews with a reason that the owner reads.
- Hidden content is not in any public list, page, map or rating. Its owner still sees it, with the reason.
- Agreed work and rentals go on. Unanswered applications and rental requests stay, but cannot be accepted while it is hidden.

### 19.10 Categories

- Admins can add and rename categories and switch them off and on, each with a reason. They cannot be deleted.
- A switched off category cannot be chosen for anything new. Its gigs are hidden from customers. Open job posts and listed machines go on.

### 19.11 Dashboard and insights

- The start page shows open reports, disputes, no-show appeals, damage claims, owner appeals, reported overdue machines and payments to review with the age of the oldest. Then numbers for today, 7 or 30 days, compared with the days before up to the same time of day: new users, work requests, confirmed, completed, cancelled, rentals and the money kept, and the workers who are online now.
- The demand map compares live requests and bookings of one worker with the workers who live in the same square of about 2 km. Squares with fewer than 3 customers are not shown.
- Live requests that ended without a worker are listed by area and category with count, share, usual hour and cause: nobody was nearby, nobody accepted, or the customer cancelled during the search.
- Suspicious activity shows 2 or more accounts with one bKash number, 5 or more confirmed bookings given up or missed in 30 days, and two users who gave each other 5 stars 3 times or more in both directions. The limits are in the server configuration. These are only hints. An admin can mark one as checked, and it comes back when something new happens.

### 19.12 Settings

- Admins can change the response window, slot hold, search radius (first, step, last), search time, the advance and its two shares for a cancellation by the customer. Each value has a range, the first radius cannot be larger than the last, and the shares together cannot be more than the advance.
- A change counts at once without a restart. A booking keeps the advance and shares it was made with.

### 19.13 Announcements

- Admins can send a message in Bangla and English to everybody, all customers or all workers, after a preview with the number of people. It shows in the app, and as a push message if chosen. No email.
- It is sent in batches, never twice to the same person, and cannot be taken back. Suspended users get it, admins and deleted accounts do not.

### 19.14 CSV export

- Work, job posts, rentals, payments and payouts can be exported with the current filters. bKash numbers are masked and addresses are left out. Every export is written to the audit log.

### 19.15 Call requests

- A visitor without an account can leave a mobile number and an optional question on the landing page. The limit is 3 requests per number and 300 in total within 24 hours (initial defaults).
- Admins see who waits for a call, the oldest first, call the number and mark it as called with a short note. The mark is in the audit log.

## 20. AI Integration, Later Phase

Google Gemini may later support:

- Natural-language search understanding.
- Turning rough job descriptions into structured fields.
- Bangla/English query assistance.
- FAQ and platform guidance. The chatbot on the landing page is only the screen for it so far: it shows the answers of the FAQ and offers to leave a number.

AI must not independently confirm bookings, override availability, determine payments, decide disputes, or bypass authorization. Core matching, booking, scheduling, and payment rules remain deterministic backend logic.

## 21. Non-Functional Requirements

### 21.1 Usability

- Mobile-first responsive design.
- Simple language and clear actions.
- Bangla-friendly UI, with English support where practical.
- Large touch targets and clear booking status.
- Avoid unnecessary steps for users with limited digital experience.

### 21.2 Performance

- Nearby search must use PostGIS spatial indexes.
- Paginate marketplace results.
- Use database indexes and transactions appropriately.
- Avoid unnecessary location updates.
- Define measurable response-time targets during testing.

### 21.3 Reliability

- Booking and payment state changes must be transactional.
- Duplicate requests must not create duplicate bookings or charges.
- Temporary holds must expire and release reliably.
- Real-time features must recover after temporary disconnection.
- Important notifications must persist.

### 21.4 Security

- Enforce authentication and capability-based authorization on the backend.
- Validate all inputs.
- Protect sensitive user and payment data.
- Rate-limit login, search, and request endpoints.
- Store secrets in environment variables or a secret manager.
- Use HTTPS in deployed environments.
- Verify payment callbacks on the backend.
- Maintain audit logs for sensitive operations.

### 21.5 Visual design

- Theme "Lagoon and Clay" for the landing, account, customer and worker screens: main surfaces `#0a7a81` and main action `#b85a32`, both with white text, page `#f5f9f9`, text `#0f2a2d`. The full palette and the rules for its use are in `docs/ui-redesign-plan.md`.
- Worker screens use the same colors with their own layout: no banner, and a navigation bar that is lagoon when online and white when offline, always with the state in words.
- The admin screens keep the light green theme until their own redesign: primary action Tailwind `emerald-700`, text `#15261c`, secondary text `#4b5e52`.
- White inputs and cards. No decorative gradients, glows, or emoji.
- Phones open on an app-style home screen with the logo, sign up, sign in, and help. Larger screens open on the landing page.

### 21.6 Accessibility and localization

- Responsive mobile and desktop layouts.
- Bangla and English-ready text resources.
- Clear error messages and form validation.
- Do not rely on color alone to communicate booking state.

## 22. Suggested Backend Modules

Build these as modules inside one Spring Boot modular monolith.

### 22.1 MVP modules

1. Identity and Access.
2. User Profiles.
3. Provider Profiles, Skills, and Gigs.
4. Job Posts and Applications.
5. Presence and Availability.
6. Geospatial Search.
7. Matching and Dispatch.
8. Booking and Scheduling.
9. Payments and Refunds.
10. Notifications.
11. Ratings and Reliability.
12. Complaints and Admin Audit.

### 22.2 Later-phase modules

- Machinery Listings and Rental (built, Section 16).
- Machinery Deposits and Inspections.
- Advanced Home-Service Scheduling.
- Group Conversation and Chat enhancements.
- Advanced Verification.
- Analytics.
- AI Assistance.

Do not build every module at once. Implement the MVP modules first and keep later modules isolated behind clear boundaries.

## 23. Core Data Entities

The detailed ERD will be produced after the MVP requirements are approved.

### 23.1 MVP entities

- User
- UserCapability
- ProviderProfile
- ProviderSkill
- ServiceCategory
- Gig
- JobPost
- JobRequirement
- JobApplication
- PriceOffer
- ProviderAvailability
- Booking
- BookingProvider, if one booking groups multiple provider records
- BookingStatusHistory
- AvailabilityReservation
- MatchingRequest
- MatchingAttempt
- Payment
- Refund
- Notification
- Conversation, if chat is included
- ConversationMember, if chat is included
- Message, if chat is included
- Review
- ReliabilityEvent
- Complaint
- NoShowReport
- AdminAuditLog
- PolicySetting

### 23.2 Later-phase entities

- Machine, MachinePhoto (built)
- MachineRental, MachineRentalHistory (built)
- MachineRentalPhoto, MachineRentalReview (built)
- MachineDamageClaim, OwnerAppeal, MachineDeposit (built)
- RecurringSchedule
- Verification
- DemandInsight

Use PostGIS geography/geometry fields and spatial indexes for location-based search. Use appropriate foreign keys, unique constraints, indexes, and transaction boundaries.

The exact relationship between Booking and BookingProvider must be finalized in the ERD. Each provider allocation must be individually trackable.

## 24. Important Business Rules

1. An account is either Customer or Worker. Both can rent out machines, but only customers can rent one. A customer cannot work as a worker.
2. Worker and home-service provider are the same account type.
3. Logging in does not automatically mean online.
4. Online does not automatically mean available for every date/time.
5. Static gigs and dynamic discovery are supported.
6. A job application or price offer alone does not reserve availability.
7. Provider acceptance for a booking must create an atomic temporary slot hold.
8. An active hold blocks conflicting booking attempts until confirmation or expiry.
9. Real-time booking requires customer confirmation after provider acceptance; no advance payment is required in the initial flow.
10. Advance booking requires BDT 500 after provider acceptance and temporary hold; verified payment confirms the booking.
11. If confirmation/payment does not complete before hold expiry, release the slot.
12. Late payment callbacks must be reconciled safely and must not create double bookings.
13. Booking acceptance and reservation must be protected against concurrent requests.
14. Group jobs must track each provider allocation separately.
15. Group booking payment calculation is OPEN; do not assume per-group or per-worker charging.
16. Provider payout and platform commission are OPEN business decisions.
17. Provider cancellation of a confirmed advance booking returns the full booking payment. Only real-time bookings start a replacement search.
18. Customer cancellation of a confirmed advance booking follows the split in Section 13.2.
19. A provider who has not pressed "Start work" in time can be marked as a no-show by the customer (Section 13.4), and a side of a machine rental that did not come by the other side (Section 16.4). Other no-show allegations must be reviewed and must not automatically penalize a user.
20. Payment callbacks must be verified and idempotent.
21. The owner of a machine must accept every rental request. Confirmed rentals of one machine can never overlap.
22. The machinery deposit is BDT 500, is paid before handover, and counts towards the rent when there is no damage.
23. Only an admin decides about reported machinery damage, from the handover and return photos.
24. AI cannot bypass core backend business rules or make final dispute/payment decisions.

## 25. Implementation Roadmap

### Phase 1: Foundation

- Repository and development setup.
- Next.js application setup.
- Spring Boot modular monolith setup.
- PostgreSQL/PostGIS connection.
- Initial database schema and migrations.
- Authentication, authorization, and account capabilities.
- Basic CI checks and backend test setup.

### Phase 2: Profiles and Labor Marketplace

- Provider profiles and skills.
- Provider gigs.
- Customer job posts.
- Job applications and price offers.
- Category management.
- Basic marketplace search and filters.

### Phase 3: Location and Availability

- Location capture and map display.
- PostGIS nearby search.
- Go Online/Go Offline.
- Provider availability.
- Schedule conflict checks.
- Configurable search radius and matching settings.

### Phase 4: Booking, Matching, Payment, and Notifications

- Rule-based matching and batched dispatch.
- Real-time booking and customer confirmation.
- Advance booking and BDT 500 booking payment.
- Temporary slot holds and automatic expiry.
- Atomic reservation and concurrency tests.
- SSLCommerz sandbox integration.
- Backend payment callback verification.
- Basic refund handling.
- Persistent in-app notifications and real-time booking updates.
- Cancellation and replacement flow.
- End-to-end tests for critical booking/payment scenarios.

### Phase 5: Completion, Trust, and MVP Release

- Task start/completion workflow.
- Customer/provider reviews.
- Basic reliability events.
- No-show reporting and admin review.
- Basic complaints and admin panel.
- Basic communication/contact workflow.
- Security checks, deployment, monitoring, and documentation.

### Phase 6: Group Booking Enhancements

- Multi-provider job workflow enhancements.
- Per-worker progress and replacement.
- Group communication, if approved.
- Group payment policy, only after the business decision is finalized.

### Phase 7: Machinery and Advanced Home Services

- Machinery listings, availability, offers, and rental booking (built).
- Chat, handover, return, and ratings of rentals (built).
- Machinery deposit, late fine, damage claims, and appeals of blocked owners (built).
- Recurring home-service schedules and capacity rules.

### Phase 8: Advanced Features

- SMS fallback and external push notifications.
- Advanced verification.
- Demand insights and analytics.
- Gemini-assisted search and job-description support.

Do not start a later phase until the previous phase's acceptance criteria pass.

## 26. Acceptance Criteria

### 26.1 MVP acceptance tests

1. A customer can register, log in, and verify their email.
2. A provider can create a profile, publish a gig, and set online/offline status.
3. A customer can find eligible nearby providers.
4. Matching dispatches requests in ranked batches.
5. A provider can accept or reject a real-time request.
6. Provider acceptance creates a temporary slot hold.
7. A real-time booking is confirmed only after customer confirmation.
8. An unconfirmed real-time hold expires and releases the slot.
9. An advance booking requires the configured booking payment after provider acceptance.
10. A verified successful BDT 500 payment converts the advance booking into a confirmed booking.
11. A failed or abandoned payment does not confirm the booking.
12. A payment callback cannot create duplicate payments or confirmations.
13. Two simultaneous conflicting booking attempts cannot both reserve the same provider.
14. A future booking blocks only the relevant dates and times.
15. Cancellation releases the correct reservation.
16. Provider cancellation of a real-time booking starts the replacement workflow.
17. Customer and provider receive the required in-app booking/payment notifications.
18. A job post can receive applications and the customer can review them.
19. A customer can mark a provider who did not start in time as a no-show, gets the full advance back, and the provider ranks lower.
20. A valid completed booking enables mutual reviews.
21. Admin actions and important booking/payment changes are auditable.

### 26.2 Later-phase acceptance tests

Machinery and advanced home-service acceptance tests must be added before those modules are implemented. At minimum, machinery tests must verify that the BDT 500 deposit is verified before handover, handover/return photos are recorded, reported damage is decided by an admin, and confirmed rentals never overlap.

## 27. Open Business and Policy Decisions

Do not invent answers to these items. Keep relevant implementation configurable and block production behavior where a decision is essential.

| Decision | Status / required decision |
|---|---|
| Provider payout | **OPEN:** Who receives platform-collected funds, by what method, and on what schedule? |
| Platform commission | **OPEN:** Whether commission exists, rate/type, and who pays it |
| Group booking amount | **OPEN:** BDT 500 once per group/job or once per worker booking? |
| Several days of one provider | Decided: BDT 500 once, taken off the last day. See Sections 10.2 and 13.2 |
| Partial group cancellation/refund | **OPEN:** Refund and replacement treatment when only some workers cancel |
| Customer advance-booking cancellation | Decided: 200 customer, 200 provider, 100 KormoBazar. See Section 13.2 |
| BDT 500 amount | Initial proposed amount; admin-configurable and subject to approval |
| Real-time response window | Initial development default: 60 seconds; tune after testing |
| Temporary slot hold | Initial development default: 5 minutes; tune after testing |
| Search radius | Initial default 5 km, expand by 5 km up to 20 km; tune by category/area |
| Matching weights | Configurable; finalize after realistic testing |
| SMS provider and cost | **OPEN:** Select provider and decide which events require SMS |
| No-show grace/response window | Provider and machine rentals: decided with an appeal, Section 13.4. Customer of work: **OPEN:** Define evidence, grace period, response window, and penalties |
| Task completion dispute window | The other party has 12 hours to answer, then the booking is completed. Escalation: decided, Section 19.8 |
| Provider payout and refund reconciliation | **OPEN:** Define production settlement and failure handling |
| Machinery owner application | Decided: no approval, customers and workers can rent out. See Section 16.1 |
| Operator account policy | Decided: arranged by the owner, no operator account. See Section 16.2 |
| Machinery deposit | Decided: BDT 500 within 20 minutes after the owner accepts. See Section 16.5 |
| Machinery inspection period | Decided: a return without an answer is completed after 12 hours. See Section 16.6 |
| Machinery cancellation | Decided, also when one side does not come. See Section 16.4 |
| Machinery late fine | Decided: BDT 100 once per rental, for KormoBazar, kept from the deposit. See Section 16.7 |
| NID verification | **OPEN:** Which categories require it and how it is reviewed |
| Long-term service capacity | Later phase; define provider schedule/capacity rules |

## 28. Instructions for AI Coding Agents

Treat this SRS as the product requirements baseline.

1. Read the complete SRS before implementing a feature.
2. Implement the MVP scope before later-phase modules.
3. Do not implement optional tools or deferred features early.
4. Do not invent business rules where this document marks a decision as OPEN.
5. Ask for clarification when an open decision blocks implementation.
6. Implement one roadmap phase at a time.
7. Before coding, provide a short implementation plan and identify affected modules.
8. Keep frontend, backend, and database responsibilities separate.
9. Enforce important business rules on the backend.
10. Use database transactions, constraints, and locking for booking and payment safety.
11. Write tests for normal cases, edge cases, failures, timeouts, and concurrent requests.
12. Do not use mock data as if it were real production data.
13. Do not silently remove or weaken requirements.
14. Update API and project documentation when behavior changes.
15. Keep secrets and credentials out of source control.
16. After each phase, report files changed, tests run, results, and known limitations.
17. Do not begin the next phase until the current phase passes its acceptance criteria.

---

**Document note:** SRS v0.15 replaces the visual theme of the landing, account and customer screens in Section 21.5. SRS v0.7 adds chat, handover, return, late return, and ratings of machinery rental. SRS v0.6 replaces the draft of machinery rental with the decisions of the product owner. SRS v0.5 replaces phone OTP with email verification, sets the customer offer amount for real-time requests, and adds the rules for going online. SRS v0.4 sets email and password signup, separate Customer and Worker account types, the machinery owner upgrade, and the visual theme. SRS v0.3 revises the initial v0.2 baseline by clarifying booking confirmation, temporary slot holds, payment timing, roadmap order, notifications, and MVP scope. Business decisions explicitly marked **OPEN** require approval before the related production workflow is finalized.
