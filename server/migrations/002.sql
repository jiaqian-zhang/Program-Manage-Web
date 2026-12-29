ALTER TABLE people ADD CONSTRAINT people_role_fk FOREIGN KEY(role) REFERENCES roles(key);
ALTER TABLE records ADD COLUMN amount numeric(18,2) GENERATED ALWAYS AS (
 CASE WHEN kind='projects' THEN (data->>'contractAmount')::numeric
      WHEN kind='receivables' THEN (data->>'plannedAmount')::numeric
      ELSE NULL END
) STORED;
ALTER TABLE records ADD CONSTRAINT records_amount_nonnegative CHECK(amount IS NULL OR amount>=0);
CREATE INDEX records_milestone ON records(project_id,(data->>'milestoneId')) WHERE kind='tasks' AND deleted_at IS NULL;
CREATE INDEX records_parent ON records(project_id,(data->>'parentTaskId')) WHERE kind='tasks' AND deleted_at IS NULL;
CREATE INDEX records_files ON records(project_id,(data->>'fileId')) WHERE kind IN('documents','quality') AND deleted_at IS NULL;
