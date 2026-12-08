const STORAGE_KEY = 'sariSariFoodInventoryV1';
const LOW_STOCK_LIMIT = 5;
const currency = new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' });
const $ = id => document.getElementById(id);
const form = $('productForm');
let products = [];
let editingId = null;
let storageAvailable = true;

function notify(text, error = false) {
    $('message').textContent = text;
    $('message').classList.toggle('error', error);
    $('message').hidden = false;
}

function loadProducts() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved !== null) {
            const data = JSON.parse(saved);
            if (!Array.isArray(data)) throw new Error('Invalid inventory');
            products = data;
        }
    } catch (error) {
        storageAvailable = false;
        notify('Saved records could not be loaded. Changes will not be saved in this session.', true);
    }
}

function saveProducts(message) {
    if (storageAvailable) {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(products));
            notify(message);
            return;
        } catch (error) {
            storageAvailable = false;
        }
    }
    notify(message + ' Browser storage is unavailable; changes are temporary.', true);
}

function today() {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function isExpired(product) {
    return Boolean(product.expiry && product.expiry < today());
}

function getStatus(product) {
    if (isExpired(product)) return ['Expired', 'expired'];
    if (product.quantity === 0) return ['Out of stock', 'out'];
    if (product.quantity <= LOW_STOCK_LIMIT) return ['Low stock', 'low'];
    return ['In stock', ''];
}

function updateSummary() {
    $('totalProducts').textContent = products.length;
    $('totalStock').textContent = products.reduce((sum, p) => sum + p.quantity, 0).toLocaleString();
    $('lowStock').textContent = products.filter(p => p.quantity <= LOW_STOCK_LIMIT).length;
    $('totalValue').textContent = currency.format(products.reduce((sum, p) => sum + Math.round(p.price * 100) * p.quantity, 0) / 100);
}

function cell(row, value) {
    const td = document.createElement('td');
    td.textContent = value;
    row.appendChild(td);
    return td;
}

function action(parent, label, handler, title, className = '', disabled = false) {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = label;
    button.title = title;
    button.setAttribute('aria-label', title);
    button.className = className;
    button.disabled = disabled;
    button.addEventListener('click', handler);
    parent.appendChild(button);
}

function renderProducts() {
    const search = $('search').value.trim().toLowerCase();
    const filter = $('stockFilter').value;
    const list = $('productList');
    list.replaceChildren();

    const visible = products.filter(product => {
        const matchesSearch = `${product.name} ${product.category}`.toLowerCase().includes(search);
        const matchesFilter = filter === 'all' ||
            (filter === 'low' && product.quantity <= LOW_STOCK_LIMIT) ||
            (filter === 'expired' && isExpired(product));
        return matchesSearch && matchesFilter;
    });

    visible.forEach(product => {
        const row = document.createElement('tr');
        const nameCell = cell(row, '');
        const name = document.createElement('strong');
        name.textContent = product.name;
        const category = document.createElement('small');
        category.textContent = product.category;
        nameCell.append(name, category);
        cell(row, product.quantity);
        cell(row, currency.format(product.price));
        cell(row, product.expiry || '—');
        const [status, statusClass] = getStatus(product);
        const pill = document.createElement('span');
        pill.className = `pill ${statusClass}`;
        pill.textContent = status;
        cell(row, '').appendChild(pill);
        const actions = document.createElement('div');
        actions.className = 'actions';
        action(actions, '−', () => changeStock(product.id, -1), `Remove one unit of ${product.name}`, '', product.quantity === 0);
        action(actions, '+', () => changeStock(product.id, 1), `Add one unit of ${product.name}`, '', product.quantity >= 1000000);
        action(actions, 'Edit', () => editProduct(product.id), `Edit ${product.name}`);
        action(actions, 'Delete', () => deleteProduct(product.id), `Delete ${product.name}`, 'delete');
        cell(row, '').appendChild(actions);
        list.appendChild(row);
    });

    $('emptyMessage').hidden = visible.length !== 0;
    updateSummary();
}

function resetForm() {
    editingId = null;
    form.reset();
    $('formTitle').textContent = 'Add product';
    $('saveButton').textContent = '+ Add product';
    $('cancelButton').hidden = true;
}

form.addEventListener('submit', event => {
    event.preventDefault();
    const name = $('name').value.trim();
    const category = $('category').value;
    const quantity = $('quantity').valueAsNumber;
    const price = $('price').valueAsNumber;
    const expiry = $('expiry').value;

    if (!name || !Number.isInteger(quantity) || quantity < 0 || quantity > 1000000 || !Number.isFinite(price) || price < 0 || price > 1000000) {
        notify('Please enter a valid product name, quantity, and price.', true);
        return;
    }

    const updating = editingId !== null;
    if (updating) {
        const product = products.find(p => p.id === editingId);
        if (!product) { resetForm(); return; }
        Object.assign(product, { name, category, quantity, price, expiry });
    } else {
        const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
        products.push({ id, name, category, quantity, price, expiry });
    }
    saveProducts(updating ? 'Product updated.' : 'Product added.');
    resetForm();
    renderProducts();
});

function editProduct(id) {
    const product = products.find(p => p.id === id);
    if (!product) return;
    editingId = id;
    $('name').value = product.name;
    $('category').value = product.category;
    $('quantity').value = product.quantity;
    $('price').value = product.price;
    $('expiry').value = product.expiry;
    $('formTitle').textContent = 'Edit product';
    $('saveButton').textContent = 'Save changes';
    $('cancelButton').hidden = false;
    $('name').focus();
}

function changeStock(id, amount) {
    const product = products.find(p => p.id === id);
    if (!product || product.quantity + amount < 0 || product.quantity + amount > 1000000) return;
    product.quantity += amount;
    if (editingId === id) $('quantity').value = product.quantity;
    saveProducts('Stock updated.');
    renderProducts();
}

function deleteProduct(id) {
    const product = products.find(p => p.id === id);
    if (!product || !confirm(`Delete ${product.name} from the inventory?`)) return;
    products = products.filter(p => p.id !== id);
    if (editingId === id) resetForm();
    saveProducts('Product deleted.');
    renderProducts();
}

$('cancelButton').addEventListener('click', resetForm);
$('search').addEventListener('input', renderProducts);
$('stockFilter').addEventListener('change', renderProducts);
loadProducts();
renderProducts();
