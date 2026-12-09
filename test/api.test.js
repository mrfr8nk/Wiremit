// API tests. They use a fake in-memory "repo" instead of PostgreSQL,
// so they run anywhere, fast, with no setup fr the pg

const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('../src/app');

function makeFakeRepo() {
  const customers = [{ id: 1 }, { id: 2 }];
  const recipients = [{ id: 1, customerId: 1 }, { id: 2, customerId: 2 }];
  const transfers = [];
  return {
    async ping() {},
    async findCustomer(id) { return customers.find((c) => c.id === id) || null; },
    async findRecipient(id) { return recipients.find((r) => r.id === id) || null; },
    async createTransfer(t) {
      const row = { id: transfers.length + 1, ...t, status: 'PENDING', createdAt: new Date().toISOString() };
      transfers.push(row);
      return row;
    },
    async findTransfer(id) { return transfers.find((t) => t.id === id) || null; },
    async cancelTransfer(id) {
      const t = transfers.find((x) => x.id === id);
      if (!t) return { outcome: 'not_found' };
      if (t.status !== 'PENDING') return { outcome: 'not_pending', transfer: t };
      t.status = 'CANCELLED';
      return { outcome: 'cancelled', transfer: t };
    },
    async listTransfers(customerId, status) {
      return transfers
        .filter((t) => t.customerId === customerId && (status === null || t.status === status))
        .sort((a, b) => b.id - a.id); // newest first
    },
  };
}

async function startServer(repo) {
  const server = createServer(repo);
  await new Promise((resolve) => server.listen(0, resolve));
  return { server, base: `http://localhost:${server.address().port}` };
}

async function call(base, method, path, body) {
  const res = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

let server, base;
test.before(async () => { ({ server, base } = await startServer(makeFakeRepo())); });
test.after(() => { server.closeAllConnections(); server.close(); });

const valid = { customerId: 1, recipientId: 1, amount: 100 };

test('GET /health returns ok', async () => {
  const r = await call(base, 'GET', '/health');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { status: 'ok' });
});

test('GET /health returns an error when the database is down', async () => {
  const broken = makeFakeRepo();
  broken.ping = async () => { throw new Error('db down'); };
  const s = await startServer(broken);
  const r = await call(s.base, 'GET', '/health');
  assert.equal(r.status, 503);
  s.server.closeAllConnections(); s.server.close();
});

test('POST /transfers creates a PENDING transfer with fee and total', async () => {
  const r = await call(base, 'POST', '/transfers', valid);
  assert.equal(r.status, 201);
  assert.equal(r.body.status, 'PENDING');
  assert.equal(r.body.fee, 3);
  assert.equal(r.body.total, 103);
});

test('POST /transfers applies the minimum fee', async () => {
  const r = await call(base, 'POST', '/transfers', { ...valid, amount: 66.67 });
  assert.equal(r.status, 201);
  assert.equal(r.body.fee, 2);
  assert.equal(r.body.total, 68.67);
});

test('POST /transfers rejects invalid input with 400 and a clear message', async () => {
  const bad = [
    [{ ...valid, amount: 9.99 }, /between 10 and 1000/],
    [{ ...valid, amount: 1000.01 }, /between 10 and 1000/],
    [{ ...valid, amount: '100' }, /must be a number/],
    [{ ...valid, amount: undefined }, /must be a number/],
    [{ recipientId: 1, amount: 100 }, /customerId/],
    [{ customerId: 1, amount: 100 }, /recipientId/],
    [{ ...valid, customerId: 99 }, /does not exist/],
    [{ ...valid, recipientId: 99 }, /does not exist/],
    [{ ...valid, recipientId: 2 }, /does not belong/], // recipient 2 is customer 2's
    ['not json', /JSON object/],
  ];
  for (const [body, message] of bad) {
    const r = await call(base, 'POST', '/transfers', body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.match(r.body.error, message);
  }
});

test('GET /transfers/:id returns the transfer, or 404', async () => {
  const created = await call(base, 'POST', '/transfers', valid);
  const found = await call(base, 'GET', `/transfers/${created.body.id}`);
  assert.equal(found.status, 200);
  assert.equal(found.body.id, created.body.id);
  assert.equal((await call(base, 'GET', '/transfers/9999')).status, 404);
  assert.equal((await call(base, 'GET', '/transfers/abc')).status, 404);
});

test('PATCH /transfers/:id/cancel cancels once, then returns 409', async () => {
  const created = await call(base, 'POST', '/transfers', valid);
  const path = `/transfers/${created.body.id}/cancel`;
  const first = await call(base, 'PATCH', path);
  assert.equal(first.status, 200);
  assert.equal(first.body.status, 'CANCELLED');
  assert.equal((await call(base, 'PATCH', path)).status, 409);
  assert.equal((await call(base, 'PATCH', '/transfers/9999/cancel')).status, 404);
});

test('GET /customers/:id/transfers lists newest first and filters by status', async () => {
  const all = await call(base, 'GET', '/customers/1/transfers');
  assert.equal(all.status, 200);
  const ids = all.body.map((t) => t.id);
  assert.deepEqual(ids, [...ids].sort((a, b) => b - a));

  const cancelled = await call(base, 'GET', '/customers/1/transfers?status=CANCELLED');
  assert.ok(cancelled.body.length > 0);
  assert.ok(cancelled.body.every((t) => t.status === 'CANCELLED'));

  assert.equal((await call(base, 'GET', '/customers/1/transfers?status=NOPE')).status, 400);
  assert.equal((await call(base, 'GET', '/customers/99/transfers')).status, 404);
});
