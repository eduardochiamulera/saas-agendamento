-- Executar apenas em banco descartável vazio com psql -v ON_ERROR_STOP=1 -f tests/employees.sql
CREATE ROLE agenda_app;
CREATE TABLE accounts(id uuid PRIMARY KEY);
CREATE TABLE users(account_id uuid,id uuid, PRIMARY KEY(account_id,id));
CREATE TABLE opening_hours(account_id uuid,iso_day smallint,start_min smallint,end_min smallint);
\ir ../db/003-employees.sql
DO $$
DECLARE a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); u uuid:=gen_random_uuid(); e uuid:=gen_random_uuid();
BEGIN
 INSERT INTO accounts VALUES(a),(b);
 INSERT INTO users VALUES(a,u);
 INSERT INTO opening_hours VALUES(a,3,540,720),(a,3,900,1080);
 INSERT INTO employees(account_id,id,user_id,name,color) VALUES(a,e,u,'Teste','#112233');
 BEGIN
  INSERT INTO employees(account_id,user_id,name,color) VALUES(b,u,'Outra','#ffffff');
  RAISE EXCEPTION 'cross-account link';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 BEGIN
  INSERT INTO employees(account_id,user_id,name,color) VALUES(a,u,'Duplicado','#ffffff');
  RAISE EXCEPTION 'duplicate';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 INSERT INTO availability VALUES(a,e,3,540,720);
 BEGIN
  INSERT INTO availability VALUES(a,e,3,600,670);
  RAISE EXCEPTION 'overlap';
 EXCEPTION WHEN exclusion_violation THEN NULL; END;
 UPDATE employees SET version=version+1 WHERE account_id=a AND id=e AND version=1;
 UPDATE employees SET name='stale' WHERE account_id=a AND id=e AND version=1;
 IF FOUND THEN RAISE EXCEPTION 'lost update'; END IF;
 SET CONSTRAINTS ALL IMMEDIATE;
 BEGIN
  DELETE FROM opening_hours WHERE account_id=a;
  RAISE EXCEPTION 'orphan shift';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
SET ROLE agenda_app;
DO $$
BEGIN
 IF EXISTS(SELECT FROM employees) THEN RAISE EXCEPTION 'access without tenant'; END IF;
 PERFORM set_config('app.account_id',gen_random_uuid()::text,true);
 IF EXISTS(SELECT FROM employees) THEN RAISE EXCEPTION 'tenant leak'; END IF;
END $$;
RESET ROLE;
