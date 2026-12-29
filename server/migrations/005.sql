ALTER TABLE people
  ADD COLUMN department text NOT NULL DEFAULT '',
  ADD COLUMN title text NOT NULL DEFAULT '',
  ADD COLUMN email text NOT NULL DEFAULT '',
  ADD COLUMN wecom_id text NOT NULL DEFAULT '';
CREATE INDEX people_department ON people(department);
