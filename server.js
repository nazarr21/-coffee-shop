const express = require('express');
const session = require('express-session');
const path = require('path');
const DB = require('./db');

const app = express();
app.use(express.json());
app.use(session({
  secret: 'coffee-secret',
  resave: false,
  saveUninitialized: false
}));
app.use(express.static(path.join(__dirname, 'public')));

const wrap = fn => (req, res) => {
  try { fn(req, res); }
  catch (e) { res.status(400).json({ error: e.message }); }
};

const auth = (roles) => (req, res, next) => {
  if (!req.session.user) return res.status(401).json({ error: 'Требуется авторизация' });
  if (roles && !roles.includes(req.session.user.role)) return res.status(403).json({ error: 'Доступ запрещён' });
  next();
};

app.post('/api/login', wrap((req, res) => {
  const { login, password } = req.body;
  const user = DB.loginUser(login, password);
  req.session.user = user;
  res.json({ user });
}));

app.post('/api/logout', (req, res) => { req.session.destroy(() => res.json({ ok: true })); });

app.get('/api/me', (req, res) => res.json({ user: req.session.user || null }));

app.get('/api/products', wrap((req, res) => {
  const { category, search, sort } = req.query;
  res.json(DB.listProducts({ category, search, sort }));
}));

app.post('/api/products', auth(['admin']), wrap((req, res) => {
  const id = DB.addProduct(req.body, req.session.user.id);
  res.json({ id });
}));

app.put('/api/products/:id', auth(['admin']), wrap((req, res) => {
  DB.updateProduct(Number(req.params.id), req.body, req.session.user.id);
  res.json({ ok: true });
}));

app.get('/api/cart', auth(), wrap((req, res) => res.json(DB.getCart(req.session.user.id))));

app.post('/api/cart', auth(), wrap((req, res) => {
  DB.addToCart(req.session.user.id, Number(req.body.product_id), Number(req.body.qty) || 1);
  res.json({ ok: true });
}));

app.post('/api/checkout', auth(), wrap((req, res) => {
  const orderId = DB.checkout(req.session.user.id);
  res.json({ orderId });
}));

app.get('/api/orders', auth(['admin', 'manager']), wrap((req, res) => res.json(DB.listOrders())));

app.post('/api/orders/:id/status', auth(['admin', 'manager']), wrap((req, res) => {
  DB.changeOrderStatus(Number(req.params.id), req.body.status, req.session.user.id);
  res.json({ ok: true });
}));

app.listen(3000, () => console.log('http://localhost:3000'));