// ============ БАЗА ДАННЫХ (IndexedDB) ============
const DB_NAME = 'CoffeeShopDB';
const DB_VERSION = 1;
let db;

function openDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);

        req.onupgradeneeded = (e) => {
            db = e.target.result;
            if (!db.objectStoreNames.contains('products')) {
                const store = db.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
                store.createIndex('category', 'category', { unique: false });
            }
            if (!db.objectStoreNames.contains('orders')) {
                const store = db.createObjectStore('orders', { keyPath: 'id', autoIncrement: true });
            }
        };

        req.onsuccess = (e) => { db = e.target.result; resolve(db); };
        req.onerror = (e) => reject(e.target.error);
    });
}

function dbAdd(storeName, data) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.add(data);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function dbGetAll(storeName) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readonly');
        const store = tx.objectStore(storeName);
        const req = store.getAll();
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function dbClear(storeName) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.clear();
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
    });
}

// ============ НАЧАЛЬНЫЕ ДАННЫЕ ============
const initialProducts = [
    { name: 'Эспрессо', description: 'Крепкий и насыщенный', price: 150, category: 'Кофе', icon: '☕' },
    { name: 'Капучино', description: 'Нежная молочная пенка', price: 220, category: 'Кофе', icon: '☕' },
    { name: 'Латте', description: 'Мягкий вкус с молоком', price: 240, category: 'Кофе', icon: '🥛' },
    { name: 'Американо', description: 'Классический черный кофе', price: 180, category: 'Кофе', icon: '☕' },
    { name: 'Раф', description: 'Сливочный с ванилью', price: 260, category: 'Кофе', icon: '🍦' },
    { name: 'Чай зеленый', description: 'Свежий и бодрящий', price: 140, category: 'Чай', icon: '🍵' },
    { name: 'Чай черный', description: 'С бергамотом', price: 140, category: 'Чай', icon: '🍵' },
    { name: 'Круассан', description: 'Свежая выпечка', price: 120, category: 'Выпечка', icon: '🥐' },
    { name: 'Чизкейк', description: 'Нежный десерт', price: 280, category: 'Выпечка', icon: '🍰' },
    { name: 'Маффин', description: 'С шоколадом', price: 150, category: 'Выпечка', icon: '🧁' }
];

// ============ СОСТОЯНИЕ ============
let products = [];
let cart = JSON.parse(localStorage.getItem('cart') || '[]');
let activeFilter = 'Все';

// ============ УТИЛИТЫ ============
const $ = (sel) => document.querySelector(sel);

function showToast(msg) {
    const t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2000);
}

function saveCart() {
    localStorage.setItem('cart', JSON.stringify(cart));
    updateCartUI();
}

// ============ РЕНДЕР МЕНЮ ============
function renderFilters() {
    const categories = ['Все', ...new Set(products.map(p => p.category))];
    const container = $('#filters');
    container.innerHTML = '';
    categories.forEach(cat => {
        const btn = document.createElement('button');
        btn.className = 'filter-btn' + (cat === activeFilter ? ' active' : '');
        btn.textContent = cat;
        btn.onclick = () => {
            activeFilter = cat;
            renderFilters();
            renderMenu();
        };
        container.appendChild(btn);
    });
}

