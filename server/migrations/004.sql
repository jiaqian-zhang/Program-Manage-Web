ALTER TABLE audits
  ADD COLUMN category text NOT NULL DEFAULT '项目',
  ADD COLUMN actor_role text,
  ADD COLUMN reason text NOT NULL DEFAULT '',
  ADD COLUMN source text NOT NULL DEFAULT '';
UPDATE audits SET category = CASE
  WHEN action LIKE 'payment%' THEN '财务'
  WHEN action LIKE 'file%' THEN '文件'
  WHEN action IN ('account_update','role_update','role_delete','membership_update','membership_remove','bootstrap_admin','provider_status','provider_reconcile','login') THEN '权限'
  WHEN EXISTS (SELECT 1 FROM records r WHERE r.id=audits.object_id AND r.kind='configuration') THEN '配置'
  ELSE '项目' END;
CREATE INDEX audits_category ON audits(category,id);
CREATE INDEX audits_object ON audits(object_id,id);
CREATE INDEX audits_created ON audits(created_at,id);
ALTER TABLE memberships ADD COLUMN version integer NOT NULL DEFAULT 1;
ALTER TABLE payments ADD COLUMN method text NOT NULL DEFAULT '银行转账';
CREATE INDEX records_owner ON records(kind,(data->>'ownerId')) WHERE deleted_at IS NULL;
CREATE INDEX records_association ON records(project_id,(data->>'associationId')) WHERE kind='documents' AND deleted_at IS NULL;
