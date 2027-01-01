-- Somente em banco vazio descartável via psql -v ON_ERROR_STOP=1 -f tests/services.sql
CREATE ROLE agenda_app;
CREATE TABLE accounts(id uuid PRIMARY KEY);
CREATE TABLE users(account_id uuid,id uuid,active boolean,PRIMARY KEY(account_id,id));
CREATE TABLE employees(account_id uuid,id uuid,user_id uuid,PRIMARY KEY(account_id,id));
\ir ../db/004-services.sql
DO $$
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); e uuid:=gen_random_uuid(); s uuid:=gen_random_uuid();
BEGIN
 INSERT INTO accounts VALUES(a),(b);
 INSERT INTO users VALUES(a,e,true);
 INSERT INTO employees VALUES(a,e,e);
 INSERT INTO services(account_id,id,description,duration_min,billing,assignment)
 VALUES(a,s,'Corte',90,'open','specific'),(b,s,'Corte',90,'open','any');
 INSERT INTO service_employees VALUES(a,s,e);
 SET CONSTRAINTS ALL IMMEDIATE;
 BEGIN
  INSERT INTO service_employees VALUES(b,s,e);
  RAISE EXCEPTION 'cross-account';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 BEGIN
  UPDATE users SET active=false;
  RAISE EXCEPTION 'last active employee';
 EXCEPTION WHEN check_violation THEN NULL; END;
 BEGIN
  DELETE FROM service_employees;
  RAISE EXCEPTION 'last link';
 EXCEPTION WHEN check_violation THEN NULL; END;
 UPDATE services SET assignment='any',version=version+1 WHERE account_id=a AND id=s AND version=1;
 UPDATE services SET duration_min=1 WHERE account_id=a AND id=s AND version=1;
 IF FOUND THEN RAISE EXCEPTION 'stale write'; END IF;
 DELETE FROM service_employees;
END $$;
SET ROLE agenda_app;
DO $$
BEGIN
 IF EXISTS(SELECT FROM services) THEN RAISE EXCEPTION 'access without tenant'; END IF;
 PERFORM set_config('app.account_id',gen_random_uuid()::text,true);
 IF EXISTS(SELECT FROM services) THEN RAISE EXCEPTION 'tenant leak'; END IF;
END $$;
RESET ROLE;
