BEGIN;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE companies (
 account_id uuid PRIMARY KEY REFERENCES accounts(id),
 cnpj text NOT NULL, legal_name text NOT NULL, email text NOT NULL,
 phone text NOT NULL, timezone text NOT NULL, version integer NOT NULL CHECK(version>0)
);
CREATE TABLE opening_hours (
 account_id uuid NOT NULL REFERENCES companies(account_id),
 iso_day smallint NOT NULL CHECK(iso_day BETWEEN 1 AND 7),
 start_min smallint NOT NULL, end_min smallint NOT NULL,
 CHECK(0<=start_min AND start_min<end_min AND end_min<=1440),
 EXCLUDE USING gist(account_id WITH =,iso_day WITH =,int4range(start_min,end_min,'[)') WITH &&)
);
ALTER TABLE companies ENABLE ROW LEVEL SECURITY;
ALTER TABLE companies FORCE ROW LEVEL SECURITY;
ALTER TABLE opening_hours ENABLE ROW LEVEL SECURITY;
ALTER TABLE opening_hours FORCE ROW LEVEL SECURITY;
CREATE POLICY company_scope ON companies USING (account_id=nullif(current_setting('app.account_id',true),'')::uuid);
CREATE POLICY hours_scope ON opening_hours USING (account_id=nullif(current_setting('app.account_id',true),'')::uuid);
GRANT SELECT,INSERT,UPDATE ON companies TO agenda_app;
GRANT SELECT,INSERT,DELETE ON opening_hours TO agenda_app;
COMMIT;
