# Wiremit Transfers Service (v1.0.0)

A small service for sending USD to saved recipients. Customers pay the amount plus a fee of **3% (minimum USD 2.00)**. Amounts must be between **USD 10 and USD 1,000**.

Built with **Node.js**, **PostgreSQL** and **Docker**.

![application](./assets/wire.png)

## Where I focused and why

> I focused on the **backend**: a clean, validated API and tests that cover the main rules. I chose Node.js with almost no dependencies (only the `pg` database driver) so that all of the code is small enough for me to explain line by line. I also put effort into the **database design**, so that rules like "a recipient must belong to the customer" are enforced by PostgreSQL itself and not only by the API. All five tasks work at a basic level. I did not build a web or mobile screen.

## Run it (Docker)

You need Docker with Compose.

```bash
 docker compose up --build      # then open .env and change PGPASSWORD
docker compose up --build
```

The API is now at http://localhost:3000. The database starts with `db/schema.sql` and `db/seed.sql` already loaded.

To wipe the database and start fresh: `docker compose down -v`, then `docker compose up --build` again.

### Try it

#### Bash (Linux, macOS, or Git Bash)

```bash
# health
curl http://localhost:3000/health

# create a transfer (customer 1 owns recipient 1)
curl -X POST http://localhost:3000/transfers -H "Content-Type: application/json" \
  -d '{"customerId":1,"recipientId":1,"amount":100}'

# invalid: amount too small  -> 400 with a clear message
curl -X POST http://localhost:3000/transfers -H "Content-Type: application/json" \
  -d '{"customerId":1,"recipientId":1,"amount":5}'

# invalid: recipient 3 belongs to customer 2 -> 400
curl -X POST http://localhost:3000/transfers -H "Content-Type: application/json" \
  -d '{"customerId":1,"recipientId":3,"amount":50}'

# get one transfer
curl http://localhost:3000/transfers/1

# cancel a PENDING transfer (transfer 3 is pending in the sample data); a second try gives 409
curl -X PATCH http://localhost:3000/transfers/3/cancel

# a customer's transfers, newest first, optional status filter
curl "http://localhost:3000/customers/1/transfers"
curl "http://localhost:3000/customers/1/transfers?status=PAID"
```

#### Windows PowerShell

```powershell
# health
Invoke-RestMethod http://localhost:3000/health

# create a transfer (customer 1 owns recipient 1)
Invoke-RestMethod -Method Post `
  -Uri "http://localhost:3000/transfers" `
  -ContentType "application/json" `
  -Body '{"customerId":1,"recipientId":1,"amount":100}'

# get one transfer
Invoke-RestMethod http://localhost:3000/transfers/1

# cancel a PENDING transfer (transfer 3 is pending in the sample data)
Invoke-RestMethod -Method Patch -Uri "http://localhost:3000/transfers/3/cancel"

