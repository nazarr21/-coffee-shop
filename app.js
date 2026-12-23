// ============ БАЗА ДАННЫХ (IndexedDB по реляционной схеме) ============
const DB_NAME = 'CoffeeShopDB_v2';
const DB_VERSION = 1;
let db;
let currentUser = null;

function openDB() {
    return new Promise((resolve, reject) => {
        const req = indexedDB.open(DB_NAME, DB_VERSION);

        req.onupgradeneeded = (e) => {
            db = e.target.result;

            if (!db.objectStoreNames.contains('roles')) {
                const s = db.createObjectStore('roles', { keyPath: 'id', autoIncrement: true });
                s.createIndex('name', 'name', { unique: true });
            }
            if (!db.objectStoreNames.contains('users')) {
                const s = db.createObjectStore('users', { keyPath: 'id', autoIncrement: true });
                s.createIndex('login', 'login', { unique: true });
                s.createIndex('role_id', 'role_id', { unique: false });
            }
            if (!db.objectStoreNames.contains('categories')) {
                const s = db.createObjectStore('categories', { keyPath: 'id', autoIncrement: true });
                s.createIndex('name', 'name', { unique: true });
            }
            if (!db.objectStoreNames.contains('products')) {
                const s = db.createObjectStore('products', { keyPath: 'id', autoIncrement: true });
                s.createIndex('category_id', 'category_id', { unique: false });
            }
            if (!db.objectStoreNames.contains('order_statuses')) {
                const s = db.createObjectStore('order_statuses', { keyPath: 'id', autoIncrement: true });
                s.createIndex('name', 'name', { unique: true });
            }
            if (!db.objectStoreNames.contains('orders')) {
                const s = db.createObjectStore('orders', { keyPath: 'id', autoIncrement: true });
                s.createIndex('user_id', 'user_id', { unique: false });
            }
            if (!db.objectStoreNames.contains('order_items')) {
                const s = db.createObjectStore('order_items', { keyPath: 'id', autoIncrement: true });
                s.createIndex('order_id', 'order_id', { unique: false });
            }
            if (!db.objectStoreNames.contains('cart_items')) {
                const s = db.createObjectStore('cart_items', { keyPath: 'id', autoIncrement: true });
                s.createIndex('user_id', 'user_id', { unique: false });
            }
            if (!db.objectStoreNames.contains('audit_log')) {
                db.createObjectStore('audit_log', { keyPath: 'id', autoIncrement: true });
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

function dbPut(storeName, data) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.put(data);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
    });
}

function dbDelete(storeName, id) {
    return new Promise((resolve, reject) => {
        const tx = db.transaction(storeName, 'readwrite');
        const store = tx.objectStore(storeName);
        const req = store.delete(id);
        req.onsuccess = () => resolve();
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

async function hashPassword(password) {
    const data = new TextEncoder().encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(hashBuffer))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

async function logAudit(userId, action, entity, entityId = null) {
    await dbAdd('audit_log', {
        user_id: userId,
        action,
        entity,
        entity_id: entityId,
        ts: new Date().toLocaleString('ru-RU')
    });
}

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

// ============ НАЧАЛЬНЫЕ ДАННЫЕ ============
const initialProducts = [
    { name: 'Эспрессо', description: 'Крепкий и насыщенный', price: 150, category: 'Кофе', icon: '☕', stock: 50, is_active: 1 },
    { name: 'Капучино', description: 'Нежная молочная пенка', price: 220, category: 'Кофе', icon: '☕', stock: 50, is_active: 1 },
    { name: 'Латте', description: 'Мягкий вкус с молоком', price: 240, category: 'Кофе', icon: '🥛', stock: 50, is_active: 1 },
    { name: 'Американо', description: 'Классический черный кофе', price: 180, category: 'Кофе', icon: '☕', stock: 50, is_active: 1 },
    { name: 'Раф', description: 'Сливочный с ванилью', price: 260, category: 'Кофе', icon: '🍦', stock: 50, is_active: 1 },
    { name: 'Чай зеленый', description: 'Свежий и бодрящий', price: 140, category: 'Чай', icon: '🍵', stock: 50, is_active: 1 },
    { name: 'Чай черный', description: 'С бергамотом', price: 140, category: 'Чай', icon: '🍵', stock: 50, is_active: 1 },
    { name: 'Круассан', description: 'Свежая выпечка', price: 120, category: 'Выпечка', icon: '🥐', stock: 30, is_active: 1 },
    { name: 'Чизкейк', description: 'Нежный десерт', price: 280, category: 'Выпечка', icon: '🍰', stock: 20, is_active: 1 },
    { name: 'Маффин', description: 'С шоколадом', price: 150, category: 'Выпечка', icon: '🧁', stock: 25, is_active: 1 }
];

let products = [];
let cart = [];
let activeFilter = 'Все';

async function reloadProductsCache() {
    const categories = await dbGetAll('categories');
    const storedProducts = await dbGetAll('products');
    products = storedProducts.map(p => {
        const cat = categories.find(c => c.id === p.category_id);
        return { ...p, category: cat ? cat.name : 'Прочее' };
    });
}

async function seedDatabase() {
    let roles = await dbGetAll('roles');
    if (roles.length === 0) {
        for (const name of ['admin', 'manager', 'customer']) {
            await dbAdd('roles', { name });
        }
        roles = await dbGetAll('roles');
    }

    let statuses = await dbGetAll('order_statuses');
    if (statuses.length === 0) {
        for (const name of ['new', 'accepted', 'preparing', 'done', 'cancelled']) {
            await dbAdd('order_statuses', { name });
        }
    }

    let categories = await dbGetAll('categories');
    if (categories.length === 0) {
        for (const name of ['Кофе', 'Чай', 'Выпечка']) {
            await dbAdd('categories', { name });
        }
        categories = await dbGetAll('categories');
    }

    const users = await dbGetAll('users');
    if (!users.some(u => u.login === 'admin')) {
        const adminRole = roles.find(r => r.name === 'admin');
        const password_hash = await hashPassword('admin123');
        await dbAdd('users', {
            login: 'admin',
            password_hash,
            full_name: 'Главный Администратор',
            phone: '+7 (000) 000-00-00',
            role_id: adminRole.id
        });
    }

    const storedProducts = await dbGetAll('products');
    if (storedProducts.length === 0) {
        for (const p of initialProducts) {
            const cat = categories.find(c => c.name === p.category);
            await dbAdd('products', {
                name: p.name,
                description: p.description,
                price: p.price,
                category_id: cat ? cat.id : 1,
                icon: p.icon,
                stock: p.stock,
                is_active: p.is_active
            });
        }
    }

    await reloadProductsCache();
}

// ============ УТИЛИТЫ ============
const $ = (sel) => document.querySelector(sel);

function showToast(msg) {
    const t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    setTimeout(() => t.classList.remove('show'), 2200);
}

// ============ КОРЗИНА В БД (cart_items) ============
async function loadUserCart() {
    if (!currentUser) {
        cart = [];
        updateCartUI();
        return;
    }
    const allCartItems = await dbGetAll('cart_items');
    const userItems = allCartItems.filter(item => item.user_id === currentUser.id);

    cart = userItems.map(ci => {
        const prod = products.find(p => p.id === ci.product_id);
        return {
            cartItemId: ci.id,
            id: ci.product_id,
            name: prod ? prod.name : 'Товар',
            price: prod ? prod.price : 0,
            qty: ci.qty
        };
    }).filter(i => products.some(p => p.id === i.id));
    updateCartUI();
}

async function syncCartItemToDB(productId, qty) {
    if (!currentUser) return;
    const allCartItems = await dbGetAll('cart_items');
    const existing = allCartItems.find(
        ci => ci.user_id === currentUser.id && ci.product_id === productId
    );

    if (qty <= 0) {
        if (existing) await dbDelete('cart_items', existing.id);
    } else if (existing) {
        await dbPut('cart_items', { ...existing, qty });
    } else {
        await dbAdd('cart_items', { user_id: currentUser.id, product_id: productId, qty });
    }
    await loadUserCart();
}

// ============ АВТОРИЗАЦИЯ И РЕГИСТРАЦИЯ ============
function openAuthModal() {
    const modal = $('#authModal');
    if (!modal) return;
    modal.style.display = 'flex';
    $('#userLoginForm')?.reset();
    $('#userRegisterForm')?.reset();
    $('#adminLoginForm')?.reset();
}

async function enterPanel(user, roleName) {
    currentUser = { ...user, roleName };
    const isAdmin = roleName === 'admin';

    const authModal = $('#authModal');
    if (authModal) authModal.style.display = 'none';

    if ($('#userView')) $('#userView').style.display = isAdmin ? 'none' : 'block';
    if ($('#userNav')) $('#userNav').style.display = isAdmin ? 'none' : 'block';
    if ($('#cartIcon')) $('#cartIcon').style.display = isAdmin ? 'none' : 'block';

    if ($('#adminView')) $('#adminView').style.display = isAdmin ? 'block' : 'none';
    if ($('#adminNav')) $('#adminNav').style.display = isAdmin ? 'block' : 'none';

    if ($('#currentUserBadge')) {
        $('#currentUserBadge').textContent = `${user.full_name} (${user.login})`;
    }

    if (isAdmin) {
        await renderUsersAdmin();
        await renderProductsAdmin();
        await renderOrdersAdmin();
        await renderCartsAdmin();
        await renderAuditAdmin();
    } else {
        if ($('#customerName')) $('#customerName').value = user.full_name || '';
        if ($('#customerPhone')) $('#customerPhone').value = user.phone || '';
        renderFilters();
        renderMenu();
        await loadUserCart();
    }
}

function setupAuthHandlers() {
    openAuthModal();

    document.querySelectorAll('.auth-tab').forEach(tab => {
        tab.addEventListener('click', () => {
            document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
            tab.classList.add('active');

            const target = tab.dataset.tab;
            if ($('#userLoginForm')) $('#userLoginForm').style.display = target === 'userLogin' ? 'flex' : 'none';
            if ($('#userRegisterForm')) $('#userRegisterForm').style.display = target === 'userRegister' ? 'flex' : 'none';
            if ($('#adminLoginForm')) $('#adminLoginForm').style.display = target === 'adminLogin' ? 'flex' : 'none';
        });
    });

    // 1. Вход покупателя
    $('#userLoginForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const login = $('#loginUser').value.trim();
        const pass = $('#passUser').value;

        const users = await dbGetAll('users');
        const roles = await dbGetAll('roles');
        const customerRole = roles.find(r => r.name === 'customer');
        const hash = await hashPassword(pass);

        const user = users.find(u => u.login === login && u.password_hash === hash);
        if (!user || !customerRole || user.role_id !== customerRole.id) {
            return showToast('Неверный логин или пароль покупателя');
        }

        await logAudit(user.id, 'login', 'users', user.id);
        await enterPanel(user, 'customer');
        showToast(`Добро пожаловать, ${user.full_name}!`);
    });

    // 2. Регистрация нового покупателя
    $('#userRegisterForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const login = $('#regLogin').value.trim();
        const pass = $('#regPass').value;
        const full_name = $('#regFullName').value.trim();
        const phone = $('#regPhone').value.trim();

        if (!login || !pass || !full_name) {
            return showToast('Заполните обязательные поля');
        }

        const users = await dbGetAll('users');
        if (users.some(u => u.login.toLowerCase() === login.toLowerCase())) {
            return showToast('Этот логин уже занят');
        }

        const roles = await dbGetAll('roles');
        const customerRole = roles.find(r => r.name === 'customer');
        const password_hash = await hashPassword(pass);

        const newUser = {
            login,
            password_hash,
            full_name,
            phone,
            role_id: customerRole.id
        };

        const newId = await dbAdd('users', newUser);
        newUser.id = newId;

        await logAudit(newId, 'register', 'users', newId);
        await enterPanel(newUser, 'customer');
        showToast('Регистрация успешна! Вы вошли в систему 🎉');
    });

    // 3. Вход администратора
    $('#adminLoginForm')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const login = $('#loginAdmin').value.trim();
        const pass = $('#passAdmin').value;

        const users = await dbGetAll('users');
        const roles = await dbGetAll('roles');
        const adminRole = roles.find(r => r.name === 'admin');
        const hash = await hashPassword(pass);

        const user = users.find(u => u.login === login && u.password_hash === hash);
        if (!user || !adminRole || user.role_id !== adminRole.id) {
            return showToast('Ошибка входа: неверные данные администратора');
        }

        await logAudit(user.id, 'admin_login', 'users', user.id);
        await enterPanel(user, 'admin');
        showToast('Вход в панель администратора выполнен');
    });

    // Кнопка выхода
    $('#logoutBtn')?.addEventListener('click', () => {
        currentUser = null;
        cart = [];
        if ($('#userView')) $('#userView').style.display = 'none';
        if ($('#adminView')) $('#adminView').style.display = 'none';
        if ($('#userNav')) $('#userNav').style.display = 'none';
        if ($('#adminNav')) $('#adminNav').style.display = 'none';
        if ($('#cartIcon')) $('#cartIcon').style.display = 'none';
        if ($('#currentUserBadge')) $('#currentUserBadge').textContent = '';
        openAuthModal();
    });
}

// ============ РЕНДЕР МЕНЮ ============
function renderFilters() {
    const container = $('#filters');
    if (!container) return;

    const activeProducts = products.filter(p => p.is_active === 1);
    const categories = ['Все', ...new Set(activeProducts.map(p => p.category))];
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
    if (!grid) return;

    grid.innerHTML = '';
    const activeProducts = products.filter(p => p.is_active === 1);
    const filtered = activeFilter === 'Все'
        ? activeProducts
        : activeProducts.filter(p => p.category === activeFilter);

    filtered.forEach(p => {
        const card = document.createElement('div');
        card.className = 'card';
        card.innerHTML = `
            <div class="card-img">${escapeHtml(p.icon || '☕')}</div>
            <div class="card-body">
                <h3>${escapeHtml(p.name)}</h3>
                <p>${escapeHtml(p.description || '')}</p>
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
async function addToCart(productId) {
    if (!currentUser) return showToast('Необходимо войти в систему');
    const product = products.find(p => p.id === productId);
    if (!product) return;

    const existing = cart.find(i => i.id === productId);
    const newQty = existing ? existing.qty + 1 : 1;

    await syncCartItemToDB(productId, newQty);
    showToast(`«${product.name}» добавлен в корзину`);
}

function updateCartUI() {
    const count = cart.reduce((s, i) => s + i.qty, 0);
    if ($('#cartCount')) $('#cartCount').textContent = count;

    const container = $('#cartItems');
    if (!container) return;

    container.innerHTML = '';
    if (cart.length === 0) {
        container.innerHTML = '<p style="color:#8d6e63;">Корзина пуста</p>';
    }

    cart.forEach(item => {
        const row = document.createElement('div');
        row.className = 'cart-row';
        row.innerHTML = `
            <div><strong>${escapeHtml(item.name)}</strong><br><small>${item.price} ₽ × ${item.qty}</small></div>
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
        btn.onclick = async () => {
            const id = Number(btn.dataset.id);
            const item = cart.find(i => i.id === id);
            if (!item) return;

            let nextQty = item.qty;
            if (btn.dataset.action === 'plus') nextQty++;
            if (btn.dataset.action === 'minus') nextQty--;
            if (btn.dataset.action === 'remove') nextQty = 0;

            await syncCartItemToDB(id, nextQty);
        };
    });

    const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
    if ($('#cartTotal')) $('#cartTotal').textContent = total;
}

// ============ ОФОРМЛЕНИЕ ЗАКАЗА ============
async function submitOrder(e) {
    e.preventDefault();
    if (!currentUser) return showToast('Необходимо войти в систему');
    if (cart.length === 0) return showToast('Корзина пуста');

    const name = $('#customerName').value.trim();
    const phone = $('#customerPhone').value.trim();
    if (!name || !phone) return showToast('Заполните все поля');

    if (currentUser.phone !== phone || currentUser.full_name !== name) {
        currentUser.phone = phone;
        currentUser.full_name = name;
        const userRecord = {
            id: currentUser.id,
            login: currentUser.login,
            password_hash: currentUser.password_hash,
            full_name: currentUser.full_name,
            phone: currentUser.phone,
            role_id: currentUser.role_id
        };
        await dbPut('users', userRecord);
    }

    const statuses = await dbGetAll('order_statuses');
    const newStatus = statuses.find(s => s.name === 'new');
    const total = cart.reduce((s, i) => s + i.price * i.qty, 0);

    const orderId = await dbAdd('orders', {
        user_id: currentUser.id,
        status_id: newStatus ? newStatus.id : 1,
        created_at: new Date().toLocaleString('ru-RU'),
        total
    });

    for (const item of cart) {
        await dbAdd('order_items', {
            order_id: orderId,
            product_id: item.id,
            qty: item.qty,
            price: item.price
        });
    }

    const allCartItems = await dbGetAll('cart_items');
    for (const ci of allCartItems.filter(c => c.user_id === currentUser.id)) {
        await dbDelete('cart_items', ci.id);
    }

    await logAudit(currentUser.id, 'create_order', 'orders', orderId);
    await loadUserCart();
    showToast('Заказ оформлен! Спасибо 🎉');
}

// ============ УНИВЕРСАЛЬНОЕ МОДАЛЬНОЕ ОКНО АДМИНА ============
function openAdminModal(title, fieldsHtml, onSubmit) {
    const modal = $('#adminEditModal');
    const form = $('#adminModalForm');
    if (!modal || !form) return;
    $('#adminModalTitle').textContent = title;

    form.innerHTML = `
        ${fieldsHtml}
        <div style="display:flex; gap:10px; margin-top:10px;">
            <button type="submit" class="role-btn" style="flex:1;">Сохранить</button>
            <button type="button" id="closeAdminModalBtn" class="role-btn secondary" style="flex:1;">Отмена</button>
        </div>
    `;

    modal.style.display = 'flex';
    $('#closeAdminModalBtn').onclick = () => { modal.style.display = 'none'; };

    form.onsubmit = async (e) => {
        e.preventDefault();
        try {
            const result = await onSubmit(new FormData(form));
            if (result === false) return;
            modal.style.display = 'none';
        } catch (err) {
            console.error('Ошибка сохранения:', err);
            showToast('Ошибка сохранения: ' + (err && err.message ? err.message : err));
        }
    };
}

// ============ ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК АДМИН-ПАНЕЛИ ============
function switchAdminTab(tabId) {
    document.querySelectorAll('.admin-panel-tab').forEach(sec => {
        sec.style.display = sec.id === tabId ? 'block' : 'none';
    });
    document.querySelectorAll('.admin-tab-btn, .admin-nav-link').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.adminTab === tabId);
    });
}

