# Admin Panel: Build Prompts

How to use this file:

1. Run one phase per new chat, in order. Paste the start prompt below with the phase number.
2. Test the phase by hand and commit it before you start the next one.
3. Do not run all phases at once. The safe order is 1, 2, 3, 4, 5, 6, 7. With two agents: 1, then 2 and 3, then 4 and 5, then 6, then 7. Merge and test both before the next step.
4. Two agents at once need their own git worktree, branch, database and ports. Fixed migration numbers avoid clashes: Phase 1 uses 021 to 022, Phase 2 uses 023 to 024, Phase 3 uses 025 to 027, Phase 4 uses 028 to 030, Phase 5 uses 031 to 032, Phase 6 uses 033 to 034. Unused numbers stay free.

**Start prompt (paste this):**

```text
Read docs/admin-panel-prompts.md. Follow "Shared rules" and "Approved decisions", then build Phase N only.
First check the code that the phase touches and what earlier phases already built. Then show me a short plan:
the files, the migration, the endpoints, the screens, and your questions. Ask only what neither this file, the
SRS nor the code answers. After my OK, build the whole phase, run the checks and report what you really tested.
```

---

## Shared rules

**Scope**

- Follow `CLAUDE.md`, `.claude/rules/` and `docs/KormoBazar_SRS.md`. "Approved decisions" below are newer than the SRS and win over it.
- Build only the current phase. No new dependency without asking. No git commands that change anything.
- Do not break the customer and worker apps. Their screens stay mobile-first.

**Backend**

- Keep the existing layers: controller, service, repository with `JdbcTemplate`, DTO records, `ApiException`.
- All admin endpoints are under `/api/admin/**`. The backend checks on every request, from the database, that the user is an active `ADMIN`. The access token has no role in it and lives for 15 minutes, so do not trust the token or the frontend for this.
- Every admin action that changes something needs a reason and writes its audit entry in the same transaction. If the audit entry fails, the action fails.
- Reuse the existing services for booking, payment, payout and notification changes. Never write a second version of the money rules.
- Lock the row or use a conditional update, so that two admins or a double click cannot apply a decision twice. The second one gets 409.
- Lists have server-side paging, search, filters and sorting. Allow only a fixed list of sort columns, and use query parameters for all values.
- Never return password hashes, tokens or secrets. Mask bKash numbers in lists. Never log personal data.

**Migrations: known traps**

- New migrations go in `backend/src/main/resources/migrations/` with the numbers reserved for the phase at the top of this file. Add each one to `spring.sql.init.schema-locations` in `application.properties`, and add the same change to `schema.sql`.
- All listed migrations run again on every start, so every statement must be safe to repeat.
- Older migrations drop and add CHECK constraints again, for example the status lists of `work_requests`, `advance_payments` and `machine_rentals`. If you add a new status, the older migration fails on the next start as soon as a row uses it. Search for every place that defines the constraint and fix all of them.
- Older migrations also insert the categories again by English name. A category that an admin changed must not come back or be reset.
- Test this: start the backend twice with rows that use the new values.

**Frontend: desktop first**

- The admin panel is the approved exception to the mobile-first rule. Design for 1280 to 1920 px wide screens with mouse and keyboard. It must still be usable at 1024 px. Do not build mobile layouts, a bottom navigation or an install prompt for it.
- Routes are under `frontend/src/app/admin/`, components under `frontend/src/components/admin/`. Read the guides in `node_modules/next/dist/docs/` first, as `frontend/AGENTS.md` says.
- Layout: fixed sidebar on the left with grouped links and counts of open items, a top bar with the page title and the account menu, and a wide content area.
- Lists are real, dense tables with a sticky header, a filter bar on top, sortable columns and paging. Filters, sorting and page are kept in the URL, so reload, back and shared links work.
- Details open on an own page with an own URL. Use two columns: facts and history on the left, status and actions on the right.
- Use dialogs only to confirm an action. A dialog names the user or booking, says what will happen, and asks for the reason. Destructive actions look different from normal ones.
- Reuse the brand green, the colors of `globals.css` and the existing icons. Keep it calm: white and light grey surfaces, thin borders, small radius. No gradients, glass effects, huge cards, decorative charts or emoji.
- UI text is English only. Content written by users is shown as it is, also in Bangla, and is always rendered as plain text.
- Show amounts as BDT and times in Asia/Dhaka. Status is always text, never color alone.
- Every screen has loading, empty, error and no-permission states. Keyboard use, visible focus and labels must work.
- Notifications that customers and workers get stay in Bangla and English, like the existing types. A new type needs its text in every place that handles types: in the app, push and email.

