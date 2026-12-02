# ADR 0001: Adoption of PostgreSQL and Prisma ORM for Enterprise Persistence

## Context
The FHA Project Delivery & Executive Monitoring Platform previously maintained all critical state (contractors, housing estates, projects, multi-tier valuation workflows, scorecards, risk alerts) in volatile in-memory arrays and client-side \localStorage\. This presented critical vulnerabilities:
1. Complete data loss across server restarts.
2. Lack of ACID transactions across the 6-stage valuation approval chain (RE ➔ PM ➔ QS ➔ FD ➔ MD ➔ CT).
3. Inability to enforce relational integrity, unique constraints, and foreign key cascades.
4. Absence of an immutable, verifiable audit trail.

## Decision
We adopt **PostgreSQL** as the persistent relational database and **Prisma ORM** as the database layer and migration manager.

### Key Drivers:
- **Type-Safe Schema & Migrations**: Declarative schema definition in \prisma/schema.prisma\ with automated versioned migrations (\prisma migrate\) eliminating manual schema drift.
- **Atomic Multi-Model Transactions**: Native support for interactive and batch transactions (\prisma.\\), critical for atomic valuation sign-offs and budget ledger deductions.
- **Enterprise Relational Modeling**: Support for UUID keys, relational foreign keys, cascade policies, enums, JSONB fields, and indexing.
- **Connection Security**: Built-in support for SSL connection pooling and environment-isolated \DATABASE_URL\.

## Status
Accepted.

## Consequences
- Requires PostgreSQL connection string via \DATABASE_URL\.
- All mutation endpoints will validate incoming payloads via Zod before hitting Prisma queries.
- Multi-stage approvals will execute within atomic transactions.