// ============ 1. АДМИН: ПОЛЬЗОВАТЕЛИ ============
async function renderUsersAdmin() {
    const container = $('#usersList');
    if (!container) return;

    const users = await dbGetAll('users');
    const roles = await dbGetAll('roles');
    container.innerHTML = '';

    if (users.length === 0) {
        container.innerHTML = '<p style="color:#8d6e63;">Пользователей пока нет</p>';
        return;
    }

    users.forEach(u => {
        const role = roles.find(r => r.id === u.role_id);
        const card = document.createElement('div');
        card.className = 'user-card';
        card.innerHTML = `
            <div>
                <h4>${escapeHtml(u.full_name)}</h4>
                <p><strong>Логин:</strong> ${escapeHtml(u.login)}</p>
                <p><strong>Телефон:</strong> ${escapeHtml(u.phone || 'не указан')}</p>
                <p><strong>Хеш пароля:</strong> <small>${escapeHtml((u.password_hash || '').slice(0, 14))}...</small></p>
                <span class="user-role-tag">ID #${u.id} · ${role ? escapeHtml(role.name) : 'customer'}</span>
            </div>
            <div class="card-actions-row">
                <button class="edit-btn" data-edit-user="${u.id}">✏️ Изменить</button>
                <button class="danger-btn" data-del-user="${u.id}">🗑 Удалить</button>
            </div>
        `;
        container.appendChild(card);
    });

    container.querySelectorAll('[data-edit-user]').forEach(btn => {
        btn.onclick = () => openUserEditor(Number(btn.dataset.editUser));
    });

    container.querySelectorAll('[data-del-user]').forEach(btn => {
        btn.onclick = async () => {
            const id = Number(btn.dataset.delUser);
            if (currentUser && id === currentUser.id) return showToast('Нельзя удалить текущего админа');
            await dbDelete('users', id);
            await logAudit(currentUser.id, 'delete_user', 'users', id);
            await renderUsersAdmin();
            showToast('Пользователь удален');
        };
    });
}

