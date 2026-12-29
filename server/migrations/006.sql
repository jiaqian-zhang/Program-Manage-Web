ALTER TABLE people
  ADD COLUMN login text,
  ADD COLUMN password_hash text,
  ADD COLUMN password_updated_at timestamptz,
  ADD COLUMN must_change_password boolean NOT NULL DEFAULT false,
  ADD COLUMN failed_logins integer NOT NULL DEFAULT 0,
  ADD COLUMN locked_until timestamptz;
CREATE UNIQUE INDEX people_login ON people(lower(login)) WHERE login IS NOT NULL;
