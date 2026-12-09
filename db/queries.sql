-- (a) PENDING transfers older than 1 hour, with customer and recipient names
SELECT t.id, c.full_name AS customer, r.full_name AS recipient, t.amount, t.created_at
FROM transfers t
JOIN customers  c ON c.id = t.customer_id
JOIN recipients r ON r.id = t.recipient_id
WHERE t.status = 'PENDING'
  AND t.created_at < now() - INTERVAL '1 hour'
ORDER BY t.created_at;

-- (b) Total amount and total fees per customer for this month, highest first
--     Only PENDING and PAID count (FAILED and CANCELLED money was never sent).
SELECT c.id, c.full_name,
       SUM(t.amount) AS total_amount,
       SUM(t.fee)    AS total_fees
FROM customers c
JOIN transfers t ON t.customer_id = c.id
WHERE t.created_at >= date_trunc('month', now())
  AND t.status IN ('PENDING', 'PAID')
GROUP BY c.id, c.full_name
ORDER BY total_amount DESC;

-- (c) Customers who have never sent a transfer
SELECT c.id, c.full_name, c.email
FROM customers c
LEFT JOIN transfers t ON t.customer_id = c.id
WHERE t.id IS NULL;