async function openUserEditor(userId = null) {
    const users = await dbGetAll('users');
    const roles = await dbGetAll('roles');
    const user = userId ? users.find(u => u.id === userId) : null;

    const roleOptions = roles.map(r =>
        `<option value="${r.id}" ${user && user.role_id === r.id ? 'selected' : ''}>${escapeHtml(r.name)}</option>`
    ).join('');

    openAdminModal(
        user ? `Редактировать пользователя #${user.id}` : 'Новый пользователь',
        `
            <label>ФИО / Имя</label>
            <input name="full_name" value="${escapeHtml(user ? user.full_name : '')}" required>
            <label>Логин</label>
            <input name="login" value="${escapeHtml(user ? user.login : '')}" required>
            <label>Телефон</label>
            <input name="phone" value="${escapeHtml(user ? (user.phone || '') : '')}">
            <label>Роль</label>
            <select name="role_id">${roleOptions}</select>
            <label>${user ? 'Новый пароль (оставьте пустым, чтобы не менять)' : 'Пароль'}</label>
            <input type="password" name="password" ${user ? '' : 'required'} placeholder="Введите пароль">
        `,
        async (fd) => {
            const login = fd.get('login').trim();
            const full_name = fd.get('full_name').trim();
            const phone = fd.get('phone').trim();
            const role_id = Number(fd.get('role_id'));
            const newPass = fd.get('password');

            if (!login || !full_name) {
                showToast('Заполните логин и имя');
                return false;
            }

            if (users.some(u => u.login.toLowerCase() === login.toLowerCase() && u.id !== userId)) {
                showToast('Такой логин уже существует');
                return false;
            }

            if (user) {
                const updated = {
                    ...user,
                    login,
                    full_name,
                    phone,
                    role_id,
                    password_hash: newPass ? await hashPassword(newPass) : user.password_hash
                };
                await dbPut('users', updated);
                await logAudit(currentUser.id, 'update_user', 'users', user.id);
                showToast('Данные пользователя обновлены');
            } else {
                const newId = await dbAdd('users', {
                    login,
                    full_name,
                    phone,
                    role_id,
                    password_hash: await hashPassword(newPass)
                });
                await logAudit(currentUser.id, 'create_user', 'users', newId);
                showToast('Пользователь создан');
            }
            await renderUsersAdmin();
            return true;
        }
    );
}

