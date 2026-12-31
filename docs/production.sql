CREATE TABLE IF NOT EXISTS qa_environment (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 environment text NOT NULL CHECK(environment IN ('preview','production'))
);
INSERT INTO qa_environment(environment) VALUES ('production') ON CONFLICT DO NOTHING;
SELECT environment FROM qa_environment;
