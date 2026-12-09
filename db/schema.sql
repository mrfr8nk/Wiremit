-- creatin the three tables: customers, recipients, transfers (PostgreSQL)

CREATE TABLE customers (
    id         INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name  VARCHAR(100) NOT NULL,
    email      VARCHAR(255) NOT NULL UNIQUE,
    created_at TIMESTAMPTZ  NOT NULL DEFAULT now()
);

CREATE TABLE recipients (
    id             INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id    INTEGER      NOT NULL REFERENCES customers (id),  -- each recipient belongs to 1 customer
    full_name      VARCHAR(100) NOT NULL,
    account_number VARCHAR(34)  NOT NULL,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT now(),
    UNIQUE (id, customer_id)  -- lets transfers prove recipient + customer match (see below)
);

CREATE TABLE transfers (
    id           INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id  INTEGER       NOT NULL REFERENCES customers (id),
    recipient_id INTEGER       NOT NULL,
    amount       NUMERIC(10,2) NOT NULL CHECK (amount BETWEEN 10 AND 1000),
    fee          NUMERIC(10,2) NOT NULL CHECK (fee >= 2),
    total        NUMERIC(10,2) NOT NULL,
    status       VARCHAR(10)   NOT NULL DEFAULT 'PENDING'
                 CHECK (status IN ('PENDING', 'PAID', 'FAILED', 'CANCELLED')),
    created_at   TIMESTAMPTZ   NOT NULL DEFAULT now(),
    CHECK (total = amount + fee),
    -- The database itself refuses a recipient that belongs to a diferent customer
    FOREIGN KEY (recipient_id, customer_id) REFERENCES recipients (id, customer_id)
);

CREATE INDEX idx_transfers_customer_created ON transfers (customer_id, created_at DESC);
CREATE INDEX idx_transfers_status_created   ON transfers (status, created_at);
