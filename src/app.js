const http = require('node:http');
const { calculateFee, validateAmount } = require('./fee');

const STATUSES = ['PENDING', 'PAID', 'FAILED', 'CANCELLED'];
const MAX_ID = 2147483647; // largest value of a PostgreSQL INTEGER

function send(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

// Is this a positive whole number that fits in the database?
function isId(value) {
  return Number.isInteger(value) && value > 0 && value <= MAX_ID;
}

// Turns "12" from a URL into 12, or null if it is not a valid id.
function parseId(text) {
  const n = Number(text);
  return isId(n) ? n : null;
}

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) raw += chunk;
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

async function createTransfer(req, res, repo) {
  const body = await readJson(req);
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    return send(res, 400, { error: 'Request body must be a JSON object' });
  }
  const { customerId, recipientId, amount } = body;

  if (!isId(customerId)) return send(res, 400, { error: 'customerId must be a positive whole number' });
  if (!isId(recipientId)) return send(res, 400, { error: 'recipientId must be a positive whole number' });
  const amountError = validateAmount(amount);
  if (amountError) return send(res, 400, { error: amountError });

  const customer = await repo.findCustomer(customerId);
  if (!customer) return send(res, 400, { error: `Customer ${customerId} does not exist` });

  const recipient = await repo.findRecipient(recipientId);
  if (!recipient) return send(res, 400, { error: `Recipient ${recipientId} does not exist` });
  if (recipient.customerId !== customerId) {
    return send(res, 400, { error: 'Recipient does not belong to this customer' });
  }

  const fee = calculateFee(amount);
  const total = Math.round((amount + fee) * 100) / 100;
  const transfer = await repo.createTransfer({ customerId, recipientId, amount, fee, total });
  return send(res, 201, transfer);
}

async function route(req, res, repo) {
  const url = new URL(req.url, 'http://localhost');
  const path = url.pathname;
  const method = req.method;
  let m;

  if (method === 'GET' && path === '/health') {
    try {
      await repo.ping();
      return send(res, 200, { status: 'ok' });
    } catch {
      return send(res, 503, { status: 'error', error: 'Database cannot be reached' });
    }
  }

  if (method === 'POST' && path === '/transfers') {
    return createTransfer(req, res, repo);
  }

  if (method === 'GET' && (m = path.match(/^\/transfers\/([^/]+)$/))) {
    const id = parseId(m[1]);
    const transfer = id && (await repo.findTransfer(id));
    if (!transfer) return send(res, 404, { error: 'Transfer not found' });
    return send(res, 200, transfer);
  }

  if (method === 'PATCH' && (m = path.match(/^\/transfers\/([^/]+)\/cancel$/))) {
    const id = parseId(m[1]);
    if (!id) return send(res, 404, { error: 'Transfer not found' });
    const result = await repo.cancelTransfer(id);
    if (result.outcome === 'not_found') return send(res, 404, { error: 'Transfer not found' });
    if (result.outcome === 'not_pending') {
      return send(res, 409, { error: `Only PENDING transfers can be cancelled (this one is ${result.transfer.status})` });
    }
    return send(res, 200, result.transfer);
  }

  if (method === 'GET' && (m = path.match(/^\/customers\/([^/]+)\/transfers$/))) {
    const id = parseId(m[1]);
    const customer = id && (await repo.findCustomer(id));
    if (!customer) return send(res, 404, { error: 'Customer not found' });

    const status = url.searchParams.get('status'); // optional filter
    if (status !== null && !STATUSES.includes(status)) {
      return send(res, 400, { error: `status must be one of ${STATUSES.join(', ')}` });
    }
    return send(res, 200, await repo.listTransfers(id, status));
  }

  return send(res, 404, { error: 'Not found' });
}

function createServer(repo) {
  return http.createServer(async (req, res) => {
    try {
      await route(req, res, repo);
    } catch (err) {
      console.error(err);
      send(res, 500, { error: 'Internal server error' });
    }
  });
}

module.exports = { createServer };
