-- Sample data i seeded. Dates are relative to "now" so the queries always have something to show.
-- IDs are generated in order, so the first customer is 1, the second is 2, etc.

INSERT INTO customers (full_name, email) VALUES
    ('Darrell Mucheri',   'darrell@example.com'),
    ('Brian Manyau','brian@example.com'),
    ('Farai Ncube',   'farai@example.com'),
    ('Chipo Dube',    'chipo@example.com');   -- has never sent a transfer

INSERT INTO recipients (customer_id, full_name, account_number) VALUES
    (1, 'Darrell Mucheri',     'ACC-0001'),
    (1, 'Brian Manyau',    'ACC-0002'),
    (2, 'Tariro Banda',  'ACC-0003'),
    (3, 'Kudzai Sibanda','ACC-0004');

-- fee = 3% of amount, minimum 2.00; total = amount + fee
INSERT INTO transfers (customer_id, recipient_id, amount, fee, total, status, created_at) VALUES
    (1, 1,  100.00,  3.00,  103.00, 'PAID',      now() - INTERVAL '40 days'),
    (1, 2,   50.00,  2.00,   52.00, 'PAID',      now() - INTERVAL '5 hours'),
    (1, 1,  250.00,  7.50,  257.50, 'PENDING',   now() - INTERVAL '3 hours'),
    (1, 2,   10.00,  2.00,   12.00, 'FAILED',    now() - INTERVAL '2 days'),
    (2, 3,  500.00, 15.00,  515.00, 'PAID',      now() - INTERVAL '1 day'),
    (2, 3,   66.67,  2.00,   68.67, 'PENDING',   now() - INTERVAL '10 minutes'),
    (2, 3, 1000.00, 30.00, 1030.00, 'CANCELLED', now() - INTERVAL '35 days'),
    (3, 4,  200.00,  6.00,  206.00, 'PENDING',   now() - INTERVAL '2 days'),
    (3, 4,   20.00,  2.00,   22.00, 'PAID',      now() - INTERVAL '6 hours'),
    (3, 4,  800.00, 24.00,  824.00, 'PAID',      now() - INTERVAL '50 days');
