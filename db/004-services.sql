BEGIN;
CREATE TABLE IF NOT EXISTS services(
 account_id uuid REFERENCES accounts(id), id uuid DEFAULT gen_random_uuid(),
 description text NOT NULL CHECK(length(trim(description)) BETWEEN 1 AND 240),
 duration_min integer NOT NULL CHECK(duration_min>0),
 billing text NOT NULL, price_cents integer,
 CHECK((billing='open' AND price_cents IS NULL) OR
 (billing='fixed' AND price_cents IS NOT NULL AND price_cents>=0)),
 assignment text NOT NULL CHECK(assignment IN ('any','specific')),
 active boolean NOT NULL DEFAULT true, version integer NOT NULL DEFAULT 1,
 PRIMARY KEY(account_id,id)
);
CREATE TABLE IF NOT EXISTS service_employees(
 account_id uuid, service_id uuid, employee_id uuid,
 PRIMARY KEY(account_id,service_id,employee_id),
 FOREIGN KEY(account_id,service_id) REFERENCES services(account_id,id),
 FOREIGN KEY(account_id,employee_id) REFERENCES employees(account_id,id)
);
ALTER TABLE services ENABLE ROW LEVEL SECURITY;
ALTER TABLE service_employees ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS service_scope ON services;
CREATE POLICY service_scope ON services USING(account_id=nullif(current_setting('app.account_id',true),'')::uuid);
DROP POLICY IF EXISTS assignment_scope ON service_employees;
CREATE POLICY assignment_scope ON service_employees USING(account_id=nullif(current_setting('app.account_id',true),'')::uuid);
CREATE OR REPLACE FUNCTION ensure_eligible() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE tenant uuid;
BEGIN
 tenant:=CASE WHEN TG_OP='DELETE' THEN OLD.account_id ELSE NEW.account_id END;
 PERFORM id FROM accounts WHERE id=tenant FOR UPDATE;
 IF EXISTS (SELECT FROM services s WHERE s.account_id=tenant AND s.active AND s.assignment='specific'
 AND NOT EXISTS(SELECT FROM service_employees se JOIN employees e ON e.id=se.employee_id AND e.account_id=se.account_id
 JOIN users u ON u.id=e.user_id AND u.account_id=e.account_id
 WHERE se.account_id=tenant AND se.service_id=s.id AND u.active)) THEN
 RAISE EXCEPTION 'last_eligible_employee' USING ERRCODE='23514';
 END IF;
 RETURN NULL;
END $$;
DROP TRIGGER IF EXISTS service_team ON services;
CREATE CONSTRAINT TRIGGER service_team AFTER INSERT OR UPDATE ON services DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION ensure_eligible();
DROP TRIGGER IF EXISTS service_link ON service_employees;
CREATE CONSTRAINT TRIGGER service_link AFTER DELETE OR UPDATE ON service_employees DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION ensure_eligible();
DROP TRIGGER IF EXISTS service_active ON users;
CREATE CONSTRAINT TRIGGER service_active AFTER UPDATE OF active ON users DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION ensure_eligible();
GRANT SELECT,INSERT,UPDATE ON services TO agenda_app;
GRANT SELECT,INSERT,DELETE ON service_employees TO agenda_app;
COMMIT;
