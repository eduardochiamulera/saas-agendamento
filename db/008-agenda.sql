BEGIN;
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE TABLE appointments (
 account_id uuid, id uuid DEFAULT gen_random_uuid(), client_id uuid NOT NULL,
 starts_at timestamptz NOT NULL, version integer NOT NULL DEFAULT 1,
 status text NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled','confirmed','completed','cancelled','no_show')),
 PRIMARY KEY(account_id,id), FOREIGN KEY(account_id,client_id) REFERENCES clients(account_id,id)
);
CREATE INDEX appointments_start ON appointments(account_id,starts_at);
CREATE DOMAIN agenda_period AS tstzrange CHECK (NOT isempty(VALUE) AND isfinite(lower(VALUE)) AND isfinite(upper(VALUE)) AND lower_inc(VALUE) AND NOT upper_inc(VALUE) AND NOT upper_inf(VALUE));
CREATE TABLE appointment_items (
 account_id uuid, id uuid DEFAULT gen_random_uuid(), appointment_id uuid NOT NULL,
 employee_id uuid NOT NULL, service_id uuid NOT NULL,position integer NOT NULL,
 description text NOT NULL,duration_min integer NOT NULL CHECK(duration_min>0),
 price_cents integer CHECK(price_cents>=0),period agenda_period NOT NULL,
 PRIMARY KEY(account_id,id), UNIQUE(account_id,appointment_id,position),
 FOREIGN KEY(account_id,appointment_id) REFERENCES appointments(account_id,id),
 FOREIGN KEY(account_id,employee_id) REFERENCES employees(account_id,id),
 FOREIGN KEY(account_id,service_id) REFERENCES services(account_id,id)
);
CREATE TABLE blocks (
 account_id uuid REFERENCES accounts(id),id uuid DEFAULT gen_random_uuid(),employee_id uuid,
 period agenda_period NOT NULL,reason text,
 PRIMARY KEY(account_id,id),FOREIGN KEY(account_id,employee_id) REFERENCES employees(account_id,id)
);
CREATE INDEX items_period ON appointment_items USING gist(account_id,period);
CREATE INDEX blocks_period ON blocks USING gist(account_id,period);
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['appointments','appointment_items','blocks'] LOOP
 EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY tenant ON %I USING (account_id=nullif(current_setting(''app.account_id'',true),'''')::uuid)',t);
 EXECUTE format('GRANT SELECT ON %I TO agenda_app',t);
 END LOOP;
END $$;
COMMIT;
