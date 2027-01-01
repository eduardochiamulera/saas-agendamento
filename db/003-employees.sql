BEGIN;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE IF NOT EXISTS employees (
 account_id uuid NOT NULL REFERENCES accounts(id),
 id uuid NOT NULL DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 name text NOT NULL CHECK (length(trim(name)) BETWEEN 1 AND 120),
 color text NOT NULL CHECK (color ~ '^#[a-fA-F0-9]{6}$'),
 version integer NOT NULL DEFAULT 1,
 PRIMARY KEY(account_id,id), UNIQUE(account_id,user_id),
 FOREIGN KEY(account_id,user_id) REFERENCES users(account_id,id)
);
CREATE TABLE IF NOT EXISTS availability (
 account_id uuid NOT NULL, employee_id uuid NOT NULL,
 iso_day smallint NOT NULL CHECK (iso_day BETWEEN 1 AND 7),
 start_min smallint NOT NULL CHECK(start_min >= 0),
 end_min smallint NOT NULL CHECK(end_min <= 1440 AND end_min > start_min),
 FOREIGN KEY(account_id,employee_id) REFERENCES employees(account_id,id),
 EXCLUDE USING gist (account_id WITH =, employee_id WITH =, iso_day WITH =,
 int4range(start_min,end_min,'[)') WITH &&)
);
ALTER TABLE employees ENABLE ROW LEVEL SECURITY;
ALTER TABLE availability ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS employee_account ON employees;
CREATE POLICY employee_account ON employees USING (account_id=nullif(current_setting('app.account_id',true),'')::uuid);
DROP POLICY IF EXISTS availability_account ON availability;
CREATE POLICY availability_account ON availability USING (account_id=nullif(current_setting('app.account_id',true),'')::uuid);

CREATE OR REPLACE FUNCTION check_employee_hours() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE tenant uuid;
BEGIN
 tenant := CASE WHEN TG_OP='DELETE' THEN OLD.account_id ELSE NEW.account_id END;
 IF EXISTS (SELECT 1 FROM availability a WHERE a.account_id=tenant AND NOT EXISTS (
 SELECT 1 FROM opening_hours h WHERE h.account_id=a.account_id AND h.iso_day=a.iso_day
 AND h.start_min<=a.start_min AND h.end_min>=a.end_min)) THEN
 RAISE EXCEPTION 'outside_opening_hours' USING ERRCODE='23514';
 END IF;
 RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS check_new_hours ON availability;
CREATE CONSTRAINT TRIGGER check_new_hours AFTER INSERT OR UPDATE ON availability
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_employee_hours();
DROP TRIGGER IF EXISTS check_changed_hours ON opening_hours;
CREATE CONSTRAINT TRIGGER check_changed_hours AFTER DELETE OR UPDATE ON opening_hours
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_employee_hours();
GRANT SELECT,INSERT,UPDATE ON employees TO agenda_app;
GRANT SELECT,INSERT,DELETE ON availability TO agenda_app;
COMMIT;
