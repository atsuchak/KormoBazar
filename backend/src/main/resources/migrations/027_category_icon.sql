-- Runs on every start, so each statement must be safe to repeat.

-- The app picks the drawing by this key, so an admin can change the name.
ALTER TABLE categories ADD COLUMN IF NOT EXISTS icon VARCHAR(100);
UPDATE categories SET icon = name WHERE icon IS NULL;
