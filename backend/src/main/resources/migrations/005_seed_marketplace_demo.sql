-- Idempotent demo seed data for KormoBazar Marketplace (Labor + Equipment)

-- 1. Categories
INSERT INTO categories (name, domain, description)
VALUES
    ('Electrician', 'LABOR', 'Wiring, circuit breaker, fan, and electrical repair specialists'),
    ('Plumber', 'LABOR', 'Pipe fitting, water line, tank, and sanitary repair technicians'),
    ('Mason', 'LABOR', 'Brickwork, plastering, concrete, and construction labor'),
    ('Tractor', 'MACHINERY', 'Agricultural tractors for plowing, tilling, and hauling'),
    ('Crane', 'MACHINERY', 'Hydraulic mobile cranes for heavy lifting and construction'),
    ('Water Pump', 'MACHINERY', 'High-capacity water pumps for fishery ponds and irrigation')
ON CONFLICT (name, domain) DO NOTHING;

-- 2. Demo Worker & Equipment Owner Accounts
INSERT INTO users (full_name, username, phone, email, password_hash, role, address, profile_image_url, is_otp_verified, is_email_verified, is_address_verified, is_nid_verified, is_active)
VALUES
    ('Md. Tariqul Islam', 'demo_electrician_tariq', '01711000101', 'tariq.electrician@kormobazar.demo', '$2a$10$demoHashNotForLogin0000000000000000000000000000000001', 'WORKER', 'Mirpur 10, Dhaka', NULL, TRUE, TRUE, TRUE, TRUE, TRUE),
    ('Md. Shafiqul Alam', 'demo_plumber_shafiq', '01711000102', 'shafiq.plumber@kormobazar.demo', '$2a$10$demoHashNotForLogin0000000000000000000000000000000002', 'WORKER', 'Dhanmondi, Dhaka', NULL, TRUE, TRUE, TRUE, TRUE, TRUE),
    ('Md. Karim Mia', 'demo_mason_karim', '01711000103', 'karim.mason@kormobazar.demo', '$2a$10$demoHashNotForLogin0000000000000000000000000000000003', 'WORKER', 'Savar, Dhaka', NULL, TRUE, TRUE, TRUE, TRUE, TRUE),
    ('Rafiq Agro Rentals', 'demo_owner_rafiq', '01711000201', 'rafiq.rentals@kormobazar.demo', '$2a$10$demoHashNotForLogin0000000000000000000000000000000004', 'MACHINE_OWNER', 'Savar, Dhaka', NULL, TRUE, TRUE, TRUE, TRUE, TRUE),
    ('Metro Heavy Lift', 'demo_owner_metro', '01711000202', 'metro.lift@kormobazar.demo', '$2a$10$demoHashNotForLogin0000000000000000000000000000000005', 'MACHINE_OWNER', 'Gazipur Sadar', NULL, TRUE, TRUE, TRUE, TRUE, TRUE),
    ('Padma Fishery Gear', 'demo_owner_padma', '01711000203', 'padma.fishery@kormobazar.demo', '$2a$10$demoHashNotForLogin0000000000000000000000000000000006', 'MACHINE_OWNER', 'Munshiganj Sadar', NULL, TRUE, TRUE, TRUE, TRUE, TRUE)
ON CONFLICT (email) DO NOTHING;

-- 3. Demo Worker Profiles
INSERT INTO worker_profiles (user_id, bio, expected_daily_wage, experience_years, service_radius_km, availability_status)
SELECT id, 'House wiring, IPS/inverter setup, DB board and fault troubleshooting.', 950.00, 5, 12.00, 'AVAILABLE'
FROM users WHERE email = 'tariq.electrician@kormobazar.demo'
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO worker_profiles (user_id, bio, expected_daily_wage, experience_years, service_radius_km, availability_status)
SELECT id, 'Bathroom fittings, motor pipe line, water tank cleaning and leak repair.', 900.00, 7, 10.00, 'AVAILABLE'
FROM users WHERE email = 'shafiq.plumber@kormobazar.demo'
ON CONFLICT (user_id) DO NOTHING;

INSERT INTO worker_profiles (user_id, bio, expected_daily_wage, experience_years, service_radius_km, availability_status)
SELECT id, 'Brickwork, wall plastering, tile base preparation and renovation work.', 850.00, 6, 15.00, 'AVAILABLE'
FROM users WHERE email = 'karim.mason@kormobazar.demo'
ON CONFLICT (user_id) DO NOTHING;

-- 4. Demo Worker Skills
INSERT INTO worker_skills (worker_id, category_id)
SELECT u.id, c.id
FROM users u, categories c
WHERE u.email = 'tariq.electrician@kormobazar.demo' AND c.name = 'Electrician' AND c.domain = 'LABOR'
ON CONFLICT DO NOTHING;

INSERT INTO worker_skills (worker_id, category_id)
SELECT u.id, c.id
FROM users u, categories c
WHERE u.email = 'shafiq.plumber@kormobazar.demo' AND c.name = 'Plumber' AND c.domain = 'LABOR'
ON CONFLICT DO NOTHING;

INSERT INTO worker_skills (worker_id, category_id)
SELECT u.id, c.id
FROM users u, categories c
WHERE u.email = 'karim.mason@kormobazar.demo' AND c.name = 'Mason' AND c.domain = 'LABOR'
ON CONFLICT DO NOTHING;

-- 5. Demo Equipment Listings
INSERT INTO machines (owner_id, category_id, name, description, hourly_rate, daily_rate, weekly_rate, operator_included, delivery_available, status)
SELECT u.id, c.id,
       'Mahindra 575 DI Tractor',
       '45 HP agricultural tractor with rotavator attachment for seasonal plowing and land prep.',
       1200.00, 7500.00, 42000.00, TRUE, TRUE, 'AVAILABLE'
FROM users u, categories c
WHERE u.email = 'rafiq.rentals@kormobazar.demo' AND c.name = 'Tractor' AND c.domain = 'MACHINERY'
  AND NOT EXISTS (SELECT 1 FROM machines m WHERE m.owner_id = u.id AND m.name = 'Mahindra 575 DI Tractor');

INSERT INTO machines (owner_id, category_id, name, description, hourly_rate, daily_rate, weekly_rate, operator_included, delivery_available, status)
SELECT u.id, c.id,
       'Tadano 25-Ton Hydraulic Crane',
       'Mobile crane for steel beam lifting, rooftop machinery placement, and construction sites.',
       3500.00, 22000.00, 125000.00, TRUE, TRUE, 'AVAILABLE'
FROM users u, categories c
WHERE u.email = 'metro.lift@kormobazar.demo' AND c.name = 'Crane' AND c.domain = 'MACHINERY'
  AND NOT EXISTS (SELECT 1 FROM machines m WHERE m.owner_id = u.id AND m.name = 'Tadano 25-Ton Hydraulic Crane');

INSERT INTO machines (owner_id, category_id, name, description, hourly_rate, daily_rate, weekly_rate, operator_included, delivery_available, status)
SELECT u.id, c.id,
       '6-Inch Diesel Fishery Water Pump',
       'High-flow dewatering pump for fish ponds, gher drainage, and seasonal irrigation.',
       450.00, 2800.00, 16000.00, FALSE, TRUE, 'AVAILABLE'
FROM users u, categories c
WHERE u.email = 'padma.fishery@kormobazar.demo' AND c.name = 'Water Pump' AND c.domain = 'MACHINERY'
  AND NOT EXISTS (SELECT 1 FROM machines m WHERE m.owner_id = u.id AND m.name = '6-Inch Diesel Fishery Water Pump');
