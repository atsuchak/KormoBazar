-- Runs on every start, so each statement must be safe to repeat.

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
