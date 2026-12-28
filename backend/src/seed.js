import bcrypt from 'bcryptjs';
import { getDb } from './db.js';

export function seedIfEmpty(force = false) {
  const db = getDb();
  const count = db.prepare('SELECT COUNT(*) AS c FROM users').get().c;
  if (count > 0 && !force) return;

  if (force) {
    db.exec('DELETE FROM order_items; DELETE FROM orders; DELETE FROM products; DELETE FROM agents; DELETE FROM stores; DELETE FROM users;');
  }

  const hash = bcrypt.hashSync('password123', 8);

  const insertUser = db.prepare(
    'INSERT INTO users (name, phone, password_hash, role, neighborhood, address, lat, lng, onboarded) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)'
  );

  // 1. Customers
  const cust1 = Number(
    insertUser.run('Ananya Rao', '9000000001', hash, 'customer', 'Indiranagar', '100 Feet Rd, HAL 2nd Stage, Indiranagar', 12.9784, 77.6408).lastInsertRowid
  );
  insertUser.run('Rohan Mehta', '9000000002', hash, 'customer', 'Koramangala', '4th Block, Koramangala, Bengaluru', 12.9352, 77.6245);

  // 2. Store Owners
  const owner1 = Number(
    insertUser.run('Suresh Shetty', '9111111111', hash, 'store', 'Indiranagar', '12th Main Rd, Indiranagar', 12.9719, 77.6412).lastInsertRowid
  );
  const owner2 = Number(
    insertUser.run('Lakshmi Narayana', '9111111112', hash, 'store', 'Koramangala', '80 Feet Rd, Koramangala 4th Block', 12.9345, 77.6260).lastInsertRowid
  );
  const owner3 = Number(
    insertUser.run('Mahesh Gowda', '9111111113', hash, 'store', 'HSR Layout', '27th Main Rd, HSR Sector 1', 12.9121, 77.6446).lastInsertRowid
  );

  // 3. Delivery Agents
  const agentUser1 = Number(
    insertUser.run('Karthik Kumar', '9222222221', hash, 'agent', 'Indiranagar', 'Indiranagar Metro Station', 12.9784, 77.6408).lastInsertRowid
  );
  const agentUser2 = Number(
    insertUser.run('Vikram Singh', '9222222222', hash, 'agent', 'Koramangala', 'Sony World Signal', 12.9352, 77.6245).lastInsertRowid
  );

  const insertStore = db.prepare(
    'INSERT INTO stores (owner_user_id, name, neighborhood, address, lat, lng, service_radius_km, eta_min, eta_max, rating) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const store1 = Number(
    insertStore.run(owner1, 'Sri Sai Super Kirana', 'Indiranagar', '12th Main Rd, Indiranagar, Bengaluru', 12.9719, 77.6412, 3.5, 15, 22, 4.8).lastInsertRowid
  );
  const store2 = Number(
    insertStore.run(owner2, 'Koramangala Fresh Mart', 'Koramangala', '80 Feet Rd, Koramangala 4th Block', 12.9345, 77.6260, 4.0, 18, 28, 4.6).lastInsertRowid
  );
  const store3 = Number(
    insertStore.run(owner3, 'Namma HSR Provision Store', 'HSR Layout', '27th Main Rd, HSR Sector 1', 12.9121, 77.6446, 3.0, 20, 30, 4.7).lastInsertRowid
  );

  const insertAgent = db.prepare(
    'INSERT INTO agents (user_id, vehicle_type, is_online, lat, lng, total_earnings, incentives, completed_trips) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
  );
  insertAgent.run(agentUser1, 'EV Scooter', 1, 12.9784, 77.6408, 420, 60, 8);
  insertAgent.run(agentUser2, 'Bike', 1, 12.9352, 77.6245, 310, 40, 6);

  const catalog = [
    ['Nandini Shubham Milk', 'Dairy & Bread', '500 ml', 28, 27, 45, '🥛'],
    ['Amul Taaza Toned Milk', 'Dairy & Bread', '1 L', 72, 68, 30, '🥛'],
    [' Britannia Brown Bread', 'Dairy & Bread', '400 g', 55, 50, 18, '🍞'],
    ['Aashirvaad Shudh Chakki Atta', 'Staples', '5 kg', 295, 259, 25, '🌾'],
    ['Sona Masoori Raw Rice', 'Staples', '5 kg', 360, 325, 20, '🍚'],
    ['Fortune Sunlite Refined Oil', 'Staples', '1 L', 165, 145, 32, '🫗'],
    ['Fresh Farm Tomatoes', 'Fruits & Veg', '500 g', 35, 24, 50, '🍅'],
    ['Ooty Carrots', 'Fruits & Veg', '500 g', 45, 36, 40, '🥕'],
    ['Yelakki Bananas', 'Fruits & Veg', '500 g', 55, 48, 35, '🍌'],
    ['MTR Filter Coffee Powder', 'Beverages', '200 g', 150, 138, 22, '☕'],
    ['Lays Classic Salted', 'Snacks', '50 g', 20, 20, 60, '🥔'],
    ['Maggi 2-Minute Noodles', 'Snacks', '280 g', 60, 56, 42, '🍜'],
  ];

  const insertProduct = db.prepare(
    'INSERT INTO products (store_id, name, category, pack_size, mrp, price, stock, in_stock, image_emoji) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?)'
  );
  for (const storeId of [store1, store2, store3]) {
    for (const item of catalog) {
      insertProduct.run(storeId, item[0].trim(), item[1], item[2], item[3], item[4], item[5], item[6]);
    }
  }

  // Seed one sample order for customer 1
  db.prepare(
    `INSERT INTO orders (customer_id, store_id, status, delivery_slot, delivery_address, subtotal, discount, delivery_fee, total, pickup_otp, delivery_otp)
     VALUES (?, ?, 'PLACED', '15-22 mins', '100 Feet Rd, HAL 2nd Stage, Indiranagar', 101, 0, 15, 116, '4821', '9134')`
  ).run(cust1, store1);
  db.prepare(
    "INSERT INTO order_items (order_id, product_id, product_name, pack_size, quantity, unit_price) VALUES (1, 1, 'Nandini Shubham Milk', '500 ml', 2, 27)"
  ).run();
  db.prepare(
    "INSERT INTO order_items (order_id, product_id, product_name, pack_size, quantity, unit_price) VALUES (1, 3, 'Britannia Brown Bread', '400 g', 1, 50)"
  ).run();
}

if (process.argv[1]?.endsWith('seed.js')) {
  seedIfEmpty(true);
  console.log('Seeded Bengaluru KiranaMap database.');
}
