CREATE TABLE people (
 id text PRIMARY KEY, tenant_key text NOT NULL, app_id text NOT NULL, open_id text NOT NULL,
 name text NOT NULL, approval_status text NOT NULL DEFAULT 'pending' CHECK(approval_status IN ('pending','approved')),
 local_disabled boolean NOT NULL DEFAULT false, provider_status text NOT NULL DEFAULT 'active' CHECK(provider_status IN ('active','frozen','deleted','unknown')),
 role text NOT NULL DEFAULT 'readonly', grants text[] NOT NULL DEFAULT '{}', revokes text[] NOT NULL DEFAULT '{}',
 provider_event_at bigint NOT NULL DEFAULT 0, provider_checked_at timestamptz, provider_error text,
 version integer NOT NULL DEFAULT 1, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(tenant_key,app_id,open_id)
);
CREATE TABLE roles(key text PRIMARY KEY,name text NOT NULL,permissions text[] NOT NULL,version integer NOT NULL DEFAULT 1);
INSERT INTO roles VALUES
 ('super_admin','系统管理员',ARRAY['view_all_projects','create_project','edit_project','assign_members','view_resources','manage_automation','view_project_finance','manage_receivable_plan','record_payment','reverse_payment','view_project_config','manage_project_config','manage_accounts'],1),
 ('pmo','PMO',ARRAY['view_all_projects','create_project','edit_project','assign_members','view_resources','view_project_config'],1),
 ('project_owner','项目负责人',ARRAY['create_project','edit_project','assign_members','view_project_config'],1),
 ('executor','执行人',ARRAY[]::text[],1),('readonly','只读成员',ARRAY[]::text[],1);
CREATE TABLE sessions(token_hash text PRIMARY KEY,person_id text NOT NULL REFERENCES people(id),csrf text NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),last_seen timestamptz NOT NULL DEFAULT now());
CREATE INDEX sessions_person ON sessions(person_id);
CREATE TABLE oauth_states(hash text PRIMARY KEY,verifier text NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE records(id text PRIMARY KEY,kind text NOT NULL,project_id text REFERENCES records(id),data jsonb NOT NULL,version integer NOT NULL DEFAULT 1,deleted_at timestamptz,created_at timestamptz NOT NULL DEFAULT now(),updated_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX records_scope ON records(kind,project_id,id) WHERE deleted_at IS NULL;
CREATE INDEX records_status ON records(kind,(data->>'status')) WHERE deleted_at IS NULL;
CREATE TABLE memberships(project_id text NOT NULL REFERENCES records(id),person_id text NOT NULL REFERENCES people(id),role text NOT NULL CHECK(role IN ('项目负责人','执行人','只读成员')),PRIMARY KEY(project_id,person_id));
CREATE TABLE audits(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,actor_id text REFERENCES people(id),action text NOT NULL,object_id text NOT NULL,project_id text, before_data jsonb,after_data jsonb,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX audits_scope ON audits(project_id,id);
CREATE TABLE payments(id text PRIMARY KEY,project_id text NOT NULL REFERENCES records(id),receivable_id text NOT NULL REFERENCES records(id),amount numeric(18,2) NOT NULL CHECK(amount>0),currency text NOT NULL CHECK(currency IN ('CNY','USD')),received_at date NOT NULL,reference_no text NOT NULL,actor_id text NOT NULL REFERENCES people(id),reversed_at timestamptz,reverse_reason text,version integer NOT NULL DEFAULT 1,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX payments_scope ON payments(project_id,receivable_id);
CREATE TABLE idempotency(actor_id text NOT NULL REFERENCES people(id),key text NOT NULL,fingerprint text NOT NULL,response jsonb NOT NULL,PRIMARY KEY(actor_id,key));
CREATE TABLE files(id text PRIMARY KEY,project_id text NOT NULL REFERENCES records(id),owner_id text NOT NULL REFERENCES people(id),name text NOT NULL,mime text NOT NULL,size bigint NOT NULL,sha256 text NOT NULL,state text NOT NULL CHECK(state IN ('pending_scan','scanning','available','rejected','scan_failed')),error text,attempts integer NOT NULL DEFAULT 0,lease_until timestamptz,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX files_scan ON files(state,created_at);
CREATE TABLE identity_events(id text PRIMARY KEY,payload jsonb NOT NULL,state text NOT NULL DEFAULT 'pending',attempts integer NOT NULL DEFAULT 0,error text,received_at timestamptz NOT NULL DEFAULT now(),processed_at timestamptz);
CREATE TABLE worker_health(name text PRIMARY KEY,heartbeat timestamptz NOT NULL DEFAULT now(),error text);
CREATE TABLE settings(key text PRIMARY KEY,value jsonb NOT NULL);