// ============ 2. АДМИН: ТОВАРЫ И КАТЕГОРИИ ============
async function renderProductsAdmin() {
    const container = $('#adminProductsList');
    if (!container) return;

    await reloadProductsCache();
    container.innerHTML = '';

    products.forEach(p => {
        const card = document.createElement('div');
        card.className = 'card';
        card.style.opacity = p.is_active ? '1' : '0.6';
        card.innerHTML = `
            <div class="card-img">${escapeHtml(p.icon || '☕')}</div>
            <div class="card-body">
                <h3>${escapeHtml(p.name)} ${p.is_active ? '' : '(Скрыт)'}</h3>
                <p>${escapeHtml(p.description || '')}</p>
                <p><small>Категория: <strong>${escapeHtml(p.category)}</strong> · Остаток: <strong>${p.stock} шт.</strong></small></p>
                <div class="card-footer">
                    <span class="price">${p.price} ₽</span>
                </div>
                <div class="card-actions-row">
                    <button class="edit-btn" data-edit-prod="${p.id}">✏️ Изменить</button>
                    <button class="danger-btn" data-del-prod="${p.id}">🗑 Удалить</button>
                </div>
            </div>
        `;
        container.appendChild(card);
    });

    container.querySelectorAll('[data-edit-prod]').forEach(btn => {
        btn.onclick = () => openProductEditor(Number(btn.dataset.editProd));
    });

    container.querySelectorAll('[data-del-prod]').forEach(btn => {
        btn.onclick = async () => {
            const id = Number(btn.dataset.delProd);
            await dbDelete('products', id);
            const allCi = await dbGetAll('cart_items');
            for (const ci of allCi.filter(c => c.product_id === id)) {
                await dbDelete('cart_items', ci.id);
            }
            await logAudit(currentUser.id, 'delete_product', 'products', id);
            await renderProductsAdmin();
            if (currentUser) await loadUserCart();
            showToast('Товар удален');
        };
    });
}

