-- Aplicar após db/access.sql. Rotinas autenticadoras usam conexão privada do servidor.
BEGIN;
CREATE TABLE auth_sessions (
 digest text PRIMARY KEY, account_id uuid NOT NULL, user_id uuid NOT NULL,
 expires_at timestamptz NOT NULL DEFAULT now()+interval '8 hours',
 FOREIGN KEY(account_id,user_id) REFERENCES users(account_id,id)
);
CREATE INDEX session_owner ON auth_sessions(account_id,user_id);
CREATE TABLE auth_codes (
 digest text PRIMARY KEY, account_id uuid NOT NULL,user_id uuid NOT NULL,
 expires_at timestamptz,
 FOREIGN KEY(account_id,user_id) REFERENCES users(account_id,id)
);
CREATE INDEX code_owner ON auth_codes(account_id,user_id);
CREATE TABLE auth_limits (
 bucket text PRIMARY KEY, attempts integer NOT NULL,expires_at timestamptz NOT NULL
);
CREATE INDEX limits_expiry ON auth_limits(expires_at);
REVOKE ALL ON auth_sessions,auth_codes,auth_limits FROM PUBLIC,agenda_app;
COMMIT;
