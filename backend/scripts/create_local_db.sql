-- Creates the local databases without Docker, matching docker-compose.yml and .env.example.
-- Run once as the PostgreSQL superuser:
--   psql -U postgres -h localhost -f scripts/create_local_db.sql
CREATE ROLE receipts LOGIN PASSWORD 'receipts';
CREATE DATABASE receipts OWNER receipts;
-- The tests rebuild this one on every run.
CREATE DATABASE receipts_test OWNER receipts;
