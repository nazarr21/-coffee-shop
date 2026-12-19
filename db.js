const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const fs = require('fs');
const path = require('path');

const db = new Database(path.join(__dirname, 'shop.db'));
db.pragma('foreign_keys = ON');

function migrate() {
  const dir = path.join(__dirname, 'migrations');
  db.exec('CREATE TABLE IF NOT EXISTS _migrations(name TEXT PRIMARY KEY)');
  const done = new Set(db.prepare('SELECT name FROM _migrations').all().map(r => r.name));
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.sql')).sort()) {
    if (done.has(f)) continue;
    const sql = fs.readFileSync(path.join(dir, f), 'utf8');
    db.transaction(() => {
      db.exec(sql);
      db.prepare('INSERT INTO _migrations(name) VALUES (?)').run(f);
    })();
    console.log('✔ migration', f);
  }
}
migrate();

// --- users ---
function createUser({ login, password, full_name, phone, role = 'customer' }) {
  if (!login || !password) throw new Error('Логин и пароль обязательны');
  const r = db.prepare('SELECT id FROM roles WHERE name=?').get(role);
  if (!r) throw new Error('Неизвестная роль');
  const hash = bcrypt.hashSync(password, 10);
  try {
    return db.prepare(
      'INSERT INTO users(login,password_hash,full_name,phone,role_id) VALUES (?,?,?,?,?)'
    ).run(login, hash, full_name || login, phone || null, r.id).lastInsertRowid;
  } catch (e) {
    if (String(e.message).includes('UNIQUE')) throw new Error('Логин уже занят');
    throw e;
  }
}

function loginUser(login, password) {
  const u = db.prepare(
    `SELECT u.*, r.name AS role FROM users u JOIN roles r ON r.id=u.role_id WHERE u.login=?`
  ).get(login);
  if (!u) throw new Error('Пользователь не найден');
  if (!bcrypt.compareSync(password, u.password_hash)) throw new Error('Неверный пароль');
  return { id: u.id, login: u.login, full_name: u.full_name, role: u.role };
}

// --- products ---
const SORT = {
  price_asc: 'p.price ASC',
  price_desc: 'p.price DESC',
  name_asc: 'p.name ASC',
  name_desc: 'p.name DESC',
  newest: 'p.id DESC'
};

function listProducts({ category, search, sort = 'name_asc' } = {}) {
  const where = ['p.is_active = 1'];
  const params = [];
  if (category && category !== 'Все') { where.push('c.name = ?'); params.push(category); }
  if (search) { where.push('(p.name LIKE ? OR p.description LIKE ?)'); params.push(`%${search}%`, `%${search}%`); }
  const order = SORT[sort] || SORT.name_asc;
  return db.prepare(
    `SELECT p.*, c.name AS category FROM products p
     JOIN categories c ON c.id = p.category_id
     WHERE ${where.join(' AND ')} ORDER BY ${order}`
  ).all(...params);
}

function addProduct(p, actorId) {
  if (!p.name) throw new Error('Имя товара обязательно');
  const cat = db.prepare('SELECT id FROM categories WHERE name=?').get(p.category);
  if (!cat) throw new Error('Категория не найдена');
  const id = db.prepare(
    'INSERT INTO products(name,description,price,category_id,icon,stock) VALUES (?,?,?,?,?,?)'
  ).run(p.name, p.description || '', Number(p.price) || 0, cat.id, p.icon || '☕', Number(p.stock) || 0).lastInsertRowid;
  db.prepare('INSERT INTO audit_log(user_id,action,entity,entity_id) VALUES (?,?,?,?)')
    .run(actorId, 'add_product', 'products', id);
  return id;
}

