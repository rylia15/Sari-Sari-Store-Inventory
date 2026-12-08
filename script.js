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

function hasCost(product) {
    return Number.isFinite(product.cost) && product.cost >= 0;
}

function cents(value) {
    return Math.round(value * 100);
}

function profitCents(product) {
    return cents(product.price) - cents(product.cost);
}

function showProfit(element, amount) {
    element.textContent = currency.format(amount / 100);
    element.classList.toggle('negative', amount < 0);
    element.classList.toggle('positive', amount > 0);
}

function updateProfitPreview() {
    const cost = $('cost').valueAsNumber;
    const price = $('price').valueAsNumber;
    const preview = $('profitPreview');
    if (!Number.isFinite(cost) || !Number.isFinite(price) || cost < 0 || price < 0) {
        preview.textContent = '—';
        preview.classList.toggle('negative', false);
        preview.classList.toggle('positive', false);
        return;
    }
    showProfit(preview, cents(price) - cents(cost));
}

function updateSummary() {
    $('totalProducts').textContent = products.length;
    $('totalStock').textContent = products.reduce((sum, p) => sum + p.quantity, 0).toLocaleString();
    $('lowStock').textContent = products.filter(p => p.quantity <= LOW_STOCK_LIMIT).length;
    $('totalValue').textContent = currency.format(products.reduce((sum, p) => sum + cents(p.price) * p.quantity, 0) / 100);
    const known = products.filter(hasCost);
    const missingCost = products.filter(p => !hasCost(p) && p.quantity > 0).length;
    const missingProfit = products.filter(p => !hasCost(p) && p.quantity > 0 && !isExpired(p)).length;
    $('totalCost').textContent = currency.format(known.reduce((sum, p) => sum + cents(p.cost) * p.quantity, 0) / 100);
    showProfit($('totalProfit'), known.filter(p => !isExpired(p)).reduce((sum, p) => sum + profitCents(p) * p.quantity, 0));
    $('costNote').textContent = missingCost ? `Known costs only · ${missingCost} item(s) need original price` : 'Original price × quantity';
    $('profitNote').textContent = missingProfit ? `Partial total · ${missingProfit} item(s) need original price` : 'Unexpired stock only · before expenses';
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
        cell(row, hasCost(product) ? currency.format(product.cost) : '—');
        cell(row, currency.format(product.price));
        const unitProfit = cell(row, '—');
        const stockProfit = cell(row, '—');
        if (hasCost(product)) {
            showProfit(unitProfit, profitCents(product));
            showProfit(stockProfit, isExpired(product) ? 0 : profitCents(product) * product.quantity);
        } else if (isExpired(product) || product.quantity === 0) {
            showProfit(stockProfit, 0);
        }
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
    updateProfitPreview();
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
    const cost = $('cost').valueAsNumber;
    const expiry = $('expiry').value;

    if (!name || !Number.isInteger(quantity) || quantity < 0 || quantity > 1000000 || !Number.isFinite(price) || price < 0 || price > 1000000 || !Number.isFinite(cost) || cost < 0 || cost > 1000000) {
        notify('Please enter a valid product name, quantity, original price, and selling price.', true);
        return;
    }

    const updating = editingId !== null;
    if (updating) {
        const product = products.find(p => p.id === editingId);
        if (!product) { resetForm(); return; }
        Object.assign(product, { name, category, quantity, price, cost, expiry });
    } else {
        const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random()}`;
        products.push({ id, name, category, quantity, price, cost, expiry });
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
    $('cost').value = hasCost(product) ? product.cost : '';
    updateProfitPreview();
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

$('cost').addEventListener('input', updateProfitPreview);
$('price').addEventListener('input', updateProfitPreview);
$('cancelButton').addEventListener('click', resetForm);
$('search').addEventListener('input', renderProducts);
$('stockFilter').addEventListener('change', renderProducts);
loadProducts();
renderProducts();
