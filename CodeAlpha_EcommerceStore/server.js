/**
 * NOVA E-Commerce — Express.js Backend
 * Run: npm install && node server.js
 * 
 * Requires: express, express-session, bcryptjs, better-sqlite3, cors
 */

const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const Database = require('better-sqlite3');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// ============================================================
// DATABASE SETUP (SQLite)
// ============================================================
const db = new Database('nova_store.db');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    email TEXT UNIQUE NOT NULL,
    name TEXT NOT NULL,
    password TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    price REAL NOT NULL,
    description TEXT,
    emoji TEXT,
    badge TEXT,
    stock INTEGER DEFAULT 0,
    rating REAL DEFAULT 0,
    reviews INTEGER DEFAULT 0,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL,
    subtotal REAL NOT NULL,
    shipping REAL NOT NULL,
    total REAL NOT NULL,
    status TEXT DEFAULT 'pending',
    address_street TEXT,
    address_city TEXT,
    address_zip TEXT,
    address_country TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id)
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id TEXT NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    price_at_time REAL NOT NULL,
    FOREIGN KEY (order_id) REFERENCES orders(id),
    FOREIGN KEY (product_id) REFERENCES products(id)
  );
`);

// Seed products if empty
const productCount = db.prepare('SELECT COUNT(*) as cnt FROM products').get();
if (productCount.cnt === 0) {
  const insert = db.prepare(`INSERT INTO products (name, category, price, description, emoji, badge, stock, rating, reviews) VALUES (?,?,?,?,?,?,?,?,?)`);
  const products = [
    ['Obsidian Timepiece', 'Accessories', 289, 'Aerospace-grade obsidian and brushed steel. Automatic movement, sapphire crystal.', '⌚', 'New', 15, 4.8, 124],
    ['Leather Folio Case', 'Accessories', 79, 'Full-grain vegetable-tanned leather, hand-stitched. Fits 15" laptops.', '💼', null, 30, 4.6, 87],
    ['Ceramic Pour-Over Set', 'Kitchen', 120, 'Stoneware dripper and server for perfect extraction. Hand-thrown.', '☕', 'Popular', 20, 4.9, 203],
    ['Merino Knit Blanket', 'Home', 165, 'New Zealand merino wool, naturally temperature-regulating. 180×130cm.', '🧶', null, 12, 4.7, 56],
    ['Crystal Diffuser', 'Wellness', 94, 'Hand-carved quartz crystal ultrasonic diffuser. 7-color ambient light.', '🔮', 'Sale', 8, 4.5, 91],
    ['Noir Candle Set', 'Home', 68, 'Three hand-poured soy wax candles: Dark Amber, Smoked Cedar, Midnight Oud.', '🕯️', null, 25, 4.8, 178],
    ['Titanium Pen', 'Accessories', 145, 'Aerospace titanium body. Parker-compatible ink. Lifetime guarantee.', '✒️', 'New', 18, 4.9, 45],
    ['Linen Throw Pillow', 'Home', 55, 'European stonewashed linen. Hidden zipper. 50×50cm.', '🛋️', null, 40, 4.4, 67],
    ['Matcha Ritual Set', 'Kitchen', 88, 'Ceremonial matcha, bamboo whisk, chawan bowl, and chasen holder.', '🍵', 'Popular', 16, 4.8, 134],
    ['Forest Bathing Mist', 'Wellness', 42, 'Organic botanical mist. Hinoki cypress and forest fern. 100ml.', '🌿', null, 35, 4.6, 89],
    ['Walnut Desk Organizer', 'Home', 112, 'Solid black walnut, dovetail joints. Cable management channel.', '📐', null, 9, 4.9, 38],
    ['Suede Card Holder', 'Accessories', 48, 'Ultra-slim suede, holds 6 cards. Develops patina over time.', '🎴', null, 22, 4.5, 73],
  ];
  products.forEach(p => insert.run(...p));
  console.log('✓ Seeded 12 products');
}

// ============================================================
// MIDDLEWARE
// ============================================================
app.use(cors({ origin: 'http://localhost:3000', credentials: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));
app.use(session({
  secret: process.env.SESSION_SECRET || 'nova-store-secret-2026',
  resave: false,
  saveUninitialized: false,
  cookie: { secure: false, httpOnly: true, maxAge: 7 * 24 * 60 * 60 * 1000 } // 7 days
}));

const requireAuth = (req, res, next) => {
  if (!req.session.userId) return res.status(401).json({ error: 'Authentication required' });
  next();
};

// ============================================================
// AUTH ROUTES
// ============================================================

// POST /api/auth/register
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'All fields required' });
  if (password.length < 6) return res.status(400).json({ error: 'Password must be at least 6 characters' });

  try {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    const hash = await bcrypt.hash(password, 12);
    const result = db.prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)').run(name, email, hash);
    const user = { id: result.lastInsertRowid, name, email };
    req.session.userId = user.id;
    res.status(201).json({ user });
  } catch (err) {
    res.status(500).json({ error: 'Registration failed' });
  }
});

// POST /api/auth/login
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) return res.status(400).json({ error: 'Email and password required' });

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user) return res.status(401).json({ error: 'Invalid email or password' });

  const valid = await bcrypt.compare(password, user.password);
  if (!valid) return res.status(401).json({ error: 'Invalid email or password' });

  req.session.userId = user.id;
  res.json({ user: { id: user.id, name: user.name, email: user.email } });
});

// POST /api/auth/logout
app.post('/api/auth/logout', (req, res) => {
  req.session.destroy();
  res.json({ message: 'Logged out' });
});

// GET /api/auth/me
app.get('/api/auth/me', (req, res) => {
  if (!req.session.userId) return res.json({ user: null });
  const user = db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?').get(req.session.userId);
  res.json({ user });
});

// ============================================================
// PRODUCT ROUTES
// ============================================================

// GET /api/products  (with optional ?category=&search=)
app.get('/api/products', (req, res) => {
  let query = 'SELECT * FROM products';
  const params = [];
  const conditions = [];

  if (req.query.category) {
    conditions.push('category = ?');
    params.push(req.query.category);
  }
  if (req.query.search) {
    conditions.push('(name LIKE ? OR description LIKE ?)');
    params.push(`%${req.query.search}%`, `%${req.query.search}%`);
  }
  if (conditions.length) query += ' WHERE ' + conditions.join(' AND ');
  query += ' ORDER BY id';

  res.json(db.prepare(query).all(...params));
});

// GET /api/products/:id
app.get('/api/products/:id', (req, res) => {
  const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id);
  if (!product) return res.status(404).json({ error: 'Product not found' });
  res.json(product);
});

// GET /api/products/categories
app.get('/api/categories', (req, res) => {
  const cats = db.prepare('SELECT DISTINCT category FROM products ORDER BY category').all();
  res.json(cats.map(c => c.category));
});

// ============================================================
// ORDER ROUTES
// ============================================================

// POST /api/orders  — Place an order
app.post('/api/orders', requireAuth, (req, res) => {
  const { items, address } = req.body;
  if (!items?.length) return res.status(400).json({ error: 'Cart is empty' });
  if (!address?.street || !address?.city || !address?.zip) return res.status(400).json({ error: 'Shipping address required' });

  // Validate items and calculate total
  let subtotal = 0;
  const resolvedItems = [];
  for (const item of items) {
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(item.id);
    if (!product) return res.status(400).json({ error: `Product ${item.id} not found` });
    if (product.stock < item.qty) return res.status(400).json({ error: `Insufficient stock for ${product.name}` });
    subtotal += product.price * item.qty;
    resolvedItems.push({ product, qty: item.qty });
  }

  const shipping = subtotal >= 100 ? 0 : 12;
  const total = subtotal + shipping;
  const orderId = 'NOV-' + Date.now().toString(36).toUpperCase();

  // Use a transaction
  const placeOrder = db.transaction(() => {
    db.prepare(`INSERT INTO orders (id, user_id, subtotal, shipping, total, status, address_street, address_city, address_zip, address_country)
      VALUES (?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?)`
    ).run(orderId, req.session.userId, subtotal, shipping, total, address.street, address.city, address.zip, address.country || 'US');

    const insertItem = db.prepare('INSERT INTO order_items (order_id, product_id, quantity, price_at_time) VALUES (?, ?, ?, ?)');
    const updateStock = db.prepare('UPDATE products SET stock = stock - ? WHERE id = ?');
    for (const { product, qty } of resolvedItems) {
      insertItem.run(orderId, product.id, qty, product.price);
      updateStock.run(qty, product.id);
    }
  });

  placeOrder();
  res.status(201).json({ orderId, total });
});

// GET /api/orders  — Get user's orders
app.get('/api/orders', requireAuth, (req, res) => {
  const orders = db.prepare(`
    SELECT o.*, 
      json_group_array(json_object('name', p.name, 'emoji', p.emoji, 'qty', oi.quantity, 'price', oi.price_at_time)) as items
    FROM orders o
    JOIN order_items oi ON o.id = oi.order_id
    JOIN products p ON oi.product_id = p.id
    WHERE o.user_id = ?
    GROUP BY o.id
    ORDER BY o.created_at DESC
  `).all(req.session.userId);

  res.json(orders.map(o => ({ ...o, items: JSON.parse(o.items) })));
});

// GET /api/orders/:id
app.get('/api/orders/:id', requireAuth, (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE id = ? AND user_id = ?').get(req.params.id, req.session.userId);
  if (!order) return res.status(404).json({ error: 'Order not found' });
  const items = db.prepare(`
    SELECT oi.quantity, oi.price_at_time, p.name, p.emoji, p.category
    FROM order_items oi JOIN products p ON oi.product_id = p.id
    WHERE oi.order_id = ?`).all(req.params.id);
  res.json({ ...order, items });
});

// ============================================================
// START
// ============================================================
app.listen(PORT, () => {
  console.log(`\n🚀 NOVA Store running at http://localhost:${PORT}`);
  console.log(`   Database: nova_store.db`);
  console.log(`   Press Ctrl+C to stop\n`);
});