function updateProduct(id, patch, actorId) {
  const cur = db.prepare('SELECT * FROM products WHERE id=?').get(id);
  if (!cur) throw new Error('Товар не найден');
  if (patch.price != null && Number(patch.price) < 0) throw new Error('Цена не может быть отрицательной');
  db.prepare('UPDATE products SET name=?, description=?, price=?, stock=?, is_active=? WHERE id=?')
    .run(
      patch.name ?? cur.name,
      patch.description ?? cur.description,
      patch.price != null ? Number(patch.price) : cur.price,
      patch.stock != null ? Number(patch.stock) : cur.stock,
      patch.is_active != null ? Number(patch.is_active) : cur.is_active,
      id
    );
  db.prepare('INSERT INTO audit_log(user_id,action,entity,entity_id) VALUES (?,?,?,?)')
    .run(actorId, 'update_product', 'products', id);
}

// --- cart / checkout ---
function addToCart(userId, productId, qty = 1) {
  const p = db.prepare('SELECT stock, is_active FROM products WHERE id=?').get(productId);
  if (!p || !p.is_active) throw new Error('Товар недоступен');
  if (p.stock < qty) throw new Error('Недостаточно товара на складе');
  const ex = db.prepare('SELECT id, qty FROM cart_items WHERE user_id=? AND product_id=?').get(userId, productId);
  if (ex) db.prepare('UPDATE cart_items SET qty=? WHERE id=?').run(ex.qty + qty, ex.id);
  else db.prepare('INSERT INTO cart_items(user_id,product_id,qty) VALUES (?,?,?)').run(userId, productId, qty);
}

function getCart(userId) {
  return db.prepare(
    `SELECT ci.id, ci.product_id, ci.qty, p.name, p.price, p.icon
     FROM cart_items ci JOIN products p ON p.id=ci.product_id WHERE ci.user_id=?`
  ).all(userId);
}

function checkout(userId) {
  return db.transaction(() => {
    const items = db.prepare(
      `SELECT ci.product_id, ci.qty, p.price, p.stock FROM cart_items ci
       JOIN products p ON p.id=ci.product_id WHERE ci.user_id=?`
    ).all(userId);
    if (!items.length) throw new Error('Корзина пуста');
    for (const it of items) if (it.stock < it.qty) throw new Error(`Мало на складе: #${it.product_id}`);
    const total = items.reduce((s, i) => s + i.price * i.qty, 0);
    const orderId = db.prepare('INSERT INTO orders(user_id,status_id,total) VALUES (?,1,?)').run(userId, total).lastInsertRowid;
    const insItem = db.prepare('INSERT INTO order_items(order_id,product_id,qty,price) VALUES (?,?,?,?)');
    const updStock = db.prepare('UPDATE products SET stock=stock-? WHERE id=?');
    for (const it of items) { insItem.run(orderId, it.product_id, it.qty, it.price); updStock.run(it.qty, it.product_id); }
    db.prepare('DELETE FROM cart_items WHERE user_id=?').run(userId);
    return orderId;
  })();
}

function listOrders() {
  return db.prepare(
    `SELECT o.id, o.created_at, o.total, s.name AS status, u.full_name AS customer, u.phone,
      (SELECT json_group_array(json_object('name', p.name, 'qty', oi.qty, 'price', oi.price))
       FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id=o.id) AS items
     FROM orders o JOIN order_statuses s ON s.id=o.status_id
     JOIN users u ON u.id=o.user_id ORDER BY o.id DESC`
  ).all();
}

function changeOrderStatus(orderId, statusName, actorId) {
  const st = db.prepare('SELECT id FROM order_statuses WHERE name=?').get(statusName);
  if (!st) throw new Error('Неизвестный статус');
  const cur = db.prepare('SELECT s.name FROM orders o JOIN order_statuses s ON s.id=o.status_id WHERE o.id=?').get(orderId);
  if (!cur) throw new Error('Заказ не найден');
  if (cur.name === 'done' && statusName === 'cancelled') throw new Error('Нельзя отменить завершённый заказ');
  db.prepare('UPDATE orders SET status_id=? WHERE id=?').run(st.id, orderId);
  db.prepare('INSERT INTO audit_log(user_id,action,entity,entity_id) VALUES (?,?,?,?)')
    .run(actorId, 'status:' + statusName, 'orders', orderId);
}

module.exports = {
  db, createUser, loginUser, listProducts, addProduct, updateProduct,
  addToCart, getCart, checkout, listOrders, changeOrderStatus
};