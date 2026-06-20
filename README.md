# 🏦 Backend Ledger — Secure Modern Banking & Double-Entry Accounting Portal

Backend Ledger is a professional-grade banking backend and interactive frontend dashboard designed around core reliability patterns. Built with Node.js, Express, MongoDB, and Mongoose, it implements a strict **double-entry bookkeeping architecture** that guarantees ledger immutability, atomic transaction execution, and full idempotency protection against double-charging.

The system features a custom-styled, premium glassmorphic frontend interface allowing users to register, log in, create account nodes in multiple currencies, fund their accounts, and execute real-time, peer-to-peer ledger transfers with instant email notifications.

---

## 🚀 Key Architectural Features

### 1. Double-Entry Ledger Bookkeeping
Unlike standard architectures that store balances directly on an account table, Backend Ledger calculates account balances dynamically by aggregating credit and debit ledger entries. This avoids data drift, race conditions, and synchronization issues.
* **Immutable Ledger Entries:** Ledger records are write-once, read-many. Modifying or deleting ledger entries is blocked at the database driver level.
* **Dynamic Aggregation:** The account balance is derived by subtracting the sum of `DEBIT` entries from the sum of `CREDIT` entries using MongoDB's aggregation pipeline.

### 2. ACID-Compliant Atomic Transfers
Funds transfers are atomic. Using MongoDB sessions and transactions, the backend ensures that if any part of a transfer fails (e.g., if the receiver account does not exist, or if the sender has insufficient funds), the entire operation rolls back.
* **Graceful Fallback:** If running on a standalone local MongoDB instance that does not support replica sets, the system falls back to normal operations while keeping the logic intact.

### 3. Idempotency-Protected Transfers
To prevent duplicate execution (e.g., when a user double-clicks the transfer button or network issues cause request retries), every transaction requires a unique **Idempotency Key**.
* **State Recognition:** Retrying with the same key retrieves the status (`PENDING`, `COMPLETED`, `FAILED`, `REVERSED`) of the existing transaction rather than executing it again.

### 4. Interactive Glassmorphism Dashboard
A premium, dark-mode styling built using custom Vanilla CSS (with Outfit and Plus Jakarta Sans typography) that provides micro-animations, Toast notifications, forms, dynamic account cards, and direct API actions.

---

## 📂 Project Structure

```text
├── .env                       # Environment configuration (secrets & keys)
├── package.json               # Node packages and project scripts
├── server.js                  # App bootstrap, DB connection, and server port listener
├── public/                    # Frontend Static Files
│   ├── index.html             # UI Markup (Dashboard, Auth Cards, Features list)
│   ├── style.css              # Custom styling (Glassmorphism, variables, responsive layout)
│   └── app.js                 # Client-side routing, Auth flow, API integrations, Toast system
└── src/                       # Backend Source Code
    ├── app.js                 # Express application initialization and middleware
    ├── config/
    │   └── db.js              # Mongoose/MongoDB connection handler
    ├── controllers/
    │   ├── auth.controller.js        # Registers users, generates JWTs, sends registration emails
    │   ├── account.controller.js     # Manages account node creation, balance fetching, and deposits
    │   └── transaction.controller.js # Executes the atomic 10-step node-to-node transfer flow
    ├── middleware/
    │   └── auth.middleware.js        # Route guard validating JWT cookies or Auth headers
    ├── models/
    │   ├── user.model.js             # User Schema (Bcrypt password hashing)
    │   ├── account.model.js          # Account Schema (Mongoose balance aggregation method)
    │   ├── ledger.model.js           # Ledger Schema (Strict field immutability and mutation guards)
    │   └── transaction.model.js      # Transaction Schema (Status and idempotency indexes)
    ├── routes/
    │   ├── auth.routes.js            # Authentication routes (/api/auth)
    │   ├── account.routes.js         # Account endpoints (/api/account)
    │   └── transaction.route.js      # Transaction endpoint (/api/transaction)
    └── service/
        └── email.service.js          # Nodemailer OAuth2 service (with mock console logger fallback)
```

---

## 🛠️ Tech Stack & Core Libraries