async function openProductEditor(productId = null) {
    const categories = await dbGetAll('categories');
    const prod = productId ? products.find(p => p.id === productId) : null;

    const catOptions = categories.map(c =>
        `<option value="${c.id}" ${prod && prod.category_id === c.id ? 'selected' : ''}>${escapeHtml(c.name)}</option>`
    ).join('');

    openAdminModal(
        prod ? `Редактировать товар #${prod.id}` : 'Новый товар в меню',
        `
            <label>Название</label>
            <input name="name" value="${escapeHtml(prod ? prod.name : '')}" required>
            <label>Описание</label>
            <input name="description" value="${escapeHtml(prod ? (prod.description || '') : '')}">
            <label>Цена (₽)</label>
            <input type="number" step="0.01" min="0" name="price" value="${prod ? prod.price : 150}" required>
            <label>Категория</label>
            <select name="category_id">${catOptions}</select>
            <label>Иконка (эмодзи)</label>
            <input name="icon" value="${escapeHtml(prod ? (prod.icon || '☕') : '☕')}">
            <label>Остаток на складе (шт.)</label>
            <input type="number" min="0" name="stock" value="${prod ? prod.stock : 50}" required>
            <label>Статус в меню</label>
            <select name="is_active">
                <option value="1" ${!prod || prod.is_active === 1 ? 'selected' : ''}>Активен (показывать)</option>
                <option value="0" ${prod && prod.is_active === 0 ? 'selected' : ''}>Скрыт</option>
            </select>
        `,
        async (fd) => {
            const record = {
                name: fd.get('name').trim(),
                description: fd.get('description').trim(),
                price: Number(fd.get('price')),
                category_id: Number(fd.get('category_id')),
                icon: fd.get('icon').trim() || '☕',
                stock: Number(fd.get('stock')),
                is_active: Number(fd.get('is_active'))
            };

            if (!record.name) {
                showToast('Введите название товара');
                return false;
            }
            if (isNaN(record.price) || record.price < 0) {
                showToast('Некорректная цена');
                return false;
            }

            if (prod) {
                await dbPut('products', { ...record, id: prod.id });
                await logAudit(currentUser.id, 'update_product', 'products', prod.id);
                showToast('Товар обновлен');
            } else {
                const newId = await dbAdd('products', record);
                await logAudit(currentUser.id, 'create_product', 'products', newId);
                showToast('Товар добавлен в меню');
            }
            await renderProductsAdmin();
            await renderMenu();
            return true;
        }
    );
}