# a customer's transfers, newest first, optional status filter
Invoke-RestMethod "http://localhost:3000/customers/1/transfers"
Invoke-RestMethod "http://localhost:3000/customers/1/transfers?status=PAID"
```

### Run the three SQL queries

```bash
docker compose exec -T db sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < db/queries.sql
```

## Run the tests

You need Node.js 20 or newer (I used 22).

```bash
npm install
npm test
```

The tests do **not** need a database. The API tests use a small fake in-memory repository, so they run anywhere, including CI.

## Run without Docker (optional)

Create a PostgreSQL database, load `db/schema.sql` and `db/seed.sql` with `psql`, copy `.env.example` to `.env`, then export those variables and run `npm start`.

## API

| Endpoint | What it does |
|---|---|
| `GET /health` | `{"status":"ok"}`, or **503** if the database can't be reached |
| `POST /transfers` | Body: `customerId`, `recipientId`, `amount`. Validates, calculates fee and total, saves as `PENDING`, returns **201**. **400** with a message for invalid input |
| `GET /transfers/{id}` | One transfer, or **404** |
| `PATCH /transfers/{id}/cancel` | Cancels a `PENDING` transfer. **409** if it is not pending, **404** if it doesn't exist |
| `GET /customers/{id}/transfers` | A customer's transfers, newest first. Optional `?status=PENDING\|PAID\|FAILED\|CANCELLED` |

## Project layout

```
db/schema.sql        Task 1: tables, keys and constraints
db/seed.sql          Task 1: sample data (4 customers, 4 recipients, 10 transfers)
db/queries.sql       Task 1: the three queries (a), (b), (c)
src/fee.js          Task 2: fee calculation and amount validation
src/app.js          Task 3: routes and validation (no SQL here)
src/repo.js         Task 3: all SQL queries (the only file that talks to PostgreSQL)
src/server.js       starts the server
test/               unit tests (fee) and API tests
Dockerfile          Task 4
docker-compose.yml  Task 4: API + database with one command
.env.example        Task 4: settings template (the real .env is git-ignored)
.github/workflows/  Task 4: runs the tests on every push
```

## Task 2: what was wrong with the fee function

The colleague's code had four bugs:

1. `amount * 0.3` charges **30%**. It should be `0.03` (3%).
2. `fee == 2` is a *comparison*, so it does nothing. It should be an assignment, so the minimum fee was never applied.
3. `round(fee)` rounds to whole dollars, so a fee of 7.50 would become 8. Fees should be rounded to the cent.
4. Floating-point numbers can't store decimals like 0.1 exactly. My version works in whole **cents** (integers) and only divides by 100 at the end.

## Design decisions

- **No web framework.** Plain `node:http` keeps dependencies to one (`pg`) and shows how a request is handled. With more time I would move to Express or Fastify for routing and middleware.
- **API and SQL are separated.** `app.js` has the rules, `repo.js` has the SQL. That is why the tests can use a fake repo.
- **Rules are checked twice.** The API gives friendly 400 errors. The database `CHECK` and foreign key constraints are the safety net if anything bypasses the API. A composite foreign key `(recipient_id, customer_id)` means the database refuses a recipient that belongs to a different customer.
- **Money is `NUMERIC(10,2)` in the database**, never a float.
- **Cancelling is one atomic SQL statement** (`UPDATE ... WHERE status = 'PENDING'`), so two simultaneous cancels cannot both succeed, and there is no read-then-write gap.
- **Settings come from environment variables.** `pg` reads `PGHOST`, `PGUSER`, `PGPASSWORD` and so on by itself. No passwords are in the code.

## Assumptions

- A `customerId` or `recipientId` that doesn't exist counts as invalid input, so it returns **400** (not 404). A recipient owned by a different customer also returns 400.
- The fee is 3% rounded to the nearest cent (halves round up), with a USD 2.00 minimum.
- Amounts may have at most 2 decimal places and must be sent as JSON numbers, not strings.
- Query (b) counts only `PENDING` and `PAID` transfers, because `FAILED` and `CANCELLED` money was never sent. "This month" means since the start of the current calendar month in the database's time zone (UTC in Docker).
- Sample data dates are relative to the time the database is created, so queries (a) and (b) always have rows to show. If you load it on the first day of a month, some "recent" rows may fall in last month.
- An invalid id in a URL (for example `/transfers/abc`) returns 404.
- There is no login. In a real system the customer would come from authentication, not from the request body.

## Not finished / what I would do next

- A simple web page or Flutter screen to create and view transfers (not started).
- Integration tests that run the API against a real PostgreSQL in CI.
- Pagination on the customer transfers list.
- An idempotency key on `POST /transfers`, so a retried request can't create a duplicate transfer.
- Authentication, request logging, and a migrations tool instead of a single `db/schema.sql`.
- A way to move transfers from `PENDING` to `PAID` or `FAILED` (this would come from a payment provider).
- Commit a `package-lock.json` and switch the Dockerfile and CI from `npm install` to `npm ci`.

>  Crafted by Darrell M.
