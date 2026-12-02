-- Preview-only migration: allow the same invoice to be offered to a new driver
-- after a previous mission is rejected. An invoice can still belong to only
-- one active mission at a time; this table records historical mission links.
CREATE TABLE mission_invoices_v2 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  mission_id TEXT NOT NULL REFERENCES missions(id),
  invoice_id TEXT NOT NULL REFERENCES invoices(id),
  sequence_no INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'assigned',
  loaded_at TEXT,
  delivered_at TEXT,
  UNIQUE(mission_id, invoice_id)
);

INSERT INTO mission_invoices_v2
  (id, mission_id, invoice_id, sequence_no, status, loaded_at, delivered_at)
SELECT
  id, mission_id, invoice_id, sequence_no, status, loaded_at, delivered_at
FROM mission_invoices;

DROP TABLE mission_invoices;
ALTER TABLE mission_invoices_v2 RENAME TO mission_invoices;
