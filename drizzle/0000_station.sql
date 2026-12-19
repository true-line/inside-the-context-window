CREATE TABLE couriers (
  id TEXT PRIMARY KEY NOT NULL,
  session_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL,
  pose TEXT NOT NULL,
  seen INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE transmissions (
  id INTEGER PRIMARY KEY,
  sender TEXT NOT NULL REFERENCES couriers(id) ON DELETE CASCADE,
  recipient TEXT NOT NULL REFERENCES couriers(id) ON DELETE CASCADE,
  body TEXT NOT NULL,
  sent INTEGER NOT NULL
);
