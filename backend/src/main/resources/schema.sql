-- KormoBazar PostgreSQL + PostGIS Schema (3NF)
-- Run inside the `kormobazar` database

CREATE EXTENSION IF NOT EXISTS postgis;

-- 1. Users & Verification
CREATE TABLE IF NOT EXISTS users (
    id BIGSERIAL PRIMARY KEY,
    full_name VARCHAR(120) NOT NULL,
    username VARCHAR(50) NOT NULL UNIQUE,
    phone VARCHAR(20) UNIQUE,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(30) NOT NULL CHECK (role IN ('CUSTOMER', 'WORKER', 'MACHINE_OWNER', 'SERVICE_PROVIDER', 'ADMIN')),
    address TEXT,
    profile_image_url TEXT,
    location GEOGRAPHY(Point, 4326),
    is_otp_verified BOOLEAN NOT NULL DEFAULT FALSE,
    is_email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    is_address_verified BOOLEAN NOT NULL DEFAULT FALSE,
    is_nid_verified BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS otp_verifications (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT REFERENCES users(id) ON DELETE CASCADE,
    phone VARCHAR(20) NOT NULL,
    otp_code VARCHAR(10) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    is_used BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS email_verification_tokens (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token VARCHAR(128) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS refresh_tokens (
    token_hash VARCHAR(64) PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS nid_verifications (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    nid_number VARCHAR(30) NOT NULL UNIQUE,
    document_front_url TEXT NOT NULL,
    document_back_url TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'APPROVED', 'REJECTED')),
    reviewed_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Categories & Profiles
CREATE TABLE IF NOT EXISTS categories (
    id BIGSERIAL PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    domain VARCHAR(20) NOT NULL CHECK (domain IN ('LABOR', 'MACHINERY', 'SERVICE')),
    description TEXT,
    icon_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (name, domain)
);

CREATE TABLE IF NOT EXISTS worker_profiles (
    user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    bio TEXT,
    expected_daily_wage NUMERIC(10, 2) NOT NULL CHECK (expected_daily_wage >= 0),
    experience_years SMALLINT NOT NULL DEFAULT 0 CHECK (experience_years >= 0),
    service_radius_km NUMERIC(5, 2) NOT NULL DEFAULT 10.00 CHECK (service_radius_km > 0),
    availability_status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE' CHECK (availability_status IN ('AVAILABLE', 'BOOKED', 'UNAVAILABLE')),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS worker_skills (
    worker_id BIGINT NOT NULL REFERENCES worker_profiles(user_id) ON DELETE CASCADE,
    category_id BIGINT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    PRIMARY KEY (worker_id, category_id)
);

CREATE TABLE IF NOT EXISTS service_offerings (
    id BIGSERIAL PRIMARY KEY,
    provider_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id BIGINT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    base_price NUMERIC(10, 2) NOT NULL CHECK (base_price >= 0),
    price_unit VARCHAR(20) NOT NULL DEFAULT 'FIXED' CHECK (price_unit IN ('HOURLY', 'DAILY', 'FIXED')),
    availability_status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE' CHECK (availability_status IN ('AVAILABLE', 'BOOKED', 'UNAVAILABLE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Machinery
CREATE TABLE IF NOT EXISTS machines (
    id BIGSERIAL PRIMARY KEY,
    owner_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    category_id BIGINT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    name VARCHAR(150) NOT NULL,
    description TEXT,
    hourly_rate NUMERIC(10, 2) CHECK (hourly_rate >= 0),
    daily_rate NUMERIC(10, 2) CHECK (daily_rate >= 0),
    weekly_rate NUMERIC(10, 2) CHECK (weekly_rate >= 0),
    operator_included BOOLEAN NOT NULL DEFAULT FALSE,
    delivery_available BOOLEAN NOT NULL DEFAULT FALSE,
    location GEOGRAPHY(Point, 4326),
    status VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE' CHECK (status IN ('AVAILABLE', 'BOOKED', 'MAINTENANCE', 'INACTIVE')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Bookings & Negotiations
CREATE TABLE IF NOT EXISTS bookings (
    id BIGSERIAL PRIMARY KEY,
    customer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    booking_type VARCHAR(20) NOT NULL CHECK (booking_type IN ('LABOR', 'MACHINERY', 'SERVICE')),
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    job_location GEOGRAPHY(Point, 4326),
    job_address TEXT NOT NULL,
    notes TEXT,
    total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0 CHECK (total_amount >= 0),
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (end_at >= start_at)
);

CREATE TABLE IF NOT EXISTS booking_items (
    id BIGSERIAL PRIMARY KEY,
    booking_id BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    worker_id BIGINT REFERENCES worker_profiles(user_id) ON DELETE RESTRICT,
    machine_id BIGINT REFERENCES machines(id) ON DELETE RESTRICT,
    service_id BIGINT REFERENCES service_offerings(id) ON DELETE RESTRICT,
    agreed_rate NUMERIC(10, 2) NOT NULL CHECK (agreed_rate >= 0),
    rate_unit VARCHAR(20) NOT NULL CHECK (rate_unit IN ('HOURLY', 'DAILY', 'WEEKLY', 'FIXED')),
    quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0),
    CHECK (
        (CASE WHEN worker_id IS NOT NULL THEN 1 ELSE 0 END) +
        (CASE WHEN machine_id IS NOT NULL THEN 1 ELSE 0 END) +
        (CASE WHEN service_id IS NOT NULL THEN 1 ELSE 0 END) = 1
    )
);

CREATE TABLE IF NOT EXISTS machine_availability (
    id BIGSERIAL PRIMARY KEY,
    machine_id BIGINT NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
    available_date DATE NOT NULL,
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    booking_id BIGINT REFERENCES bookings(id) ON DELETE SET NULL,
    UNIQUE (machine_id, available_date)
);

CREATE TABLE IF NOT EXISTS negotiations (
    id BIGSERIAL PRIMARY KEY,
    booking_id BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    sender_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    proposed_amount NUMERIC(12, 2) NOT NULL CHECK (proposed_amount >= 0),
    message TEXT,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Payments, Reviews & Notifications
CREATE TABLE IF NOT EXISTS payments (
    id BIGSERIAL PRIMARY KEY,
    booking_id BIGINT NOT NULL REFERENCES bookings(id) ON DELETE RESTRICT,
    payer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    tran_id VARCHAR(100) NOT NULL UNIQUE,
    val_id VARCHAR(100),
    amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
    payment_method VARCHAR(30) CHECK (payment_method IN ('BKASH', 'NAGAD', 'ROCKET', 'CARD', 'OTHER')),
    payment_status VARCHAR(20) NOT NULL DEFAULT 'INITIATED' CHECK (payment_status IN ('INITIATED', 'VALIDATED', 'FAILED', 'CANCELLED')),
    escrow_status VARCHAR(20) NOT NULL DEFAULT 'HELD' CHECK (escrow_status IN ('HELD', 'RELEASED', 'REFUNDED')),
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews (
    id BIGSERIAL PRIMARY KEY,
    booking_id BIGINT NOT NULL REFERENCES bookings(id) ON DELETE CASCADE,
    reviewer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reviewee_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
    comment TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (booking_id, reviewer_id, reviewee_id),
    CHECK (reviewer_id <> reviewee_id)
);

CREATE TABLE IF NOT EXISTS notifications (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title VARCHAR(150) NOT NULL,
    body TEXT NOT NULL,
    type VARCHAR(30) NOT NULL DEFAULT 'GENERAL',
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Spatial & Lookup Indexes
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user_id ON refresh_tokens (user_id);
CREATE INDEX IF NOT EXISTS idx_users_location ON users USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_machines_location ON machines USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_bookings_job_location ON bookings USING GIST (job_location);
CREATE INDEX IF NOT EXISTS idx_bookings_customer_status ON bookings (customer_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications (user_id, is_read);

-- 6. Worker presence, live work requests, job posts (same as migrations/007_worker_live_work.sql)
CREATE EXTENSION IF NOT EXISTS btree_gist SCHEMA public;

ALTER TABLE categories ADD COLUMN IF NOT EXISTS name_bn VARCHAR(100);

-- Only while there are none, so that a category which an admin has renamed does not come back.
INSERT INTO categories (name, name_bn, domain)
SELECT * FROM (VALUES
    ('Day labourer', 'দিনমজুর', 'LABOR'),
    ('Mason', 'রাজমিস্ত্রি', 'LABOR'),
    ('Mason helper', 'জোগালি', 'LABOR'),
    ('Electrician', 'ইলেকট্রিশিয়ান', 'LABOR'),
    ('Plumber', 'প্লাম্বার', 'LABOR'),
    ('Painter', 'রংমিস্ত্রি', 'LABOR'),
    ('Carpenter', 'কাঠমিস্ত্রি', 'LABOR'),
    ('Farm worker', 'কৃষিশ্রমিক', 'LABOR')
) seed (name, name_bn, domain)
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE domain = 'LABOR' AND name_bn IS NOT NULL)
ON CONFLICT (name, domain) DO UPDATE SET name_bn = COALESCE(categories.name_bn, EXCLUDED.name_bn);

-- last_seen_at tells whether the app is open. live_location is where the worker went online, not the home address.
ALTER TABLE worker_profiles ADD COLUMN IF NOT EXISTS is_online BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE worker_profiles ADD COLUMN IF NOT EXISTS last_seen_at TIMESTAMPTZ;
ALTER TABLE worker_profiles ADD COLUMN IF NOT EXISTS live_location GEOGRAPHY(Point, 4326);
CREATE INDEX IF NOT EXISTS idx_worker_profiles_live_location ON worker_profiles USING GIST (live_location) WHERE is_online;

CREATE TABLE IF NOT EXISTS work_requests (
    id BIGSERIAL PRIMARY KEY,
    customer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    category_id BIGINT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    note VARCHAR(500),
    offer_amount NUMERIC(10, 2) NOT NULL CHECK (offer_amount > 0),
    job_area VARCHAR(120) NOT NULL,
    job_address TEXT NOT NULL,
    job_location GEOGRAPHY(Point, 4326) NOT NULL,
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'HELD', 'CONFIRMED', 'CANCELLED', 'EXPIRED')),
    assigned_worker_id BIGINT REFERENCES worker_profiles(user_id) ON DELETE RESTRICT,
    search_expires_at TIMESTAMPTZ NOT NULL,
    hold_expires_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (end_at > start_at)
);
CREATE INDEX IF NOT EXISTS idx_work_requests_active ON work_requests (status) WHERE status IN ('OPEN', 'HELD');
CREATE INDEX IF NOT EXISTS idx_work_requests_worker ON work_requests (assigned_worker_id, start_at);

CREATE TABLE IF NOT EXISTS work_request_history (
    id BIGSERIAL PRIMARY KEY,
    request_id BIGINT NOT NULL REFERENCES work_requests(id) ON DELETE CASCADE,
    from_status VARCHAR(20) NOT NULL,
    to_status VARCHAR(20) NOT NULL,
    actor_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS work_request_dispatches (
    id BIGSERIAL PRIMARY KEY,
    request_id BIGINT NOT NULL REFERENCES work_requests(id) ON DELETE CASCADE,
    worker_id BIGINT NOT NULL REFERENCES worker_profiles(user_id) ON DELETE CASCADE,
    distance_m NUMERIC(10, 1) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'DECLINED', 'EXPIRED', 'CLOSED')),
    sent_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMPTZ NOT NULL,
    responded_at TIMESTAMPTZ,
    UNIQUE (request_id, worker_id)
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_dispatch_one_pending ON work_request_dispatches (worker_id) WHERE status = 'PENDING';

-- The exclusion constraint is what makes double booking impossible.
CREATE TABLE IF NOT EXISTS worker_reservations (
    id BIGSERIAL PRIMARY KEY,
    worker_id BIGINT NOT NULL REFERENCES worker_profiles(user_id) ON DELETE CASCADE,
    request_id BIGINT NOT NULL REFERENCES work_requests(id) ON DELETE CASCADE,
    during TSTZRANGE NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'HOLD' CHECK (status IN ('HOLD', 'CONFIRMED', 'RELEASED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT no_overlapping_reservations EXCLUDE USING gist (worker_id WITH =, during WITH &&) WHERE (status <> 'RELEASED')
);
CREATE INDEX IF NOT EXISTS idx_worker_reservations_request ON worker_reservations (request_id);

CREATE TABLE IF NOT EXISTS job_posts (
    id BIGSERIAL PRIMARY KEY,
    customer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    category_id BIGINT NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    workers_needed SMALLINT NOT NULL DEFAULT 1 CHECK (workers_needed > 0),
    wage NUMERIC(10, 2) NOT NULL CHECK (wage > 0),
    job_area VARCHAR(120) NOT NULL,
    job_location GEOGRAPHY(Point, 4326) NOT NULL,
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'PARTIALLY_FILLED', 'FILLED', 'CANCELLED', 'EXPIRED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (end_at > start_at)
);
CREATE INDEX IF NOT EXISTS idx_job_posts_location ON job_posts USING GIST (job_location);
CREATE INDEX IF NOT EXISTS idx_job_posts_open ON job_posts (start_at) WHERE status IN ('OPEN', 'PARTIALLY_FILLED');

CREATE TABLE IF NOT EXISTS job_applications (
    id BIGSERIAL PRIMARY KEY,
    job_post_id BIGINT NOT NULL REFERENCES job_posts(id) ON DELETE CASCADE,
    worker_id BIGINT NOT NULL REFERENCES worker_profiles(user_id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'ACCEPTED', 'REJECTED')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (job_post_id, worker_id)
);
CREATE INDEX IF NOT EXISTS idx_job_applications_worker ON job_applications (worker_id, created_at DESC);

-- 7. Chat (same as migrations/009_chat_messages.sql)
CREATE TABLE IF NOT EXISTS chat_messages (
    id BIGSERIAL PRIMARY KEY,
    request_id BIGINT NOT NULL REFERENCES work_requests(id) ON DELETE CASCADE,
    sender_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    body VARCHAR(1000) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    read_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_chat_messages_request ON chat_messages (request_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_chat_messages_sender ON chat_messages (sender_id, created_at);
CREATE INDEX IF NOT EXISTS idx_work_requests_customer ON work_requests (customer_id);

-- 8. Bookings, job posts and notifications (same as migrations/010_bookings_jobs_notifications.sql)
-- kind LIVE rings nearby workers, DIRECT asks one chosen worker, JOB comes from an accepted application.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS kind VARCHAR(10) NOT NULL DEFAULT 'LIVE';
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS job_post_id BIGINT REFERENCES job_posts(id) ON DELETE RESTRICT;
ALTER TABLE work_requests DROP CONSTRAINT IF EXISTS work_requests_kind_check;
ALTER TABLE work_requests ADD CONSTRAINT work_requests_kind_check CHECK (kind IN ('LIVE', 'DIRECT', 'JOB'));
ALTER TABLE work_requests DROP CONSTRAINT IF EXISTS work_requests_status_check;
ALTER TABLE work_requests ADD CONSTRAINT work_requests_status_check CHECK (status IN
    ('OPEN', 'REQUESTED', 'HELD', 'AWAITING_PAYMENT', 'CONFIRMED', 'COMPLETED', 'DECLINED', 'CANCELLED', 'EXPIRED'));

-- One live search per customer, and one unanswered booking per customer and worker.
DROP INDEX IF EXISTS uq_work_requests_one_active;
CREATE UNIQUE INDEX IF NOT EXISTS uq_work_requests_one_live ON work_requests (customer_id)
    WHERE kind = 'LIVE' AND status IN ('OPEN', 'HELD');
CREATE UNIQUE INDEX IF NOT EXISTS uq_work_requests_one_asked ON work_requests (customer_id, assigned_worker_id)
    WHERE kind = 'DIRECT' AND status = 'REQUESTED';
CREATE INDEX IF NOT EXISTS idx_work_requests_waiting ON work_requests (status) WHERE status IN ('REQUESTED', 'AWAITING_PAYMENT');
CREATE INDEX IF NOT EXISTS idx_work_requests_job ON work_requests (job_post_id) WHERE job_post_id IS NOT NULL;

ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS job_address TEXT;
CREATE INDEX IF NOT EXISTS idx_job_posts_customer ON job_posts (customer_id, id DESC);

-- The app writes the text in the user's language from type and title. link_id is a booking or a job post.
ALTER TABLE notifications ALTER COLUMN body DROP NOT NULL;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS link_id BIGINT;
CREATE INDEX IF NOT EXISTS idx_notifications_user_latest ON notifications (user_id, id DESC);

-- Bookings at the worker's own price, and SSLCommerz payments for advance bookings.
-- Runs on every start, so each statement must be safe to repeat.

-- True when the customer took the listed price, so the worker was never asked.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS auto_accepted BOOLEAN NOT NULL DEFAULT FALSE;

-- NEEDS_REVIEW: the money arrived, but it could not confirm the booking. Someone has to refund or rebook.
CREATE TABLE IF NOT EXISTS advance_payments (
    id BIGSERIAL PRIMARY KEY,
    request_id BIGINT NOT NULL REFERENCES work_requests(id) ON DELETE RESTRICT,
    payer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    tran_id VARCHAR(30) NOT NULL UNIQUE,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
    currency CHAR(3) NOT NULL DEFAULT 'BDT',
    status VARCHAR(20) NOT NULL DEFAULT 'INITIATED' CHECK (status IN ('INITIATED', 'PAID', 'NEEDS_REVIEW', 'FAILED')),
    val_id VARCHAR(100) UNIQUE,
    bank_tran_id VARCHAR(100),
    method VARCHAR(100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    paid_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_advance_payments_request ON advance_payments (request_id);
CREATE UNIQUE INDEX IF NOT EXISTS uq_advance_payments_one_paid ON advance_payments (request_id) WHERE status = 'PAID';

-- 9. Completed work and reviews (same as migrations/012_completion_reviews.sql)
-- Set when the worker says the work is done. The booking stays CONFIRMED until the customer agrees.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS completion_submitted_at TIMESTAMPTZ;
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS completed_at TIMESTAMPTZ;

-- A review belongs to a booking of the old tables or to a work request, and each side reviews once.
ALTER TABLE reviews ALTER COLUMN booking_id DROP NOT NULL;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS request_id BIGINT REFERENCES work_requests(id) ON DELETE CASCADE;
ALTER TABLE reviews DROP CONSTRAINT IF EXISTS reviews_one_source;
ALTER TABLE reviews ADD CONSTRAINT reviews_one_source CHECK (num_nonnulls(booking_id, request_id) = 1);
CREATE UNIQUE INDEX IF NOT EXISTS uq_reviews_request_reviewer ON reviews (request_id, reviewer_id);
CREATE INDEX IF NOT EXISTS idx_reviews_reviewee ON reviews (reviewee_id);

-- 10. Web push (same as migrations/013_push_subscriptions.sql)
CREATE TABLE IF NOT EXISTS push_subscriptions (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh VARCHAR(100) NOT NULL,
    auth VARCHAR(30) NOT NULL,
    lang VARCHAR(2) NOT NULL CHECK (lang IN ('bn', 'en')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_push_subscriptions_user ON push_subscriptions (user_id);

-- 11. Completion from both sides (same as migrations/014_mutual_completion.sql)
-- Either side can say that the work is done. The other side then has to agree.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS completion_submitted_by BIGINT REFERENCES users(id);
-- Until now only the worker could say it.
UPDATE work_requests SET completion_submitted_by = assigned_worker_id
WHERE completion_submitted_at IS NOT NULL AND completion_submitted_by IS NULL;

-- 12. Password reset (same as migrations/015_password_reset.sql)
-- One open link per user. Only the hash is stored, so a leaked database opens no account.
CREATE TABLE IF NOT EXISTS password_reset_tokens (
    user_id BIGINT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(64) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ NOT NULL
);

-- 13. Cancelled work, replacement search and payouts (same as migrations/016_cancel_replace_payout.sql)
-- Set when the worker of a live request cancelled and the search started again. Each request is replaced once.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS replaces_id BIGINT REFERENCES work_requests(id) ON DELETE SET NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_work_requests_replaces ON work_requests (replaces_id) WHERE replaces_id IS NOT NULL;

ALTER TABLE users ADD COLUMN IF NOT EXISTS bkash_number VARCHAR(11);

-- REFUNDED: a correct payment that came too late or twice, so all of it goes back.
-- CLOSED: an admin found that a payment in review was not valid.
ALTER TABLE advance_payments DROP CONSTRAINT IF EXISTS advance_payments_status_check;
ALTER TABLE advance_payments ADD CONSTRAINT advance_payments_status_check
    CHECK (status IN ('INITIATED', 'PAID', 'NEEDS_REVIEW', 'FAILED', 'REFUNDED', 'CLOSED'));

-- Who gets how much of an advance. What is left of the payment stays with KormoBazar.
-- sent_at stays null until the user has saved a bKash number.
CREATE TABLE IF NOT EXISTS payouts (
    id BIGSERIAL PRIMARY KEY,
    payment_id BIGINT NOT NULL REFERENCES advance_payments(id) ON DELETE RESTRICT,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
    bkash_number VARCHAR(11),
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (payment_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_payouts_waiting ON payouts (user_id) WHERE sent_at IS NULL;

-- 14. Work time and final bill (same as migrations/017_work_time_and_bill.sql)
-- When the worker started at the place of work. Null when nobody pressed the button, then there is no extra time.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS work_started_at TIMESTAMPTZ;
-- Worked out when one side says that the work is done, and removed again when the other side disagrees.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS extra_minutes INTEGER;
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS extra_amount NUMERIC(14, 2);

-- 15. Reason of a cancellation (same as migrations/018_cancel_reason.sql)
-- Why a request was cancelled. The note is only filled for the reason OTHER.
ALTER TABLE work_request_history ADD COLUMN IF NOT EXISTS cancel_reason VARCHAR(30);
ALTER TABLE work_request_history ADD COLUMN IF NOT EXISTS cancel_note VARCHAR(300);
-- Matching counts the cancellations of every worker nearby.
CREATE INDEX IF NOT EXISTS idx_work_request_history_request ON work_request_history (request_id);

-- 16. Machine rental (same as migrations/019_machine_rental.sql)
-- The name of a machine is free text now, so the old categories of single machines are no longer offered.
-- Only before the new ones are added, since an admin can switch them on again.
UPDATE categories SET is_active = FALSE
WHERE domain = 'MACHINERY' AND is_active AND name IN ('Tractor', 'Crane', 'Water Pump')
  AND NOT EXISTS (SELECT 1 FROM categories n WHERE n.domain = 'MACHINERY' AND n.name_bn IS NOT NULL);
-- Only while there are none, so that a category which an admin has renamed does not come back.
INSERT INTO categories (name, name_bn, domain)
SELECT * FROM (VALUES
    ('Vehicles and heavy machines', 'গাড়ি ও ভারী যন্ত্র', 'MACHINERY'),
    ('Farming', 'কৃষি যন্ত্র', 'MACHINERY'),
    ('Construction', 'নির্মাণ যন্ত্র', 'MACHINERY'),
    ('Tools', 'হাতিয়ার ও টুলস', 'MACHINERY'),
    ('Power and others', 'বিদ্যুৎ ও অন্যান্য', 'MACHINERY')
) seed (name, name_bn, domain)
WHERE NOT EXISTS (SELECT 1 FROM categories WHERE domain = 'MACHINERY' AND name_bn IS NOT NULL)
ON CONFLICT (name, domain) DO UPDATE SET name_bn = COALESCE(categories.name_bn, EXCLUDED.name_bn);

-- A machine is rented by the day (daily_rate) or by the hour (hourly_rate), the other one is null.
-- operator_fee is per day or hour as well, null means that no operator comes with the machine.
ALTER TABLE machines ADD COLUMN IF NOT EXISTS operator_fee NUMERIC(10, 2) CHECK (operator_fee >= 0);
ALTER TABLE machines ADD COLUMN IF NOT EXISTS condition VARCHAR(10) CHECK (condition IN ('NEW', 'GOOD', 'USED'));
ALTER TABLE machines ADD COLUMN IF NOT EXISTS address TEXT;
CREATE INDEX IF NOT EXISTS idx_machines_owner ON machines (owner_id);

-- Listing photos, always JPEG. The random id is the public address of the photo.
CREATE TABLE IF NOT EXISTS machine_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    machine_id BIGINT NOT NULL REFERENCES machines(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    data BYTEA NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_machine_photos_machine ON machine_photos (machine_id, position);

-- Rates are copied, so a later change of the listing does not change a request.
CREATE TABLE IF NOT EXISTS machine_rentals (
    id BIGSERIAL PRIMARY KEY,
    machine_id BIGINT NOT NULL REFERENCES machines(id) ON DELETE RESTRICT,
    customer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    start_at TIMESTAMPTZ NOT NULL,
    end_at TIMESTAMPTZ NOT NULL,
    rent_unit VARCHAR(10) NOT NULL CHECK (rent_unit IN ('HOURLY', 'DAILY')),
    units INTEGER NOT NULL CHECK (units > 0),
    rate NUMERIC(10, 2) NOT NULL CHECK (rate >= 0),
    operator_fee NUMERIC(10, 2) CHECK (operator_fee >= 0),
    price NUMERIC(12, 2) NOT NULL CHECK (price > 0),
    note VARCHAR(500),
    status VARCHAR(20) NOT NULL DEFAULT 'REQUESTED',
    answer_by TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT machine_rentals_status_check
        CHECK (status IN ('REQUESTED', 'CONFIRMED', 'DECLINED', 'CANCELLED', 'EXPIRED')),
    CHECK (end_at > start_at),
    CONSTRAINT no_overlapping_rentals EXCLUDE USING gist
        (machine_id WITH =, tstzrange(start_at, end_at) WITH &&) WHERE (status = 'CONFIRMED')
);
CREATE INDEX IF NOT EXISTS idx_machine_rentals_customer ON machine_rentals (customer_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_machine_rentals_machine ON machine_rentals (machine_id, id DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_machine_rentals_one_asked ON machine_rentals (machine_id, customer_id)
    WHERE status = 'REQUESTED';

-- Also tells how often an owner cancelled, which makes the search radius of all their machines smaller.
CREATE TABLE IF NOT EXISTS machine_rental_history (
    id BIGSERIAL PRIMARY KEY,
    rental_id BIGINT NOT NULL REFERENCES machine_rentals(id) ON DELETE CASCADE,
    actor_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    from_status VARCHAR(20),
    to_status VARCHAR(20) NOT NULL,
    cancel_reason VARCHAR(30),
    cancel_note VARCHAR(300),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_machine_rental_history_rental ON machine_rental_history (rental_id);

-- 17. Handover, return and chat of machine rentals (same as migrations/020_machine_handover_chat.sql)
-- AWAITING_PAYMENT (owner accepted) -> CONFIRMED (deposit paid) -> HANDOVER_SUBMITTED (owner took photos) -> IN_USE (renter agreed)
-- -> RETURN_SUBMITTED (renter took photos) -> COMPLETED (owner agreed, or no answer).
-- Or RETURN_SUBMITTED -> DISPUTED (owner reported damage) -> COMPLETED (an admin decided), see migration 033.
ALTER TABLE machine_rentals DROP CONSTRAINT IF EXISTS machine_rentals_status_check;
ALTER TABLE machine_rentals ADD CONSTRAINT machine_rentals_status_check CHECK (status IN
    ('REQUESTED', 'AWAITING_PAYMENT', 'CONFIRMED', 'HANDOVER_SUBMITTED', 'IN_USE', 'RETURN_SUBMITTED', 'DISPUTED',
     'COMPLETED', 'DECLINED', 'CANCELLED', 'EXPIRED'));
ALTER TABLE machine_rentals DROP CONSTRAINT IF EXISTS no_overlapping_rentals;
ALTER TABLE machine_rentals ADD CONSTRAINT no_overlapping_rentals EXCLUDE USING gist
    (machine_id WITH =, tstzrange(start_at, end_at) WITH &&)
    WHERE (status IN ('AWAITING_PAYMENT', 'CONFIRMED', 'HANDOVER_SUBMITTED', 'IN_USE', 'RETURN_SUBMITTED', 'DISPUTED'));
-- When the renter gave the machine back. The late fee counts up to here.
ALTER TABLE machine_rentals ADD COLUMN IF NOT EXISTS return_submitted_at TIMESTAMPTZ;
ALTER TABLE machine_rentals ADD COLUMN IF NOT EXISTS overdue_notified BOOLEAN NOT NULL DEFAULT FALSE;

-- Photos from the camera in the app, always JPEG. Only the two sides of the rental can see them.
CREATE TABLE IF NOT EXISTS machine_rental_photos (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rental_id BIGINT NOT NULL REFERENCES machine_rentals(id) ON DELETE CASCADE,
    stage VARCHAR(10) NOT NULL CHECK (stage IN ('HANDOVER', 'RETURN')),
    position INTEGER NOT NULL,
    data BYTEA NOT NULL,
    taken_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (rental_id, stage, position)
);

-- Apart from the reviews of work, so a machine does not change the rating of its owner as a worker.
CREATE TABLE IF NOT EXISTS machine_rental_reviews (
    rental_id BIGINT NOT NULL REFERENCES machine_rentals(id) ON DELETE CASCADE,
    reviewer_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reviewee_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (rental_id, reviewer_id)
);
CREATE INDEX IF NOT EXISTS idx_machine_rental_reviews_reviewee ON machine_rental_reviews (reviewee_id);

-- A message belongs to work or to a rental.
ALTER TABLE chat_messages ALTER COLUMN request_id DROP NOT NULL;
ALTER TABLE chat_messages ADD COLUMN IF NOT EXISTS rental_id BIGINT REFERENCES machine_rentals(id) ON DELETE CASCADE;
ALTER TABLE chat_messages DROP CONSTRAINT IF EXISTS chat_messages_one_source;
ALTER TABLE chat_messages ADD CONSTRAINT chat_messages_one_source CHECK (num_nonnulls(request_id, rental_id) = 1);
CREATE INDEX IF NOT EXISTS idx_chat_messages_rental ON chat_messages (rental_id, id DESC) WHERE rental_id IS NOT NULL;

-- 18. Suspension and audit log (same as migrations/021_admin_audit_suspension.sql)
-- A suspended user can sign in and finish running work. is_active = FALSE means a deleted account instead.
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspended_at TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS suspension_reason VARCHAR(500);

-- A warning carries its reason here.
ALTER TABLE notifications ALTER COLUMN title TYPE VARCHAR(500);

-- What admins did. target_id has no foreign key, so entries outlive a deleted target.
CREATE TABLE IF NOT EXISTS admin_audit_log (
    id BIGSERIAL PRIMARY KEY,
    admin_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    action VARCHAR(30) NOT NULL,
    target_type VARCHAR(30) NOT NULL,
    target_id BIGINT NOT NULL,
    reason VARCHAR(500) NOT NULL,
    old_values JSONB,
    new_values JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_target ON admin_audit_log (target_type, target_id, id DESC);
CREATE INDEX IF NOT EXISTS idx_admin_audit_log_admin ON admin_audit_log (admin_id, id DESC);

-- In quotes and not in dollar signs, because Spring splits this file at every other semicolon.
CREATE OR REPLACE FUNCTION refuse_audit_change() RETURNS TRIGGER LANGUAGE plpgsql AS
    'BEGIN RAISE EXCEPTION ''admin_audit_log cannot be changed''; END';
CREATE OR REPLACE TRIGGER admin_audit_log_no_change BEFORE UPDATE OR DELETE ON admin_audit_log
    FOR EACH ROW EXECUTE FUNCTION refuse_audit_change();
CREATE OR REPLACE TRIGGER admin_audit_log_no_truncate BEFORE TRUNCATE ON admin_audit_log
    FOR EACH STATEMENT EXECUTE FUNCTION refuse_audit_change();

-- 19. Admin sign-in (same as migrations/022_admin_login_codes.sql)
-- Admins sign in with a code from their email. A new code replaces the old one.
CREATE TABLE IF NOT EXISTS admin_login_codes (
    email VARCHAR(150) PRIMARY KEY,
    code_hash VARCHAR(64) NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0
);

-- 20. Payments in review (same as migrations/023_payment_review.sql)
-- What the gateway said about the money that arrived. Null for payments from before, or when nothing arrived.
-- The status CLOSED is in section 13.
ALTER TABLE advance_payments ADD COLUMN IF NOT EXISTS gateway_amount NUMERIC(14, 2);
ALTER TABLE advance_payments ADD COLUMN IF NOT EXISTS gateway_currency VARCHAR(10);
ALTER TABLE advance_payments ADD COLUMN IF NOT EXISTS gateway_risky BOOLEAN;
CREATE INDEX IF NOT EXISTS idx_advance_payments_review ON advance_payments (id) WHERE status = 'NEEDS_REVIEW';
CREATE INDEX IF NOT EXISTS idx_advance_payments_paid_at ON advance_payments (paid_at) WHERE paid_at IS NOT NULL;

-- 21. Reports and hidden content (same as migrations/025_reports_hidden_content.sql)
-- An admin took it off the market. Only the owner still sees it, with the reason.
ALTER TABLE service_offerings ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMPTZ;
ALTER TABLE service_offerings ADD COLUMN IF NOT EXISTS hidden_reason VARCHAR(500);
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMPTZ;
ALTER TABLE job_posts ADD COLUMN IF NOT EXISTS hidden_reason VARCHAR(500);
ALTER TABLE machines ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMPTZ;
ALTER TABLE machines ADD COLUMN IF NOT EXISTS hidden_reason VARCHAR(500);
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS hidden_at TIMESTAMPTZ;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS hidden_reason VARCHAR(500);

-- Complaints of users. target_id has no foreign key, since it points at different tables. The snapshot is the content
-- as it was reported, so changing or deleting it afterwards does not help.
CREATE TABLE IF NOT EXISTS reports (
    id BIGSERIAL PRIMARY KEY,
    reporter_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    reported_id BIGINT REFERENCES users(id) ON DELETE SET NULL,
    target_type VARCHAR(20) NOT NULL CHECK (target_type IN ('USER', 'REVIEW', 'CHAT', 'GIG', 'JOB_POST', 'MACHINE')),
    target_id BIGINT NOT NULL,
    reason VARCHAR(20) NOT NULL,
    note VARCHAR(500),
    snapshot JSONB,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'DISMISSED', 'HIDDEN', 'WARNED', 'SUSPENDED')),
    decision_reason VARCHAR(500),
    decided_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_reports_one_open ON reports (reporter_id, target_type, target_id) WHERE status = 'OPEN';
CREATE INDEX IF NOT EXISTS idx_reports_open ON reports (id) WHERE status = 'OPEN';
CREATE INDEX IF NOT EXISTS idx_reports_target ON reports (target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_reports_reported ON reports (reported_id);

-- 22. Disputes and no-show appeals (same as migrations/026_disputes_appeals.sql)
-- What the other side said no to. An admin needs it to complete the work later, see disputes.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS rejected_submitted_at TIMESTAMPTZ;
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS rejected_submitted_by BIGINT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS rejected_extra_minutes INTEGER;
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS rejected_extra_amount NUMERIC(12, 2);
-- Set while an admin decides. The status stays CONFIRMED, but nobody else can change the work. It is on this row and
-- not only in disputes, so a timer that waits for the row sees it.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS disputed_at TIMESTAMPTZ;

-- The two sides do not agree whether the work is done. Only admins read the statements.
CREATE TABLE IF NOT EXISTS disputes (
    id BIGSERIAL PRIMARY KEY,
    request_id BIGINT NOT NULL UNIQUE REFERENCES work_requests(id) ON DELETE CASCADE,
    opened_by_worker BOOLEAN NOT NULL,
    customer_statement VARCHAR(1000),
    worker_statement VARCHAR(1000),
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN
        ('OPEN', 'COMPLETED', 'COMPLETED_WITH_EXTRA', 'CUSTOMER_FAULT', 'WORKER_FAULT')),
    decision_reason VARCHAR(500),
    decided_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_disputes_open ON disputes (id) WHERE status = 'OPEN';

-- An accepted appeal: the no-show no longer counts for the ranking or the radius of the machines.
ALTER TABLE work_request_history ADD COLUMN IF NOT EXISTS excused BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE machine_rental_history ADD COLUMN IF NOT EXISTS excused BOOLEAN NOT NULL DEFAULT FALSE;

-- Someone who was marked as a no-show disagrees. Once for each case.
CREATE TABLE IF NOT EXISTS no_show_appeals (
    id BIGSERIAL PRIMARY KEY,
    request_id BIGINT UNIQUE REFERENCES work_requests(id) ON DELETE CASCADE,
    rental_id BIGINT UNIQUE REFERENCES machine_rentals(id) ON DELETE CASCADE,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    statement VARCHAR(1000) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'ACCEPTED', 'REJECTED')),
    decision_reason VARCHAR(500),
    decided_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK (num_nonnulls(request_id, rental_id) = 1)
);
CREATE INDEX IF NOT EXISTS idx_no_show_appeals_open ON no_show_appeals (id) WHERE status = 'OPEN';

-- 23. Icons of categories (same as migrations/027_category_icon.sql)
-- The app picks the drawing by this key, so an admin can change the name.
ALTER TABLE categories ADD COLUMN IF NOT EXISTS icon VARCHAR(100);
UPDATE categories SET icon = name WHERE icon IS NULL;

-- 24. Settings and announcements (same as migrations/028_settings_announcements.sql)
-- Values an admin has changed. The others come from application.properties.
CREATE TABLE IF NOT EXISTS app_settings (
    name VARCHAR(50) PRIMARY KEY,
    value INTEGER NOT NULL
);

-- The terms a booking was made with, so a new setting does not change it. The defaults are the only terms there were
-- before settings could be changed, and live work has no advance.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS advance_amount INTEGER NOT NULL DEFAULT 500;
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS advance_customer_share INTEGER NOT NULL DEFAULT 200;
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS advance_worker_share INTEGER NOT NULL DEFAULT 200;

-- Messages to many users. They are sent in batches in the order of the user ids, last_user_id is how far it got.
CREATE TABLE IF NOT EXISTS announcements (
    id BIGSERIAL PRIMARY KEY,
    request_key UUID NOT NULL UNIQUE,
    admin_id BIGINT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    audience VARCHAR(20) NOT NULL CHECK (audience IN ('ALL', 'CUSTOMER', 'WORKER')),
    text_bn VARCHAR(500) NOT NULL,
    text_en VARCHAR(500) NOT NULL,
    push BOOLEAN NOT NULL,
    last_user_id BIGINT NOT NULL DEFAULT 0,
    sent INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    finished_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_announcements_open ON announcements (id) WHERE finished_at IS NULL;

-- Only announcements have a text of their own for each language. title holds the Bangla one.
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS title_en VARCHAR(500);
CREATE UNIQUE INDEX IF NOT EXISTS uq_notifications_announcement ON notifications (user_id, link_id) WHERE type = 'ANNOUNCEMENT';

-- 25. Insights (same as migrations/029_admin_insights.sql)
-- Suspicious activity an admin has looked at. The key names the users and the latest event, so news makes a new hint.
CREATE TABLE IF NOT EXISTS checked_hints (
    hint_key TEXT PRIMARY KEY,
    checked_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- The dashboard counts what happened in a period.
CREATE INDEX IF NOT EXISTS idx_work_requests_created ON work_requests (created_at);
CREATE INDEX IF NOT EXISTS idx_work_requests_completed ON work_requests (completed_at) WHERE completed_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_work_request_history_created ON work_request_history (created_at);
CREATE INDEX IF NOT EXISTS idx_machine_rentals_created ON machine_rentals (created_at);
CREATE INDEX IF NOT EXISTS idx_users_bkash ON users (bkash_number) WHERE bkash_number IS NOT NULL;

-- 26. Deposit of machine rentals (same as migrations/031_rental_deposit.sql)
-- An accepted rental is AWAITING_PAYMENT until the deposit is paid, see migration 020 for the status itself.
-- pay_by stays afterwards, so an EXPIRED rental shows whether the answer or the payment was missing.
ALTER TABLE machine_rentals ADD COLUMN IF NOT EXISTS pay_by TIMESTAMPTZ;

-- A payment is the advance of work or the deposit of a rental.
ALTER TABLE advance_payments ALTER COLUMN request_id DROP NOT NULL;
ALTER TABLE advance_payments ADD COLUMN IF NOT EXISTS rental_id BIGINT REFERENCES machine_rentals(id) ON DELETE RESTRICT;
ALTER TABLE advance_payments DROP CONSTRAINT IF EXISTS advance_payments_one_source;
ALTER TABLE advance_payments ADD CONSTRAINT advance_payments_one_source CHECK (num_nonnulls(request_id, rental_id) = 1);
CREATE INDEX IF NOT EXISTS idx_advance_payments_rental ON advance_payments (rental_id) WHERE rental_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS uq_advance_payments_one_deposit ON advance_payments (rental_id) WHERE status = 'PAID';

-- 27. Damage claims and appeals of blocked owners (same as migrations/033_damage_claims_owner_appeals.sql)
-- The owner says that the machine came back damaged. The rental is DISPUTED until an admin decides, see migration 020
-- for the status itself. What is approved is added to the rent.
CREATE TABLE IF NOT EXISTS rental_damage_claims (
    id BIGSERIAL PRIMARY KEY,
    rental_id BIGINT NOT NULL UNIQUE REFERENCES machine_rentals(id) ON DELETE CASCADE,
    owner_statement VARCHAR(1000),
    renter_statement VARCHAR(1000),
    claimed_amount NUMERIC(12, 2) NOT NULL CHECK (claimed_amount > 0),
    approved_amount NUMERIC(12, 2) CHECK (approved_amount > 0 AND approved_amount <= claimed_amount),
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'APPROVED', 'REJECTED')),
    decision_reason VARCHAR(500),
    decided_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CHECK ((status = 'APPROVED') = (approved_amount IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS idx_rental_damage_claims_open ON rental_damage_claims (id) WHERE status = 'OPEN';

-- An owner who may no longer rent out disagrees, once for each block. block_history_id is the cancellation in
-- machine_rental_history that was one too many. After an accepted appeal only later cancellations count.
CREATE TABLE IF NOT EXISTS owner_appeals (
    id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    block_history_id BIGINT NOT NULL,
    statement VARCHAR(1000) NOT NULL,
    status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'ACCEPTED', 'REJECTED')),
    decision_reason VARCHAR(500),
    decided_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    decided_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, block_history_id)
);
CREATE INDEX IF NOT EXISTS idx_owner_appeals_open ON owner_appeals (id) WHERE status = 'OPEN';

-- 28. Machines that did not come back (same as migrations/034_machine_not_back.sql)
-- The owner says that the machine is overdue and not back. Admins then remind the renter.
ALTER TABLE machine_rentals ADD COLUMN IF NOT EXISTS not_back_reported_at TIMESTAMPTZ;
CREATE INDEX IF NOT EXISTS idx_machine_rentals_not_back ON machine_rentals (id) WHERE not_back_reported_at IS NOT NULL;

-- 29. Several days with one advance (same as migrations/035_booking_days.sql)
-- Days of one worker that were booked together and share one advance. It is the id of the first of them, and null for a single day.
ALTER TABLE work_requests ADD COLUMN IF NOT EXISTS group_id BIGINT;
CREATE INDEX IF NOT EXISTS idx_work_requests_group ON work_requests (group_id) WHERE group_id IS NOT NULL;

-- 30. Visitors who want a call (same as migrations/036_contact_requests.sql)
-- Visitors of the landing page who want a call. An admin calls them and writes down what came out of it.
CREATE TABLE IF NOT EXISTS contact_requests (
    id BIGSERIAL PRIMARY KEY,
    phone VARCHAR(20) NOT NULL,
    question VARCHAR(500),
    called_by BIGINT REFERENCES users(id) ON DELETE SET NULL,
    called_at TIMESTAMPTZ,
    note VARCHAR(500),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_contact_requests_open ON contact_requests (id) WHERE called_at IS NULL;
CREATE INDEX IF NOT EXISTS idx_contact_requests_created ON contact_requests (created_at);

-- 31. Chats a user deleted (same as migrations/037_chat_deletions.sql)
-- A user removed a chat from their own side, up to this message. The other side and the admins keep it.
-- chat_id is a work request, or a rental with a minus, so it has no foreign key.
CREATE TABLE IF NOT EXISTS chat_deletions (
    user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    chat_id BIGINT NOT NULL,
    up_to_message_id BIGINT NOT NULL,
    PRIMARY KEY (user_id, chat_id)
);
