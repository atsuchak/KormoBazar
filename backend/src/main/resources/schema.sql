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
CREATE INDEX IF NOT EXISTS idx_users_location ON users USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_machines_location ON machines USING GIST (location);
CREATE INDEX IF NOT EXISTS idx_bookings_job_location ON bookings USING GIST (job_location);
CREATE INDEX IF NOT EXISTS idx_bookings_customer_status ON bookings (customer_id, status);
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON notifications (user_id, is_read);
