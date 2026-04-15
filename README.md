# RedCat Billing Management System

A NestJS-based billing system for managing user balances, transaction history, and event-based webhooks. It provides a secure API for financial operations and role-based access control.

## Tech Stack

- **Framework**: NestJS (v11)
- **Database**: PostgreSQL
- **ORM**: TypeORM
- **Authentication**: JWT with Passport
- **Infrastructure**: Docker & Docker Compose
- **Client**: Axios (for webhooks)

## Local Setup (Docker)

To start the infrastructure and application in a containerized environment:

1. **Configure Environment**:
   ```bash
   cp .env.example .env
   ```
2. **Build and Run**:
   ```bash
   docker-compose up -d --build
   ```
3. **Access Documentation**:
   The Swagger UI is available at `http://localhost:3000/api`.

## Technical Decisions

### Financial Integrity

- **Database Transactions**: Multi-step operations (e.g., transfers) are executed within atomic database transactions to ensure data consistency.
- **Pessimistic Locking**: The system uses `pessimistic_write` locks on user records during balance modifications to prevent race conditions and double-spending in high-concurrency environments.
- **Idempotency Implementation**: The `deposit` and `transfer` endpoints support an optional `x-idempotency-key` header. This mechanism ensures that subsequent retries with the same key return the original cached response instead of re-executing transactions, preventing double-charging during network failures.

### Security

- **JWT in httpOnly Cookies**: Access and refresh tokens are stored in `httpOnly` secure cookies. This mitigation strategy reduces the risk of Cross-Site Scripting (XSS) attacks by preventing client-side scripts from accessing the tokens.
- **Role-Based Access Control (RBAC)**: Specific endpoints are restricted to `Admin` or `Client` roles using custom guards.