// ============ 3. АДМИН: ЗАКАЗЫ ============
async function renderOrdersAdmin() {
    const container = $('#ordersList');
    if (!container) return;

    const orders = await dbGetAll('orders');
    const orderItems = await dbGetAll('order_items');
    const users = await dbGetAll('users');
    const statuses = await dbGetAll('order_statuses');
    container.innerHTML = '';

    if (orders.length === 0) {
        container.innerHTML = '<p style="color:#8d6e63;">Заказов пока нет</p>';
        return;
    }

    orders.slice().reverse().forEach(o => {
        const user = users.find(u => u.id === o.user_id);
        const items = orderItems.filter(oi => oi.order_id === o.id);

        const statusOptions = statuses.map(st =>
            `<option value="${st.id}" ${st.id === o.status_id ? 'selected' : ''}>${escapeHtml(st.name)}</option>`
        ).join('');

        const itemsHtml = items.map(oi => {
            const prod = products.find(p => p.id === oi.product_id);
            return `
                <div style="display:flex; justify-content:space-between; align-items:center; padding:4px 0; border-bottom:1px dashed #eee;">
                    <span>${escapeHtml(prod ? prod.name : 'Товар')} (${oi.price} ₽ × ${oi.qty} шт.)</span>
                    <div style="display:flex; gap:4px;">
                        <button class="edit-btn" style="padding:2px 8px;" data-oi-edit="${oi.id}">✏️</button>
                        <button class="danger-btn" style="padding:2px 8px;" data-oi-del="${oi.id}">✕</button>
                    </div>
                </div>
            `;
        }).join('');

        const card = document.createElement('div');
        card.className = 'order-card';
        card.innerHTML = `
            <h4>Заказ #${o.id} — ${escapeHtml(user ? user.full_name : 'Неизвестный')} (${escapeHtml(user ? user.login : '')})</h4>
            <small>Телефон: ${escapeHtml((user && user.phone) || 'не указан')} · Дата: ${escapeHtml(o.created_at)}</small>
            <div style="margin:10px 0;">${itemsHtml || '<small>Позиций нет</small>'}</div>
            <p><strong>Итоговая сумма: ${o.total} ₽</strong></p>
            <div class="order-edit-bar">
                <label style="font-size:13px; font-weight:600;">Статус:</label>
                <select data-order-status="${o.id}">${statusOptions}</select>
                <button class="edit-btn" data-order-add-item="${o.id}">+ Позиция</button>
                <button class="edit-btn" data-order-edit="${o.id}">✏️ Сумма/Дата</button>
                <button class="danger-btn" data-order-del="${o.id}">🗑 Удалить заказ</button>
            </div>
        `;
        container.appendChild(card);
    });

    container.querySelectorAll('[data-order-status]').forEach(sel => {
        sel.onchange = async () => {
            const orderId = Number(sel.dataset.orderStatus);
            const ordersAll = await dbGetAll('orders');
            const order = ordersAll.find(x => x.id === orderId);
            if (!order) return;
            order.status_id = Number(sel.value);
            await dbPut('orders', order);
            await logAudit(currentUser.id, 'update_order_status', 'orders', orderId);
            showToast(`Статус заказа #${orderId} обновлен`);
        };
    });

    container.querySelectorAll('[data-order-add-item]').forEach(btn => {
        btn.onclick = () => {
            const orderId = Number(btn.dataset.orderAddItem);
            const prodOpts = products.map(p => `<option value="${p.id}">${escapeHtml(p.name)} (${p.price} ₽)</option>`).join('');
            openAdminModal(
                `Добавить позицию в заказ #${orderId}`,
                `
                    <label>Товар</label>
                    <select name="product_id">${prodOpts}</select>
                    <label>Количество</label>
                    <input type="number" min="1" name="qty" value="1" required>
                `,
                async (fd) => {
                    const product_id = Number(fd.get('product_id'));
                    const qty = Number(fd.get('qty'));
                    if (!qty || qty < 1) { showToast('Некорректное количество'); return false; }
                    const prod = products.find(p => p.id === product_id);
                    await dbAdd('order_items', { order_id: orderId, product_id, qty, price: prod ? prod.price : 0 });
                    await recalculateOrderTotal(orderId);
                    await logAudit(currentUser.id, 'add_order_item', 'orders', orderId);
                    await renderOrdersAdmin();
                    showToast('Позиция добавлена в заказ');
                    return true;
                }
            );
        };
    });

    container.querySelectorAll('[data-oi-edit]').forEach(btn => {
        btn.onclick = async () => {
            const oiId = Number(btn.dataset.oiEdit);
            const allOi = await dbGetAll('order_items');
            const oi = allOi.find(x => x.id === oiId);
            if (!oi) return;
            openAdminModal(
                'Редактировать позицию заказа',
                `
                    <label>Количество</label>
                    <input type="number" min="1" name="qty" value="${oi.qty}" required>
                    <label>Цена за ед. (₽)</label>
                    <input type="number" step="0.01" min="0" name="price" value="${oi.price}" required>
                `,
                async (fd) => {
                    const qty = Number(fd.get('qty'));
                    const price = Number(fd.get('price'));
                    if (!qty || qty < 1) { showToast('Некорректное количество'); return false; }
                    if (isNaN(price) || price < 0) { showToast('Некорректная цена'); return false; }
                    oi.qty = qty;
                    oi.price = price;
                    await dbPut('order_items', oi);
                    await recalculateOrderTotal(oi.order_id);
                    await renderOrdersAdmin();
                    showToast('Позиция заказа обновлена');
                    return true;
                }
            );
        };
    });

    container.querySelectorAll('[data-oi-del]').forEach(btn => {
        btn.onclick = async () => {
            const oiId = Number(btn.dataset.oiDel);
            const allOi = await dbGetAll('order_items');
            const oi = allOi.find(x => x.id === oiId);
            if (!oi) return;
            await dbDelete('order_items', oiId);
            await recalculateOrderTotal(oi.order_id);
            await renderOrdersAdmin();
            showToast('Позиция удалена из заказа');
        };
    });

    container.querySelectorAll('[data-order-edit]').forEach(btn => {
        btn.onclick = async () => {
            const orderId = Number(btn.dataset.orderEdit);
            const ordersAll = await dbGetAll('orders');
            const order = ordersAll.find(x => x.id === orderId);
            if (!order) return;
            const usersAll = await dbGetAll('users');
            const userOpts = usersAll.map(u =>
                `<option value="${u.id}" ${u.id === order.user_id ? 'selected' : ''}>${escapeHtml(u.full_name)} (${escapeHtml(u.login)})</option>`
            ).join('');

            openAdminModal(
                `Редактировать заказ #${orderId}`,
                `
                    <label>Клиент</label>
                    <select name="user_id">${userOpts}</select>
                    <label>Дата и время</label>
                    <input name="created_at" value="${escapeHtml(order.created_at)}" required>
                    <label>Сумма (₽)</label>
                    <input type="number" step="0.01" min="0" name="total" value="${order.total}" required>
                `,
                async (fd) => {
                    const total = Number(fd.get('total'));
                    if (isNaN(total) || total < 0) { showToast('Некорректная сумма'); return false; }
                    order.user_id = Number(fd.get('user_id'));
                    order.created_at = fd.get('created_at').trim();
                    order.total = total;
                    await dbPut('orders', order);
                    await logAudit(currentUser.id, 'update_order', 'orders', orderId);
                    await renderOrdersAdmin();
                    showToast('Заказ обновлен');
                    return true;
                }
            );
        };
    });

    container.querySelectorAll('[data-order-del]').forEach(btn => {
        btn.onclick = async () => {
            const orderId = Number(btn.dataset.orderDel);
            const allOi = await dbGetAll('order_items');
            for (const oi of allOi.filter(x => x.order_id === orderId)) {
                await dbDelete('order_items', oi.id);
            }
            await dbDelete('orders', orderId);
            await logAudit(currentUser.id, 'delete_order', 'orders', orderId);
            await renderOrdersAdmin();
            showToast(`Заказ #${orderId} удален`);
        };
    });
}

