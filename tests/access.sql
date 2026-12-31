BEGIN;
SELECT * FROM bootstrap_account('alpha','adm@example.org','fixture');
SELECT * FROM bootstrap_account('bravo','adm@example.org','fixture');
SELECT set_config('app.account_id',(SELECT id::text FROM accounts WHERE slug='alpha'),true);
SELECT set_config('test.other',(SELECT id::text FROM groups WHERE account_id=(SELECT id FROM accounts WHERE slug='bravo')),true);
SET LOCAL ROLE agenda_app;
DO $$
BEGIN
 IF (SELECT count(*) FROM users)<>1 THEN RAISE EXCEPTION 'RLS failed'; END IF;
 BEGIN
 INSERT INTO user_groups SELECT account_id,id,current_setting('test.other')::uuid FROM users;
 RAISE EXCEPTION 'cross account membership';
 EXCEPTION WHEN foreign_key_violation THEN NULL; END;
 BEGIN
 DELETE FROM user_groups;
 SET CONSTRAINTS ALL IMMEDIATE;
 RAISE EXCEPTION 'lost last admin';
 EXCEPTION WHEN check_violation THEN NULL; END;
END $$;
ROLLBACK;
