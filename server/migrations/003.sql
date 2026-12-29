-- Global lists sort by id; the project-scoped index cannot satisfy this order.
CREATE INDEX records_kind_id ON records(kind,id) WHERE deleted_at IS NULL;