async function recalculateOrderTotal(orderId) {
    const ordersAll = await dbGetAll('orders');
    const order = ordersAll.find(x => x.id === orderId);
    if (!order) return;
    const allOi = await dbGetAll('order_items');
    const items = allOi.filter(x => x.order_id === orderId);
    order.total = items.reduce((sum, i) => sum + i.price * i.qty, 0);
    await dbPut('orders', order);
}

// ============ 4. АДМИН: КОРЗИНЫ ПОЛЬЗОВАТЕЛЕЙ ============
async function renderCartsAdmin() {
    const container = $('#adminCartsList');
    if (!container) return;

    const cartItems = await dbGetAll('cart_items');
    const users = await dbGetAll('users');
    container.innerHTML = '';

    if (cartItems.length === 0) {
        container.innerHTML = '<p style="color:#8d6e63;">Активных позиций в корзинах пользователей нет</p>';
        return;
    }

    cartItems.forEach(ci => {
        const user = users.find(u => u.id === ci.user_id);
        const prod = products.find(p => p.id === ci.product_id);
        const row = document.createElement('div');
        row.className = 'cart-row';
        row.innerHTML = `
            <div>
                <strong>${escapeHtml(user ? user.full_name : 'Юзер #' + ci.user_id)}</strong> (${escapeHtml(user ? user.login : '')})<br>
                <small>Товар: <strong>${escapeHtml(prod ? prod.name : 'Товар #' + ci.product_id)}</strong> · Кол-во: <strong>${ci.qty} шт.</strong></small>
            </div>
            <div style="display:flex; gap:8px;">
                <button class="edit-btn" data-ci-edit="${ci.id}">✏️ Кол-во</button>
                <button class="danger-btn" data-ci-del="${ci.id}">🗑 Удалить</button>
            </div>
        `;
        container.appendChild(row);
    });

    container.querySelectorAll('[data-ci-edit]').forEach(btn => {
        btn.onclick = async () => {
            const ciId = Number(btn.dataset.ciEdit);
            const allCi = await dbGetAll('cart_items');
            const ci = allCi.find(x => x.id === ciId);
            if (!ci) return;
            openAdminModal(
                'Изменить количество в корзине пользователя',
                `
                    <label>Количество (0 — удалить)</label>
                    <input type="number" min="0" name="qty" value="${ci.qty}" required>
                `,
                async (fd) => {
                    const qty = Number(fd.get('qty'));
                    if (isNaN(qty) || qty < 0) { showToast('Некорректное количество'); return false; }
                    if (qty <= 0) {
                        await dbDelete('cart_items', ciId);
                    } else {
                        await dbPut('cart_items', { ...ci, qty });
                    }
                    await logAudit(currentUser.id, 'admin_edit_cart', 'cart_items', ciId);
                    await renderCartsAdmin();
                    if (currentUser) await loadUserCart();
                    showToast('Корзина пользователя обновлена');
                    return true;
                }
            );
        };
    });

    container.querySelectorAll('[data-ci-del]').forEach(btn => {
        btn.onclick = async () => {
            const ciId = Number(btn.dataset.ciDel);
            await dbDelete('cart_items', ciId);
            await logAudit(currentUser.id, 'admin_delete_cart_item', 'cart_items', ciId);
            await renderCartsAdmin();
            if (currentUser) await loadUserCart();
            showToast('Позиция удалена из корзины пользователя');
        };
    });
}