* **Runtime Environment:** [Node.js](https://nodejs.org/) (v18+)
* **Framework:** [Express.js](https://expressjs.com/) (v5.2.1)
* **Database Driver:** [Mongoose ODM](https://mongoosejs.com/) (v9.6.2) & MongoDB
* **Security:** [jsonwebtoken](https://github.com/auth0/node-jsonwebtoken) (v9.0.3) & [bcryptjs](https://github.com/dcodeIO/bcrypt.js) (v3.0.3)
* **Mail Service:** [Nodemailer](https://nodemailer.com/) (v8.0.7) with Google OAuth2 SMTP
* **Frontend:** HTML5, CSS3 Custom Variables, JavaScript Fetch API

---

## 🛡️ Database Models & Constraints

### 👤 User Model (`src/models/user.model.js`)
Stores authenticated user profiles.
* **Validations:** Unique, lowercase email format validation. Minimum 6-character password constraint.
* **Hooks:** Pre-save middleware automatically hashes passwords with `bcryptjs` (salt factor 10) if modified.
* **Methods:** `comparePassword(password)` verifies logins.

### 💳 Account Model (`src/models/account.model.js`)
Represents an individual financial node owned by a user.
* **Fields:** `user` (ref: User), `status` (`ACTIVE`, `FROZEN`, `CLOSED`), `currency` (`INR`, `USD`, `EUR`).
* **Indexes:** Compound index `{ user: 1, status: 1 }` for fast query resolution.
* **Methods:** `getBalance(session?)` runs a MongoDB aggregation pipeline matching ledger entries for the account, summing debits and credits, and returning the net balance:
  $$\text{Balance} = \sum(\text{CREDIT}) - \sum(\text{DEBIT})$$

### 📝 Ledger Model (`src/models/ledger.model.js`)
Houses the double-entry accounting records.
* **Immutability:** All fields (`account`, `amount`, `transaction`, `type`) are marked `immutable: true` in Mongoose.
* **Strict Guards:** A custom pre-hook interceptor checks operations (like `updateOne`, `findOneAndUpdate`, `deleteOne`, `deleteMany`) and throws a database exception:
  > `"Ledger entries are immutable and cannot be modified or deleted"`

### 💸 Transaction Model (`src/models/transaction.model.js`)
Records intent, processing status, and idempotency tracking for account transfers.
* **Fields:** `fromAccount`, `toAccount`, `amount`, `status` (`PENDING`, `COMPLETED`, `FAILED`, `REVERSED`), `idempotencyKey`.
* **Constraint:** Unique index on `idempotencyKey` prevents concurrent duplicate transaction entries.

---

## 🔄 The 10-Step Transaction Flow

When a transfer is initiated at `POST /api/transaction/`, the controller executes a highly secure 10-step atomic workflow:

```mermaid
graph TD
    A[1. Validate Request Fields & Positive Amount] --> B[2. Check Idempotency Key Status]
    B -->|New Key| C[3. Verify Accounts Exist & Source Account Active]
    B -->|Existing Completed| B_COMP[Return Cached Transaction Info]
    C --> D[4. Perform Out-of-Session Balance Pre-check]
    D --> E[5. Start Database Session & Transaction]
    E --> F[6. Re-Verify Account Balance Inside Session Lock]
    F --> G[7. Create Transaction Document - PENDING]
    G --> H[8. Insert DEBIT Ledger for Sender]
    H --> I[9. Insert CREDIT Ledger for Receiver]
    I --> J[10. Update Transaction - COMPLETED & Commit Session]
    J --> K[11. Dispatch Async Debit/Credit Alert Emails]
```

1. **Request Validation:** Validates presence of `fromAccount`, `toAccount`, `amount`, and `idempotencyKey`. Ensures sender and receiver are distinct.
2. **Idempotency Key Check:** Looks up the key. If completed, returns `200 OK` with cached details.
3. **Status Check:** Verifies that both source and destination accounts are marked `ACTIVE`.
4. **Pre-session Balance Check:** Assures the sender's account balance is sufficient prior to spinning up a database transaction.
5. **Session Bootstrap:** Begins a Mongoose connection session.
6. **In-session Balance Lock:** Re-evaluates the sender's balance inside the session to prevent double-spending or race condition attacks.
7. **Pending Transaction Creation:** Inserts a transaction record in a `PENDING` state.
8. **Double-Entry Debit:** Creates a ledger entry marking a `DEBIT` on the sender's account.
9. **Double-Entry Credit:** Creates a ledger entry marking a `CREDIT` on the receiver's account.
10. **Finalization & Commit:** Updates transaction status to `COMPLETED`, saves, and commits the transaction block. Dispatches verification emails asynchronously to avoid blocking the API response.

---

## 📡 API Documentation

### Authentication Routes

#### 1. Register User
* **Endpoint:** `POST /api/auth/register`
* **Body:**
  ```json
  {
    "name": "Jane Doe",
    "email": "jane@example.com",
    "password": "securepassword123"
  }
  ```
* **Response (201 Created):**
  ```json
  {
    "success": true,
    "message": "user registered successfully",
    "token": "eyJhbGciOi...",
    "user": {
      "name": "Jane Doe",
      "email": "jane@example.com",
      "id": "64d3a2fb..."
    }
  }
  ```

#### 2. User Login
* **Endpoint:** `POST /api/auth/login`
* **Body:**
  ```json
  {
    "email": "jane@example.com",
    "password": "securepassword123"
  }
  ```
* **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "user logged in successfully",
    "token": "eyJhbGciOi...",
    "user": { ... }
  }
  ```

---

### Account Management (Protected)
*Requires JWT cookie `token` or Header `Authorization: Bearer <token>`*

#### 3. Open Account Node
* **Endpoint:** `POST /api/account/`
* **Body:**
  ```json
  {
    "currency": "INR",
    "initialBalance": 5000
  }
  ```
* **Response (201 Created):**
  *Note: Initial balance transfer originates from the **System Vault Account** (`system@bank.com`).*
  ```json
  {
    "success": true,
    "message": "account created successfully",
    "account": {
      "_id": "64d3a3cd...",
      "user": "64d3a2fb...",
      "status": "ACTIVE",
      "currency": "INR",
      "balance": 5000
    }
  }
  ```

#### 4. Fetch All User Accounts
* **Endpoint:** `GET /api/account/`
* **Response (200 OK):**
  ```json
  {
    "success": true,
    "accounts": [
      {
        "_id": "64d3a3cd...",
        "user": "64d3a2fb...",
        "status": "ACTIVE",
        "currency": "INR",
        "balance": 5000
      }
    ]
  }
  ```

#### 5. Deposit Funds
* **Endpoint:** `POST /api/account/deposit`
* **Body:**
  ```json
  {
    "accountId": "64d3a3cd...",
    "amount": 2500
  }
  ```
* **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "deposit successful",
    "balance": 7500
  }
  ```

---

### Ledger Transactions (Protected)
*Requires JWT cookie `token` or Header `Authorization: Bearer <token>`*

#### 6. Execute Atomic Transfer
* **Endpoint:** `POST /api/transaction/`
* **Body:**
  ```json
  {
    "fromAccount": "64d3a3cd...",
    "toAccount": "64d3a4ef...",
    "amount": 1200,
    "idempotencyKey": "tx-uuid-123456"
  }
  ```
* **Response (201 Created):**
  ```json
  {
    "success": true,
    "message": "transaction completed successfully",
    "transaction": {
      "_id": "64d3a50f...",
      "fromAccount": "64d3a3cd...",
      "toAccount": "64d3a4ef...",
      "amount": 1200,
      "status": "COMPLETED",
      "idempotencyKey": "tx-uuid-123456",
      "createdAt": "2026-06-17T..."
    }
  }
  ```

---

## ⚙️ Setup & Installation

### Prerequisites
* Install [Node.js](https://nodejs.org/) (LTS recommended)
* Install and run [MongoDB](https://www.mongodb.com/try/download/community) locally or prepare an Atlas connection string.

### 1. Environment Setup
Create a `.env` file in the root directory. You can configure it as follows:

```env
# MongoDB Connection URL (Replica Set URL recommended for Transactions support)
MONGO_URL=mongodb://localhost:27017/Banking_System?retryWrites=false

# JSON Web Token Secret
JWT_SECRET=YOUR_SUPER_SECRET_STRING_HERE

# Google OAuth2 Credentials for Gmail SMTP (Nodemailer)
EMAIL_USER=your-email@gmail.com
CLIENT_ID=your-google-client-id
CLIENT_SECRET=your-google-client-secret
REFRESH_TOKEN=your-google-refresh-token
```

### 📧 Mock Fallback Support
If you do not have OAuth2 credentials configured, the mailer service automatically catches connection failures on startup and switches to a **Console Fallback Logger**. Welcome and transaction emails will be printed directly to your server console instead of halting operations, which is ideal for testing:
```text
⚠️  Email server connection failed (using console fallback for emails): ...
✅ Email server fallback is active

--- 📧 [MOCK EMAIL LOGGER] ---
To:      user@example.com
Subject: Welcome to Backend Ledger 🚀
------------------------------
```

### 2. Dependency Installation
Run the following command in the project root to install the packages:
```bash
npm install
```

### 3. Running the Server

#### Run in Development (with Auto-Reload/Nodemon)
```bash
npm run dev
```

#### Run in Production
```bash
npm start
```

The server starts by default on port `3000`. Open your browser and navigate to `http://localhost:3000` to interact with the banking application dashboard.

---

## 🔒 Security Configurations

1. **HTTP-Only Cookies:** Auth tokens are set inside the client browser as HTTP-only cookies (`res.cookie('token', token)`), defending against Cross-Site Scripting (XSS) attacks.
2. **Authorization Header Fallback:** Mobile or API clients can pass the token using the `Authorization: Bearer <token>` header, making testing with Postman or curl simple.
3. **Immutable Auditing:** The ledger database layout ensures transaction entries cannot be edited, establishing an audit trail that maintains banking ledger integrity.
4. **Auto-Hashing:** Passwords undergo asynchronous hashing with `bcryptjs` before committing to database storage.