**Checks at the end of each phase**

- Backend: the full Maven test run. Add tests for access (no token, customer, worker, admin), for the state changes, for the audit entry and for double decisions.
- Frontend: `npm run lint`, `npx tsc --noEmit`, `npm run build`. Look at the new screens in a browser at 1440 px and 1024 px.
- Update the SRS for what was built, and add a section to `summary.md`. Say clearly what was not tested.

---

## Approved decisions

1. **Suspension:** The user can still sign in and finish running work and rentals, including payment, chat, start, completion, handover and return. Everything new is blocked: bookings, live requests, job posts, applications, gigs, machines, rentals, accepting requests and going online. Open job posts and unanswered requests are closed and the other side is notified.
2. **Dispute about work:** The admin can complete the work, cancel it, and confirm or remove the extra time bill. The admin cannot choose a free split of the advance, the existing rules decide it.
3. **Language:** The admin panel is English only.
4. **Extras that are wanted:** demand map, failed searches, suspicious activity, announcements, CSV export, rental deposit, damage claims and appeals.
5. **Damage:** Rent and damage are added up, the deposit counts once towards the total, and the renter pays the rest to the owner in cash. See Phase 6.

**Defaults, not yet confirmed by the product owner.** Name them in your plan, so they can be changed:

- There is one `ADMIN` role. Nobody can sign up as an admin.
- An admin cannot suspend another admin or their own account.
- A suspended user cannot delete the account, since the same email could sign up again.
- Admins read a chat only from a complaint or dispute about it. Every opening is written to the audit log.
- If the admin cancels disputed work, the admin chooses which side caused it, and the existing cancellation rule of that side applies.
- An accepted no-show appeal removes the penalty from the ranking. Money that was already shared out is not moved again.

**Not part of this work:** NID verification, commission, free refund amounts, several admin roles, signing in as another user, and AI decisions.

---

## Phase 1: Access, layout, audit log, users

**Goal:** An admin can sign in, find a user and suspend them, and every action is recorded.

**Admin access**

- Admins use the existing login page and land on `/admin`. Today `UserRole` in `frontend/src/lib/api.ts` has no `ADMIN`, `homePath` sends everyone who is not a worker to `/dashboard`, and the customer area only turns workers away. Fix these places so that each role stays in its own area.
- Check that no customer or worker endpoint wrongly accepts an admin.
- Write a short README section on how to make the first admin: sign up normally, then run one SQL update by hand. No default password, no seeded admin, no public endpoint.

**Layout**

- Build the sidebar, the top bar and the shared table, filter, paging, status and confirm dialog components that later phases reuse. Show only links to pages that exist.
- Until Phase 4, `/admin` leads to the users list.
- Add the desktop exception for `/admin` to `.claude/rules/frontend.md`.

**Audit log**

- Table with admin, action, target type and id, reason, old and new values as JSON, and time. The database itself must refuse UPDATE and DELETE on it. Never store secrets in the values.
- Page with filters for admin, action, target and date. Read only.

**Users**

- List: name, username, email, role, status, rating, joined date. Search by name, username, email and phone. Filter by role and status.
- Details: profile, ratings, completed work, cancellations, no-shows, work, job posts, gigs, machines, rentals, payments, and the audit entries about this user.
- Internal notes that only admins see.
- Actions: warn (the user gets a notification with the reason), suspend, end the suspension.

**Suspension**

- `users.is_active = FALSE` already means a deleted account. Store the suspension separately, so that both can be told apart.
- `is_active` is checked in many services and SQL queries. Go through all of them, and through all actions that create something, and decide for each one: new activity is blocked, running work continues.
- A suspended worker goes offline and is left out of matching, the marketplace, the map and the dashboard. Their gigs and machines are hidden, and so are the job posts of a suspended customer. Ending the suspension makes gigs and machines visible again, but closed posts stay closed.
- The user sees a clear message with the reason in the app, in Bangla and English.

**Done when:** tests show that a suspended customer and worker can finish confirmed work but start nothing new, and that no other role can open an admin endpoint.

---

## Phase 2: Bookings, rentals, payments

**Goal:** An admin can see what happened to any booking and to its money.

**Bookings**

- One area with tabs for work requests, job posts and rentals. Filters for status, kind, category and date. Search by id and by the name of either side.
- Work details: both sides, address, time, price, extra time, the timeline from `work_request_history` with actor and cancel reason, asked workers from `work_request_dispatches`, the replaced request, the payment and the payouts.
- Job post details: applicants and the bookings that came from the post.
- Rental details: timeline, late return, and handover and return photos side by side. Photos stay private and need a protected admin endpoint.
- These pages are read only in this phase.

