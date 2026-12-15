CREATE TABLE sessions (token TEXT PRIMARY KEY, role TEXT NOT NULL, expires INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE products (id TEXT PRIMARY KEY, data TEXT NOT NULL, version INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE orders (id INTEGER PRIMARY KEY AUTOINCREMENT, request_id TEXT UNIQUE NOT NULL, place TEXT NOT NULL, note TEXT NOT NULL, lines TEXT NOT NULL, total INTEGER NOT NULL, apart INTEGER NOT NULL, status TEXT NOT NULL, created TEXT NOT NULL, updated TEXT NOT NULL);
--> statement-breakpoint
CREATE INDEX orders_status ON orders(status,id);
