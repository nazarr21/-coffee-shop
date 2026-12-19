const $ = s => document.querySelector(s);
let products = [];
let activeFilter = 'Все';
let user = null;

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}

async function api(url, opts = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json' },
    ...opts
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Ошибка сервера');
  return data;
}

async function loadProducts() {
  const params = new URLSearchParams();
  if (activeFilter !== 'Все') params.set('category', activeFilter);
  const search = $('#search').value.trim();
  if (search) params.set('search', search);
  params.set('sort', $('#sort').value);
  try {
    products = await api('/api/products?' + params);
    renderMenu();
    renderFilters();
  } catch (e) { toast(e.message); }
}

function renderFilters() {
  const cats = ['Все', ...new Set(products.map(p => p.category))];
  const c = $('#filters');
  c.innerHTML = '';
  cats.forEach(cat => {
    const b = document.createElement('button');
    b.className = 'filter-btn' + (cat === activeFilter ? ' active' : '');
    b.textContent = cat;
    b.onclick = () => { activeFilter = cat; loadProducts(); };
    c.appendChild(b);
  });
}

function renderMenu() {
  const g = $('#menuGrid');
  g.innerHTML = '';
  products.forEach(p => {
    const card = document.createElement('div');
    card.className = 'card';
    card.innerHTML = `
      <div class="card-img">${p.icon || '☕'}</div>
      <div class="card-body">
        <h3>${p.name}</h3>
        <p>${p.description || ''}</p>
        <div class="card-footer">
          <span class="price">${p.price} ₽</span>
          <button class="add-btn" data-id="${p.id}">В корзину</button>
        </div>
      </div>`;
    g.appendChild(card);
  });
  g.querySelectorAll('.add-btn').forEach(b => {
    b.onclick = async () => {
      if (!user) return toast('Войдите, чтобы добавить в корзину');
      try {
        await api('/api/cart', { method: 'POST', body: JSON.stringify({ product_id: Number(b.dataset.id) }) });
        await loadCart();
        toast('Добавлено в корзину');
      } catch (e) { toast(e.message); }
    };
  });
}

async function loadCart() {
  if (!user) return;
  try {
    const items = await api('/api/cart');
    $('#cartCount').textContent = items.reduce((s, i) => s + i.qty, 0);
    const c = $('#cartItems');
    c.innerHTML = '';
    if (!items.length) c.innerHTML = '<p style="color:#8d6e63;">Корзина пуста</p>';
    items.forEach(i => {
      const row = document.createElement('div');
      row.className = 'cart-row';
      row.innerHTML = `<div><strong>${i.name}</strong><br><small>${i.price} ₽ × ${i.qty}</small></div>`;
      c.appendChild(row);
    });
    $('#cartTotal').textContent = items.reduce((s, i) => s + i.price * i.qty, 0);
  } catch (e) { toast(e.message); }
}

$('#loginForm').addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const { user: u } = await api('/api/login', {
      method: 'POST',
      body: JSON.stringify({ login: $('#login').value, password: $('#password').value })
    });
    user = u;
    $('#userInfo').textContent = `Вы вошли как ${u.full_name} (${u.role})`;
    toast('Добро пожаловать, ' + u.full_name);
    await loadProducts();
    await loadCart();
    if (['admin', 'manager'].includes(u.role)) await loadOrders();
  } catch (e) { toast(e.message); }
});

$('#checkoutBtn').addEventListener('click', async () => {
  if (!user) return toast('Войдите, чтобы оформить заказ');
  try {
    await api('/api/checkout', { method: 'POST' });
    toast('Заказ оформлен!');
    await loadCart();
    if (['admin', 'manager'].includes(user.role)) await loadOrders();
  } catch (e) { toast(e.message); }
});

async function loadOrders() {
  try {
    const orders = await api('/api/orders');
    const c = $('#ordersList');
    c.innerHTML = '';
    if (!orders.length) { c.innerHTML = '<p style="color:#8d6e63;">Заказов пока нет</p>'; return; }
    orders.forEach(o => {
      const card = document.createElement('div');
      card.className = 'order-card';
      card.innerHTML = `
        <h4>Заказ #${o.id} — ${o.customer}</h4>
        <small>${o.phone || ''} · ${o.created_at} · статус: ${o.status}</small>
        <p>${JSON.parse(o.items).map(i => `${i.name} ×${i.qty}`).join(', ')}</p>
        <p><strong>Сумма: ${o.total} ₽</strong></p>
        <select data-order="${o.id}">
          ${['new','accepted','preparing','done','cancelled'].map(s =>
            `<option ${s===o.status?'selected':''}>${s}</option>`).join('')}
        </select>`;
      c.appendChild(card);
    });
    c.querySelectorAll('select').forEach(sel => {
      sel.onchange = async () => {
        try {
          await api(`/api/orders/${sel.dataset.order}/status`, {
            method: 'POST',
            body: JSON.stringify({ status: sel.value })
          });
          toast('Статус обновлён');
        } catch (e) { toast(e.message); sel.value = sel.dataset.prev || ''; }
      };
    });
  } catch (e) { toast(e.message); }
}

$('#search').addEventListener('input', loadProducts);
$('#sort').addEventListener('change', loadProducts);

(async function init() {
  try {
    const { user: u } = await api('/api/me');
    if (u) {
      user = u;
      $('#userInfo').textContent = `Вы вошли как ${u.full_name} (${u.role})`;
      await loadCart();
      if (['admin', 'manager'].includes(u.role)) await loadOrders();
    }
    await loadProducts();
  } catch (e) { toast(e.message); }
})();