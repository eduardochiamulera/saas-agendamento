BEGIN;
CREATE ROLE agenda_app NOLOGIN NOBYPASSRLS;
GRANT agenda_app TO CURRENT_USER;
CREATE TABLE accounts(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),slug text NOT NULL UNIQUE CHECK(slug ~ '^[a-z0-9-]{3,64}$'));
CREATE TABLE users(
 account_id uuid NOT NULL REFERENCES accounts(id),id uuid DEFAULT gen_random_uuid(),email text NOT NULL CHECK(email=lower(trim(email)) AND email<>''),
 active boolean NOT NULL DEFAULT false,password_hash text,
 PRIMARY KEY(account_id,id),UNIQUE(account_id,email)
);
CREATE TABLE groups(
 account_id uuid REFERENCES accounts(id),id uuid DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK(name=trim(name) AND length(name) BETWEEN 1 AND 80),
 system_admin boolean NOT NULL DEFAULT false CHECK(system_admin=(upper(name)='ADM')),
 PRIMARY KEY(account_id,id)
);
CREATE UNIQUE INDEX group_names ON groups(account_id,lower(name));
CREATE TABLE group_permissions(
 account_id uuid,group_id uuid,permission text CHECK(permission IN ('clients.read','clients.write','services.read','services.write','agenda.read','agenda.write')),
 PRIMARY KEY(account_id,group_id,permission),FOREIGN KEY(account_id,group_id) REFERENCES groups(account_id,id)
);
CREATE TABLE user_groups(
 account_id uuid,user_id uuid,group_id uuid,
 PRIMARY KEY(account_id,user_id,group_id),
 FOREIGN KEY(account_id,user_id) REFERENCES users(account_id,id),
 FOREIGN KEY(account_id,group_id) REFERENCES groups(account_id,id)
);
CREATE TABLE access_audit(
 account_id uuid NOT NULL,actor uuid NOT NULL,change text NOT NULL,target uuid NOT NULL,created_at timestamptz DEFAULT now(),
 FOREIGN KEY(account_id,actor) REFERENCES users(account_id,id)
);
DO $$
DECLARE t text;
BEGIN
 FOREACH t IN ARRAY ARRAY['accounts','users','groups','group_permissions','user_groups','access_audit'] LOOP
 EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY',t);
 EXECUTE format('CREATE POLICY tenant ON %I USING (%I=nullif(current_setting(''app.account_id'',true),'''')::uuid)',t,CASE WHEN t='accounts' THEN 'id' ELSE 'account_id' END);
 END LOOP;
END $$;
GRANT SELECT ON accounts,users,groups,group_permissions,user_groups TO agenda_app;
GRANT UPDATE(slug) ON accounts TO agenda_app;
GRANT INSERT(account_id,email,active),UPDATE(active) ON users TO agenda_app;
GRANT INSERT(account_id,name) ON groups TO agenda_app;
GRANT INSERT,DELETE ON group_permissions,user_groups TO agenda_app;
GRANT INSERT ON access_audit TO agenda_app;
CREATE FUNCTION bootstrap_account(p_slug text,p_email text,p_hash text) RETURNS TABLE(account_id uuid,user_id uuid)
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,public AS $$
DECLARE a uuid; u uuid; g uuid;
BEGIN
 IF nullif(p_hash,'') IS NULL THEN RAISE EXCEPTION 'missing password'; END IF;
 INSERT INTO public.accounts(slug) VALUES(p_slug) RETURNING id INTO a;
 INSERT INTO public.users(account_id,email,password_hash,active) VALUES(a,lower(trim(p_email)),p_hash,true) RETURNING id INTO u;
 INSERT INTO public.groups(account_id,name,system_admin) VALUES(a,'ADM',true) RETURNING id INTO g;
 INSERT INTO public.user_groups VALUES(a,u,g);
 RETURN QUERY SELECT a,u;
END $$;
REVOKE ALL ON FUNCTION bootstrap_account(text,text,text) FROM PUBLIC;
CREATE FUNCTION protect_last_admin() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 PERFORM id FROM accounts WHERE id=OLD.account_id FOR UPDATE;
 IF NOT EXISTS (SELECT FROM users u JOIN user_groups m ON (m.account_id,m.user_id)=(u.account_id,u.id)
 JOIN groups g ON (g.account_id,g.id)=(m.account_id,m.group_id)
 WHERE u.account_id=OLD.account_id AND u.active AND g.system_admin)
 THEN RAISE EXCEPTION 'last admin' USING ERRCODE='23514'; END IF;
 RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER protect_membership AFTER DELETE OR UPDATE ON user_groups DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION protect_last_admin();
CREATE CONSTRAINT TRIGGER protect_active AFTER UPDATE OR DELETE ON users DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION protect_last_admin();
COMMIT;
