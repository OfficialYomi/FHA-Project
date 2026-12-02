ALTER USER postgres WITH PASSWORD 'postgres';
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_database WHERE datname = 'fha_db') THEN
    PERFORM dblink_exec('dbname=' || current_database(), 'CREATE DATABASE fha_db') ;
  END IF;
END
\$\$;

DO \$\$
BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'fha_app_user') THEN
    CREATE USER fha_app_user WITH PASSWORD 'fha_app_password_2026';
  END IF;
END
\$\$;