function renderMenu() {
    const grid = $('#menuGrid');
    grid.innerHTML = '';
    const filtered = activeFilter === 'Все'
        ? products
        : products.filter(p => p.category === activeFilter);

    filtered.forEach(p => {
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <div class="card-img">${p.icon || '☕'}</div>
            <div class="card-body">
                <h3>${p.name}</h3>
                <p>${p.description}</p>
                <div class="card-footer">
                    <span class="price">${p.price} ₽</span>
                    <button class="add-btn" data-id="${p.id}">В корзину</button>
                </div>
            </div>
        `;
        grid.appendChild(card);
    });

    grid.querySelectorAll('.add-btn').forEach(btn => {
        btn.onclick = () => addToCart(Number(btn.dataset.id));
    });
}

// ============ КОРЗИНА ============
function addToCart(productId) {
    const product = products.find(p => p.id === productId);
    if (!product) return;

    const existing = cart.find(i => i.id === productId);
    if (existing) {
        existing.qty++;
    } else {
        cart.push({ id: product.id, name: product.name, price: product.price, qty: 1 });
    }
    saveCart();
    showToast(`«${product.name}» добавлен в корзину`);
}

function updateCartUI() {
    const count = cart.reduce((s, i) => s + i.qty, 0);
    $('#cartCount').textContent = count;

    const container = $('#cartItems');
    container.innerHTML = '';
    if (cart.length === 0) {
        container.innerHTML = '<p style="color:#8d6e63;">Корзина пуста</p>';
    }

    cart.forEach(item => {
        const row = document.createElement('div');
        row.className = 'cart-row';
        row.innerHTML = `
            <div><strong>${item.name}</strong><br><small>${item.price} ₽ × ${item.qty}</small></div>
            <div class="qty-controls">
                <button data-action="minus" data-id="${item.id}">−</button>
                <span>${item.qty}</span>
                <button data-action="plus" data-id="${item.id}">+</button>
                <button data-action="remove" data-id="${item.id}" style="border-color:#c62828;color:#c62828;">✕</button>
            </div>
        `;
        container.appendChild(row);
    });

    container.querySelectorAll('button').forEach(btn => {
        btn.onclick = () => {
            const id = Number(btn.dataset.id);
            const item = cart.find(i => i.id === id);
            if (!item) return;
            if (btn.dataset.action === 'plus') item.qty++;
            if (btn.dataset.action === 'minus') item.qty--;
            if (btn.dataset.action === 'remove') item.qty = 0;
            if (item.qty <= 0) cart = cart.filter(i => i.id !== id);
            saveCart();
        };
    });

    const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
    $('#cartTotal').textContent = total;
}

// ============ ОФОРМЛЕНИЕ ЗАКАЗА ============
async function submitOrder(e) {
    e.preventDefault();
    if (cart.length === 0) return showToast('Корзина пуста');

    const name = $('#customerName').value.trim();
    const phone = $('#customerPhone').value.trim();
    if (!name || !phone) return showToast('Заполните все поля');

    const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
    const order = {
        customer: name,
        phone,
        items: cart.map(i => ({ ...i })),
        total,
        date: new Date().toLocaleString('ru-RU')
    };

    await dbAdd('orders', order);
    cart = [];
    saveCart();
    e.target.reset();
    showToast('Заказ оформлен! Спасибо 🎉');
    renderOrders();
}

// ============ АДМИН-ПАНЕЛЬ ============
async function renderOrders() {
    const orders = await dbGetAll('orders');
    const container = $('#ordersList');
    container.innerHTML = '';

    if (orders.length === 0) {
        container.innerHTML = '<p style="color:#8d6e63;">Заказов пока нет</p>';
        return;
    }

    orders.reverse().forEach(o => {
        const card = document.createElement('div');
        card.className = 'order-card';
        card.innerHTML = `
            <h4>Заказ #${o.id} — ${o.customer}</h4>
            <small>${o.phone} · ${o.date}</small>
            <p style="margin-top:8px;">${o.items.map(i => `${i.name} ×${i.qty}`).join(', ')}</p>
            <p style="margin-top:6px;"><strong>Сумма: ${o.total} ₽</strong></p>
        `;
        container.appendChild(card);
    });
}

// ============ ИНИЦИАЛИЗАЦИЯ ============
async function init() {
    await openDB();

    let stored = await dbGetAll('products');
    if (stored.length === 0) {
        for (const p of initialProducts) {
            await dbAdd('products', p);
        }
        stored = await dbGetAll('products');
    }
    products = stored;

    renderFilters();
    renderMenu();
    updateCartUI();
    renderOrders();

    $('#orderForm').addEventListener('submit', submitOrder);
    $('#cartIcon').addEventListener('click', () => {
        document.getElementById('order').scrollIntoView({ behavior: 'smooth' });
    });
}

init().catch(err => console.error('Ошибка инициализации:', err));