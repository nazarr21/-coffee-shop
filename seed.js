const { db, createUser, addProduct } = require('./db');

// демо-пользователи (пароли хэшируются bcrypt)
const existing = db.prepare('SELECT login FROM users').all().map(r => r.login);
if (!existing.includes('admin'))   createUser({ login: 'admin',   password: 'admin123',   full_name: 'Администратор', role: 'admin' });
if (!existing.includes('manager')) createUser({ login: 'manager', password: 'manager123', full_name: 'Менеджер',      role: 'manager' });
if (!existing.includes('user'))    createUser({ login: 'user',    password: 'user123',    full_name: 'Иван Покупатель', phone: '+79000000003', role: 'customer' });

// товары, если ещё нет
const count = db.prepare('SELECT COUNT(*) c FROM products').get().c;
if (count === 0) {
  const items = [
    ['Эспрессо','Крепкий и насыщенный',150,'Кофе','☕',100],
    ['Капучино','Нежная молочная пенка',220,'Кофе','☕',100],
    ['Латте','Мягкий вкус с молоком',240,'Кофе','🥛',100],
    ['Американо','Классический черный кофе',180,'Кофе','☕',100],
    ['Раф','Сливочный с ванилью',260,'Кофе','🍦',50],
    ['Чай зеленый','Свежий и бодрящий',140,'Чай','🍵',80],
    ['Чай черный','С бергамотом',140,'Чай','🍵',80],
    ['Круассан','Свежая выпечка',120,'Выпечка','🥐',40],
    ['Чизкейк','Нежный десерт',280,'Выпечка','🍰',20],
    ['Маффин','С шоколадом',150,'Выпечка','🧁',30]
  ];
  const admin = db.prepare("SELECT id FROM users WHERE login='admin'").get().id;
  for (const [name, description, price, category, icon, stock] of items) {
    addProduct({ name, description, price, category, icon, stock }, admin);
  }
}
console.log('✔ seed done');