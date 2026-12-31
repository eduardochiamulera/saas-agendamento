BEGIN;
CREATE TABLE IF NOT EXISTS clients(
 account_id uuid REFERENCES accounts(id), id uuid DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 160),
 email varchar(254), cpf text CHECK(cpf ~ '^[0-9]{11}$'),
 phone text CHECK(phone ~ '^[+]55[0-9]{10,11}$'), notes varchar(2000),
 version integer NOT NULL DEFAULT 1, PRIMARY KEY(account_id,id)
);
CREATE UNIQUE INDEX IF NOT EXISTS clients_cpf ON clients(account_id,cpf) WHERE cpf IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS clients_phone ON clients(account_id,phone) WHERE phone IS NOT NULL;
CREATE INDEX IF NOT EXISTS clients_name ON clients(account_id,name,id);
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS client_scope ON clients;
CREATE POLICY client_scope ON clients USING(account_id=nullif(current_setting('app.account_id',true),'')::uuid);
GRANT SELECT,INSERT,UPDATE ON clients TO agenda_app;
COMMIT;
