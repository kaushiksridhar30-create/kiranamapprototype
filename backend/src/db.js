import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';

let dbInstance = null;

export function getDb(dbPath = process.env.DB_PATH || './kiranamap.db') {
  if (dbInstance) return dbInstance;
  const resolved = dbPath === ':memory:' ? ':memory:' : path.resolve(dbPath);
  dbInstance = new DatabaseSync(resolved);
  dbInstance.exec('PRAGMA foreign_keys = ON;');
  initSchema(dbInstance);
  return dbInstance;
}

export function resetDbInstance() {
  if (dbInstance) {
    dbInstance.close();
    dbInstance = null;
  }
}

export function initSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      phone TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('customer', 'store', 'agent')),
      neighborhood TEXT DEFAULT 'Indiranagar',
      address TEXT DEFAULT '',
      lat REAL DEFAULT 12.9716,
      lng REAL DEFAULT 77.5946,
      onboarded INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS stores (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      owner_user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      neighborhood TEXT NOT NULL,
      address TEXT NOT NULL,
      lat REAL NOT NULL,
      lng REAL NOT NULL,
      service_radius_km REAL DEFAULT 3.0,
      open_time TEXT DEFAULT '07:00',
      close_time TEXT DEFAULT '23:00',
      is_active INTEGER DEFAULT 1,
      eta_min INTEGER DEFAULT 15,
      eta_max INTEGER DEFAULT 25,
      rating REAL DEFAULT 4.6
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      store_id INTEGER NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      pack_size TEXT NOT NULL,
      mrp REAL NOT NULL,
      price REAL NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      in_stock INTEGER NOT NULL DEFAULT 1,
      image_emoji TEXT DEFAULT '🛒'
    );

    CREATE TABLE IF NOT EXISTS agents (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      vehicle_type TEXT DEFAULT 'Scooter',
      is_online INTEGER DEFAULT 0,
      lat REAL DEFAULT 12.9784,
      lng REAL DEFAULT 77.6408,
      total_earnings REAL DEFAULT 0,
      incentives REAL DEFAULT 0,
      completed_trips INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      customer_id INTEGER NOT NULL REFERENCES users(id),
      store_id INTEGER NOT NULL REFERENCES stores(id),
      agent_id INTEGER REFERENCES agents(id),
      status TEXT NOT NULL DEFAULT 'PLACED' CHECK (
        status IN ('PLACED', 'STORE_ACCEPTED', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED', 'CANCELLED')
      ),
      delivery_slot TEXT DEFAULT '15-25 mins',
      delivery_address TEXT NOT NULL,
      subtotal REAL NOT NULL,
      discount REAL DEFAULT 0,
      delivery_fee REAL DEFAULT 15,
      total REAL NOT NULL,
      coupon_code TEXT,
      pickup_otp TEXT NOT NULL,
      delivery_otp TEXT NOT NULL,
      agent_payout REAL DEFAULT 45,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
      product_id INTEGER NOT NULL REFERENCES products(id),
      product_name TEXT NOT NULL,
      pack_size TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      packed INTEGER DEFAULT 0
    );
  `);
}