**Payments**

- Lists for payments and payouts with status, booking, user and date. Show separately: payouts that wait for a bKash number, and payments in `NEEDS_REVIEW`.
- Totals for a chosen period: received, refunded to customers, paid to workers, and kept by KormoBazar. Work them out from `advance_payments` and `payouts` with exact decimals.
- `PayoutService` only records payouts, no real money moves. Show a permanent "Sandbox: payouts are recorded, not sent" notice, and never write that money was transferred.
- `NEEDS_REVIEW`: show what the gateway answered and what is stored. The admin can record a full refund through the existing payout code, or close the case as not a valid payment. It must never confirm the booking. First check whether the amount that really arrived is stored. If it is not, stop and ask me how the refund amount is decided.

**Done when:** tests cover the totals, a second decision on the same payment, and the access to rental photos.

---

## Phase 3: Complaints, disputes, content, categories

**Goal:** Users can ask for help, and an admin can decide.

**Complaints, user side (mobile-first, Bangla and English)**

- Add "Report" to a user profile, review, chat, gig, job post and machine. Choose a prepared reason, with an optional text. "Other" needs a text.
- A user can only report content they are allowed to see, and has one open report per target. Limit how many reports a user can send per day.
- The reporter is told when the case is closed. The reported user never learns who reported.

**Complaints, admin side**

- Queue with open cases first and the oldest on top. Details show the reported content as it was at the time of the report, both users and earlier complaints.
- Actions: dismiss, hide the content, warn, suspend. Reuse the actions of Phase 1.

**Disputes about work**

- After one side said "not finished", both sides get a "Get help from KormoBazar" button with a text field. "Not finished" alone opens no dispute, since the work may just go on.
- While a dispute is open, the work cannot be completed or cancelled by the users or by a timer such as `completeUnanswered`. Check every path that changes the status.
- The admin sees both statements, the timeline, start time, extra time, bill and chat. Decisions: complete with the extra bill, complete without it, or cancel and choose the side that caused it.
- `rejectCompletion` deletes `extra_minutes` and `extra_amount`. Keep the disputed values, so the admin has something to decide about.
- Both sides are notified with the result. The advance is settled by `PayoutService` exactly once.

**No-show appeals**

- A worker who was marked as no-show can appeal once within 7 days (default). The same applies to rentals. The admin accepts or rejects it.
- An accepted appeal no longer counts in the worker ranking, or in the smaller search radius of a machine owner. Find every query that counts these cancellations.

**Content and categories**

- Lists of gigs, job posts, machines and reviews with hide and show again. Hidden content disappears everywhere for other users, the owner sees that it is hidden and why. A hidden review does not count in the rating. Running bookings stay as they are.
- Categories: add one, change the Bangla and English name, switch on and off. No delete. Switching off blocks new use, and running work continues. Check whether the app uses category names as keys, for example in `frontend/src/lib/trades.ts`, and mind the migration trap above.

**Done when:** tests cover each dispute decision with its payout, a timer that runs during an open dispute, appeals, and hidden content in every public list.

---

## Phase 4: Dashboard, insights, settings, announcements, export

**Goal:** The admin sees at once what needs action, and how the marketplace is doing.

**Dashboard at `/admin`**

- First "Needs action": open complaints, disputes, appeals and payments to review. Show the count and the age of the oldest case, each with a link to the filtered list.
- Then numbers for today, 7 or 30 days, compared with the period before: new users, work requests, confirmed, completed, cancelled, rentals, and the money kept by KormoBazar. Also workers who are online now.
- At most two simple charts: requests and completed work per day, and work per category. Use SVG or CSS, no chart library. Every number needs a clear definition and links to its list where one exists.

**Demand and failed searches**

- Map with the existing Leaflet setup: requests per area compared with available workers, with filters for category and period. Group by area with PostGIS. Never show exact home addresses or single customers.
- Table of areas and categories where live requests ended without a worker, with count, share and usual time of day. Tell apart "nobody was nearby", "nobody accepted" and "the customer cancelled", from the dispatch data.

**Suspicious activity**

- List with fixed, explained rules: the same bKash number on several accounts, many cancellations in 30 days, and the same two users giving each other 5 stars again and again. Keep the limits in the configuration.
- These are only hints for an admin. Nothing is punished automatically. An admin can mark a hint as checked.

**Settings**

