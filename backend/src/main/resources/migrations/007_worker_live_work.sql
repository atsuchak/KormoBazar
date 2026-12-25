-- Worker presence, live work requests, slot reservations, job posts and applications.
-- Runs on every start, so each statement must be safe to repeat.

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
