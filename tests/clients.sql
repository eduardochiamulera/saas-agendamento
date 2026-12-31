-- Usar banco descartável vazio e psql -v ON_ERROR_STOP=1 -f tests/clients.sql
CREATE ROLE agenda_app;
CREATE TABLE accounts(id uuid PRIMARY KEY);
\ir ../db/005-clients.sql
INSERT INTO accounts VALUES ('00000000-0000-0000-0000-000000000001'),('00000000-0000-0000-0000-000000000002');
SET ROLE agenda_app;
DO $$
DECLARE a uuid:='00000000-0000-0000-0000-000000000001'; b uuid:='00000000-0000-0000-0000-000000000002';
BEGIN
 PERFORM set_config('app.account_id',a::text,true);
 INSERT INTO clients(account_id,name,cpf,phone) VALUES(a,'A','12345678909','+5511900000000');
 BEGIN
  INSERT INTO clients(account_id,name,cpf) VALUES(a,'duplicado','12345678909');
  RAISE EXCEPTION 'cpf';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
  INSERT INTO clients(account_id,name,phone) VALUES(a,'duplicado','+5511900000000');
  RAISE EXCEPTION 'phone';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 UPDATE clients SET version=version+1,phone=phone WHERE version=1;
 UPDATE clients SET version=version+1 WHERE version=1;
 IF FOUND THEN RAISE EXCEPTION 'stale'; END IF;
 PERFORM set_config('app.account_id',b::text,true);
 IF EXISTS(SELECT FROM clients) THEN RAISE EXCEPTION 'cross-tenant'; END IF;
 INSERT INTO clients(account_id,name,cpf,phone) VALUES(b,'B','12345678909','+5511900000000');
 BEGIN
  INSERT INTO clients(account_id,name) VALUES(a,'isolamento');
  RAISE EXCEPTION 'cross-tenant';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
END $$;
RESET ROLE;
