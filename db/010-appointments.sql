BEGIN;
ALTER TABLE appointments ADD COLUMN author uuid, ADD COLUMN request_id uuid, ADD COLUMN payload_hash text,
 ADD FOREIGN KEY(account_id,author) REFERENCES users(account_id,id),
 ADD UNIQUE(account_id,author,request_id);
ALTER TABLE appointment_items ADD COLUMN occupied boolean NOT NULL DEFAULT true;
UPDATE appointment_items i SET occupied=false FROM appointments a WHERE (i.account_id,i.appointment_id)=(a.account_id,a.id) AND a.status='cancelled';
ALTER TABLE appointment_items ADD CONSTRAINT single_booking EXCLUDE USING gist(account_id WITH =,employee_id WITH =,period WITH &&) WHERE (occupied);
CREATE TABLE appointment_history (
 account_id uuid NOT NULL, appointment_id uuid NOT NULL,actor uuid NOT NULL,
 version integer NOT NULL, status text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(account_id,appointment_id,version),
 FOREIGN KEY(account_id,appointment_id) REFERENCES appointments(account_id,id),
 FOREIGN KEY(account_id,actor) REFERENCES users(account_id,id)
);
ALTER TABLE appointment_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY tenant ON appointment_history USING(account_id=nullif(current_setting('app.account_id',true),'')::uuid);
GRANT INSERT ON appointment_history,appointments,appointment_items TO agenda_app;
GRANT UPDATE(status,version) ON appointments TO agenda_app;
GRANT UPDATE(occupied) ON appointment_items TO agenda_app;
CREATE FUNCTION protect_future_visits() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF EXISTS (
 SELECT FROM appointment_items i JOIN companies c USING(account_id)
 JOIN appointments p ON (p.account_id,p.id)=(i.account_id,i.appointment_id)
 WHERE i.account_id=OLD.account_id AND upper(i.period)>now() AND p.status IN ('scheduled','confirmed')
 AND NOT EXISTS (
 SELECT FROM availability v WHERE v.account_id=i.account_id AND v.employee_id=i.employee_id
 AND v.iso_day=extract(isodow FROM lower(i.period) AT TIME ZONE c.timezone)
 AND lower(i.period) AT TIME ZONE c.timezone >= date_trunc('day',lower(i.period) AT TIME ZONE c.timezone)+v.start_min*interval '1 minute'
 AND upper(i.period) AT TIME ZONE c.timezone <= date_trunc('day',lower(i.period) AT TIME ZONE c.timezone)+v.end_min*interval '1 minute'
 )) THEN RAISE EXCEPTION 'future appointment' USING ERRCODE='23P01'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER visit_timezone AFTER UPDATE OF timezone ON companies
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION protect_future_visits();
CREATE CONSTRAINT TRIGGER visit_schedule AFTER UPDATE OR DELETE ON availability
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION protect_future_visits();
COMMIT;
