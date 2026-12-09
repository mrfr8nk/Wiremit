// All SQL lives here.i  Used the "pg" library.
// new Pool() reads its settings from the PGHOST, PGPORT, PGUSER, PGPASSWORD and
// dev sets the PGDATABASE environment variables, so no passwords appear in the code.

const { Pool } = require('pg');

const pool = new Pool();

// Turns a database row (snake_case, numbers as text) into the JSON shape we return.
function toTransfer(row) {
  return {
    id: row.id,
    customerId: row.customer_id,
    recipientId: row.recipient_id,
    amount: Number(row.amount),
    fee: Number(row.fee),
    total: Number(row.total),
    status: row.status,
    createdAt: row.created_at,
  };
}

async function ping() {
  await pool.query('SELECT 1');
}

async function findCustomer(id) {
  const { rows } = await pool.query('SELECT id, full_name FROM customers WHERE id = $1', [id]);
  return rows[0] || null;
}

async function findRecipient(id) {
  const { rows } = await pool.query('SELECT id, customer_id FROM recipients WHERE id = $1', [id]);
  return rows[0] ? { id: rows[0].id, customerId: rows[0].customer_id } : null;
}

async function createTransfer({ customerId, recipientId, amount, fee, total }) {
  const { rows } = await pool.query(
    `INSERT INTO transfers (customer_id, recipient_id, amount, fee, total)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [customerId, recipientId, amount, fee, total]
  );
  return toTransfer(rows[0]);
}

async function findTransfer(id) {
  const { rows } = await pool.query('SELECT * FROM transfers WHERE id = $1', [id]);
  return rows[0] ? toTransfer(rows[0]) : null;
}

// One UPDATE that only succeeds if the transfer is still PENDING.
// Doing it in a single statement means two people cancelling at once can't both "win".
async function cancelTransfer(id) {
  const { rows } = await pool.query(
    `UPDATE transfers SET status = 'CANCELLED'
     WHERE id = $1 AND status = 'PENDING' RETURNING *`,
    [id]
  );
  if (rows[0]) return { outcome: 'cancelled', transfer: toTransfer(rows[0]) };

  const existing = await findTransfer(id);
  return existing ? { outcome: 'not_pending', transfer: existing } : { outcome: 'not_found' };
}

async function listTransfers(customerId, status) {
  const { rows } = await pool.query(
    `SELECT * FROM transfers
     WHERE customer_id = $1 AND ($2::text IS NULL OR status = $2)
     ORDER BY created_at DESC, id DESC`,
    [customerId, status]
  );
  return rows.map(toTransfer);
}

module.exports = { ping, findCustomer, findRecipient, createTransfer, findTransfer, cancelTransfer, listTransfers };