- The SRS asks for changeable matching, search, response time, hold time and booking payment settings. They are in `MatchingProperties` and `application.properties` now. Store changes in the database, with the properties as defaults, and apply them without a restart.
- Start with: response window, slot hold, search radius (start, step, max), search minutes, and the advance amount with its two cancellation shares. Check ranges, and check that the shares are never more than the advance.
- A change must not affect payments and bookings that already exist. Find texts in the app that have these values written into them, and load the values instead.

**Announcements**

- Send a message in Bangla and English to everybody, all customers or all workers. Show a preview and the number of people before sending. In-app only by default, with push as an option, no email.
- Send in batches outside the request, never twice to the same person. Keep a history. Leave out deleted accounts.

**CSV export**

- For bookings, payments and payouts, with the current filters. Stream the rows. Protect against spreadsheet formulas in user text, and use UTF-8 with BOM so that Excel shows Bangla. Mask bKash numbers and leave out exact addresses. Each export is written to the audit log.

**Done when:** tests cover the dashboard numbers with known data, settings with wrong values, CSV formulas, and an announcement that is sent again after an error.

---

## Phase 5: Rental deposit

**Goal:** A rental is only confirmed after the BDT 500 deposit is paid. SRS 16.4 to 16.7 has all rules and an example.

- Look at the `shortcut:` comment at `MachineService.accept`, at `PaymentService`, and at how advance bookings hold a slot. Reuse them.
- After the owner accepts, the renter has 20 minutes to pay with SSLCommerz. The machine is blocked during this time. Without payment the booking ends and the machine is free again.
- Only a payment that the backend verified with the gateway confirms the rental. A payment that is late or comes twice is refunded in full.
- Settle the deposit exactly once for each case: normal return, late return, rent below BDT 500, renter cancels or does not come, owner cancels or does not come. Use the amounts of the SRS.
- `advance_payments` belongs to work requests today. Choose the smallest safe way to support rentals, and check account deletion, payout notifications and the admin payment pages from Phase 2 as well.
- Show the countdown, the payment and the settlement to both sides in the mobile app. Add the deposit to the rental details and the totals in the admin panel.
- Use the sandbox only. Do not call a production gateway.

**Done when:** tests cover every settlement case including the SRS example (late by 1 day, the owner gets 400 from the deposit and KormoBazar gets 100), an expired payment time, and late and double payments.

---

## Phase 6: Damage claims and owner appeals

**Goal:** An admin decides about damage and blocked owners. Needs Phase 5.

**Money rule (decided):** The renter owes rent + damage. The deposit counts once towards this total, and the renter pays the rest to the owner in cash. The app shows the cash amount, but does not collect it.

- Example: rent BDT 2,000 and damage BDT 800 make BDT 2,800. The owner gets the BDT 500 deposit from the system and BDT 2,300 in cash from the renter.
- The late return rules of SRS 16.7 stay the same: extra rent is added to the total, and KormoBazar keeps the BDT 100 fine from the deposit.

**Ask me before you plan this part:** Who sets the damage amount? Suggestion: the owner enters a claimed amount, and the admin approves it, lowers it or rejects the claim.

**Damage claims**

- The owner can report damage instead of confirming the return, with a text. The deposit stays held, and no timer completes the rental, until an admin has decided.
- The renter can add a statement. The admin sees the handover and return photos in pairs (front, back, side, meter) with their times, large and with zoom, and also both statements and the chat.
- The decision and its reason are recorded, both sides are notified, and the deposit is settled once. AI never decides or suggests a result.

**Appeals of blocked owners**

- An owner whose search radius fell below 10 km can appeal once per block. The admin sees all cancellations and no-shows behind it.
- If the appeal is accepted, the owner starts again with the full radius. The history is kept and not deleted.

**Overdue rentals**

- Admin list of overdue machines with both sides, the time since the end, and the next booking that is affected.

**Done when:** tests cover a claim with each decision, timers during an open claim, the access to photos, and an accepted appeal.

---

## Phase 7: Final review

**Goal:** Find and fix problems. No new features.

- Test every `/api/admin/**` endpoint without a token, as customer, as worker, as suspended user and as admin. List the endpoints and results.
- Check that every changing admin action writes an audit entry, and that the audit log cannot be changed.
- Go through suspension, hidden content, disputes and refunds once more and look for a path that was missed.
- Check large lists with many rows (paging, indexes, no query per row).
- Use a test database to click through the whole panel with one admin, two customers and two workers, at 1440 px and 1024 px. Check that the customer and worker screens still work at 360 px.
- Compare the result with SRS Section 19 and this file. Report what is done, what is missing, and what was not tested. Fix real problems and ask before larger changes.
