BEGIN;
GRANT INSERT,DELETE ON blocks TO agenda_app;
-- A alteração de fuso e expediente também deve respeitar bloqueios futuros.
CREATE FUNCTION check_block_hours() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE tenant uuid;
BEGIN
 tenant := CASE WHEN TG_OP='DELETE' THEN OLD.account_id ELSE NEW.account_id END;
 IF EXISTS (
 SELECT 1 FROM blocks b JOIN companies c USING(account_id)
 WHERE b.account_id=tenant AND upper(b.period)>now()
 AND NOT EXISTS (
 SELECT FROM opening_hours h WHERE h.account_id=tenant
 AND h.iso_day=extract(isodow FROM lower(b.period) AT TIME ZONE c.timezone)
 AND lower(b.period) AT TIME ZONE c.timezone >= date_trunc('day',lower(b.period) AT TIME ZONE c.timezone)+h.start_min*interval '1 minute'
 AND upper(b.period) AT TIME ZONE c.timezone <= date_trunc('day',lower(b.period) AT TIME ZONE c.timezone)+h.end_min*interval '1 minute'
 )) THEN RAISE EXCEPTION 'block outside company hours' USING ERRCODE='23P01'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER block_hours AFTER DELETE OR UPDATE ON opening_hours
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_block_hours();
CREATE CONSTRAINT TRIGGER block_timezone AFTER UPDATE OF timezone ON companies
 DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_block_hours();
COMMIT;