// ============ 5. АДМИН: ЖУРНАЛ AUDIT_LOG ============
async function renderAuditAdmin() {
    const container = $('#auditLogList');
    if (!container) return;

    const logs = await dbGetAll('audit_log');
    const users = await dbGetAll('users');
    container.innerHTML = '';

    if (logs.length === 0) {
        container.innerHTML = '<p style="color:#8d6e63;">Журнал пуст</p>';
        return;
    }

    logs.slice().reverse().forEach(log => {
        const user = users.find(u => u.id === log.user_id);
        const row = document.createElement('div');
        row.className = 'audit-row';
        row.innerHTML = `
            <span><strong>#${log.id}</strong> · Действие: <strong>${escapeHtml(log.action)}</strong> (${escapeHtml(log.entity || '-')} #${log.entity_id || '-'})</span>
            <small>Кто: ${escapeHtml(user ? user.login : 'ID ' + log.user_id)} · ${escapeHtml(log.ts)}</small>
        `;
        container.appendChild(row);
    });
}

// ============ ИНИЦИАЛИЗАЦИЯ ============
async function init() {
    await openDB();
    await seedDatabase();
    setupAuthHandlers();

    $('#orderForm')?.addEventListener('submit', submitOrder);
    $('#cartIcon')?.addEventListener('click', () => {
        document.getElementById('order')?.scrollIntoView({ behavior: 'smooth' });
    });
    document.querySelectorAll('[data-admin-tab]').forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.preventDefault();
            switchAdminTab(btn.dataset.adminTab);
        });
    });
    $('#btnNewUser')?.addEventListener('click', () => openUserEditor(null));
    $('#btnNewProduct')?.addEventListener('click', () => openProductEditor(null));

    $('#btnAddCategory')?.addEventListener('click', () => {
        openAdminModal(
            'Новая категория меню',
            `<label>Название категории</label><input name="name" required placeholder="Например: Десерты">`,
            async (fd) => {
                const name = fd.get('name').trim();
                if (!name) { showToast('Введите название'); return false; }
                const cats = await dbGetAll('categories');
                if (cats.some(c => c.name.toLowerCase() === name.toLowerCase())) {
                    showToast('Такая категория уже есть');
                    return false;
                }
                const newId = await dbAdd('categories', { name });
                await logAudit(currentUser.id, 'create_category', 'categories', newId);
                showToast(`Категория «${name}» добавлена`);
                return true;
            }
        );
    });

    $('#btnAddCartItemAdmin')?.addEventListener('click', async () => {
        const users = await dbGetAll('users');
        const userOpts = users.map(u => `<option value="${u.id}">${escapeHtml(u.full_name)} (${escapeHtml(u.login)})</option>`).join('');
        const prodOpts = products.map(p => `<option value="${p.id}">${escapeHtml(p.name)} (${p.price} ₽)</option>`).join('');

        openAdminModal(
            'Добавить товар в корзину пользователя',
            `
                <label>Пользователь</label>
                <select name="user_id">${userOpts}</select>
                <label>Товар</label>
                <select name="product_id">${prodOpts}</select>
                <label>Количество</label>
                <input type="number" min="1" name="qty" value="1" required>
            `,
            async (fd) => {
                const user_id = Number(fd.get('user_id'));
                const product_id = Number(fd.get('product_id'));
                const qty = Number(fd.get('qty'));
                if (!qty || qty < 1) { showToast('Некорректное количество'); return false; }
                const allCi = await dbGetAll('cart_items');
                const existing = allCi.find(c => c.user_id === user_id && c.product_id === product_id);

                if (existing) {
                    await dbPut('cart_items', { ...existing, qty: existing.qty + qty });
                } else {
                    await dbAdd('cart_items', { user_id, product_id, qty });
                }
                await logAudit(currentUser.id, 'admin_add_cart_item', 'cart_items', user_id);
                await renderCartsAdmin();
                if (currentUser && currentUser.id === user_id) await loadUserCart();
                showToast('Товар добавлен в корзину пользователя');
                return true;
            }
        );
    });

    $('#clearOrdersBtn')?.addEventListener('click', async () => {
        await dbClear('orders');
        await dbClear('order_items');
        await logAudit(currentUser.id, 'clear_all_orders', 'orders', null);
        await renderOrdersAdmin();
        showToast('Все заказы удалены');
    });

    $('#clearAuditBtn')?.addEventListener('click', async () => {
        await dbClear('audit_log');
        await renderAuditAdmin();
        showToast('Журнал очищен');
    });
}

init().catch(err => console.error('Ошибка инициализации:', err));