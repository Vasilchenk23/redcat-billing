# RedCat Billing Management System

A scalable, secure, and production-ready user authentication and billing management system built with **NestJS**, **PostgreSQL**, and **TypeORM**.

## 🚀 Quick Start (Docker)

To get the entire system up and running with a single command:

1. **Clone and Setup Env**:
   ```bash
   cp .env.example .env
   ```
2. **Launch with Docker Compose**:
   ```bash
   docker-compose up -d --build
   ```
3. **Access API Documentation**:
   Once the containers are running, navigate to:
   [http://localhost:3000/api](http://localhost:3000/api) (Swagger UI)

## 🏗️ Architecture & Technical Decisions

### 1. Financial Data Integrity

We prioritize data safety above all else. For all balance-modifying operations (Deposit, Transfer, Cancel), we use:

- **Database Transactions**: Atomic operations ensuring that multi-step processes (like a transfer) either succeed completely or fail without partial updates.
- **Pessimistic Locking (`pessimistic_write`)**: We lock the specific user rows in the database during balance updates. This prevents race conditions where concurrent requests could lead to inaccurate balances or double-spending.

### 2. Security & Authentication

- **JWT via Cookies**: Authentication uses JWT access and refresh tokens stored in `httpOnly` secure cookies. This prevents XSS attacks from stealing tokens.
- **RBAC (Role-Based Access Control)**: Implemented via custom Guards and Decorators to separate Admin and Client privileges.
- **Account Stability**: Implemented an `isActive` flag. Deactivated accounts are strictly forbidden from logging in.

### 3. Automated Notifications

- **Webhooks**: After every successful financial event, the system asynchronously notifies an external endpoint via the `HttpModule`, ensuring external systems stay in sync.

## 🛠️ Infrastructure

- **Multi-stage Dockerbuild**: Optimized `Dockerfile` to produce a lean runtime image.
- **TypeORM Synchronization**: Enabled for this assignment to allow rapid iteration and automatic schema generation.

## 🔮 Future Improvements

1. **Mathematical Precision**: Transition from `parseFloat` to `decimal.js` or `big.js` for absolute precision in all financial math to avoid floating-point inaccuracies.
2. **Deadlock Prevention**: Implement strict lock ordering (e.g., sorting user IDs before acquisition) to prevent potential database deadlocks during high-concurrency, bidirectional transfers between the same users.
3. **Audit Logging**: Implement a comprehensive audit log for every administrative action and security event.

---

**Default Admin Credentials**:

- **Email**: `admin@redcat.com`
- **Password**: `admin123`
