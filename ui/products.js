

import { $, onClick, dlg, say, sure } from './kit.js';
import { api } from '../data/api.js';
import { M, esc } from '../business/format.js';
import { register } from './router.js';

let products = [];
let ingredients = [];

register('products', load);

// Letters and spaces only. Supports international letters.
const NAME_PATTERN = /^[\p{L} ]+$/u;

// Whole numbers or decimals with up to two decimal places.
const PRICE_PATTERN = /^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/;

function validName(value) {
    return NAME_PATTERN.test(value.trim());
}

function validPrice(value) {
    const raw = String(value).trim();

    return PRICE_PATTERN.test(raw)
        && raw !== ''
        && Number.isFinite(Number(raw))
        && Number(raw) >= 0;
}

function setFieldError(input, error, message) {
    if (!input || !error) return;

    const invalid = Boolean(message);

    input.style.borderColor = invalid ? 'var(--err)' : '';
    input.setAttribute('aria-invalid', String(invalid));

    error.textContent = message || '';
    error.style.display = invalid ? 'block' : 'none';
}

async function load() {
    [products, ingredients] = await Promise.all([
        api.get('/products'),
        api.get('/ingredients')
    ]);

    draw();
}

const recipeNote = p =>
    p.ingredients.length
        ? 'Recipe: ' + p.ingredients.map(r =>
            `${r.item.item} ×${Number(r.qty)}`
        ).join(', ')
        : '⚠ No recipe: not sold until one is set';

function draw() {
    $('#m').innerHTML = `
        <h2 style="margin-top:0">Menu</h2>

        <div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--r);padding:16px;margin-bottom:20px">
            <h3 style="margin-top:0">Add new product</h3>

            <label for="pn" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">
                Product name
            </label>
            <input id="pn" type="text" placeholder="e.g. Milk Tea" autocomplete="off">
            <small id="pn-error" style="display:none;color:var(--err);margin:4px 0 10px"></small>

            <label for="ps" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">
                Size (optional)
            </label>
            <input id="ps" type="text" placeholder="e.g. M, L, 16oz">

            <label for="pp" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">
                Price
            </label>
            <input id="pp" type="text" inputmode="decimal" placeholder="0.00" autocomplete="off">
            <small id="pp-error" style="display:none;color:var(--err);margin:4px 0 10px"></small>

            <button data-click="addProduct" style="width:100%;margin-top:8px">
                Add product
            </button>
        </div>

        <h3>Current menu (${products.length} item${products.length !== 1 ? 's' : ''})</h3>

        ${products.map(p => `
            <p>
                <span style="flex-direction:column;align-items:flex-start;gap:0;white-space:normal">
                    <span style="font-weight:600">${esc(p.name)} ${esc(p.size)}</span>
                    <span style="font-size:.78rem;color:var(--muted)">${esc(recipeNote(p))}</span>
                </span>
                <span>
                    <button class="sec" data-click="editRecipe" data-id="${esc(p.id)}">Recipe</button>
                    <button class="sec" data-click="editProduct" data-id="${esc(p.id)}">${M(p.price)}</button>
                    <button class="sec" data-click="deleteProduct" data-id="${esc(p.id)}" aria-label="Delete ${esc(p.name)}">Delete</button>
                </span>
            </p>
        `).join('') || `
            <p style="border:none;display:block;padding:20px 0;text-align:center;color:var(--muted)">
                No products yet — add one above.
            </p>
        `}
    `;

    attachAddValidation();
}

function attachAddValidation() {
    const nameInput = $('#pn');
    const priceInput = $('#pp');

    const nameError = $('#pn-error');
    const priceError = $('#pp-error');

    nameInput.addEventListener('input', () => {
        const value = nameInput.value;

        let message = '';

        if (value && !/^[\p{L} ]*$/u.test(value)) {
            message = 'Product name must contain letters and spaces only. Numbers and symbols are not allowed.';
        }

        setFieldError(nameInput, nameError, message);
    });

    priceInput.addEventListener('input', () => {
        const value = priceInput.value;

        let message = '';

        if (value && !/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(value)) {
            message = 'Price must contain numbers only. Decimals are allowed (maximum 2 decimal places).';
        }

        setFieldError(priceInput, priceError, message);
    });
}

const find = id => products.find(p => p.id === id);

onClick('addProduct', async () => {
    const nameInput = $('#pn');
    const priceInput = $('#pp');

    const name = nameInput.value.trim();
    const priceRaw = priceInput.value.trim();

    let valid = true;

    if (!name) {
        setFieldError(nameInput, $('#pn-error'), 'Product name is required.');
        valid = false;
    } else if (!validName(name)) {
        setFieldError(nameInput, $('#pn-error'), 'Product name must contain letters and spaces only.');
        valid = false;
    } else {
        setFieldError(nameInput, $('#pn-error'), '');
    }

    if (!priceRaw) {
        setFieldError(priceInput, $('#pp-error'), 'Product price is required.');
        valid = false;
    } else if (!validPrice(priceRaw)) {
        setFieldError(priceInput, $('#pp-error'), 'Enter a valid price using numbers only, with up to 2 decimal places.');
        valid = false;
    } else {
        setFieldError(priceInput, $('#pp-error'), '');
    }

    if (!valid) {
        if (!validName(name)) nameInput.focus();
        else priceInput.focus();

        return;
    }

    const created = await api.post('/products', {
        name,
        size: $('#ps').value.trim(),
        price: Number(priceRaw)
    });

    await load();

    await openRecipe(find(created.id));
});

onClick('editProduct', async el => {
    const p = find(el.dataset.id);

    const v = await dlg('Edit product', [
        { label: 'Product name', value: p.name, req: 1 },
        { label: 'Size', value: p.size },
        { label: 'Price', value: String(p.price), req: 1 },
    ], { ok: 'Save' });

    if (!v) return;

    const name = v[0].trim();
    const priceRaw = v[2].trim();

    if (!name) {
        return say('Product name is required.');
    }

    if (!validName(name)) {
        return say('Product name must contain letters and spaces only. Numbers and symbols are not allowed.');
    }

    if (!validPrice(priceRaw)) {
        return say('Enter a valid price using numbers only, with up to 2 decimal places.');
    }

    await api.put(`/products/${p.id}`, {
        name,
        size: v[1].trim(),
        price: Number(priceRaw)
    });

    await load();
});

async function openRecipe(p) {
    if (!ingredients.length) {
        return say('Add ingredients in Stock first, then set this product’s recipe.');
    }

    const current = new Map(
        p.ingredients.map(r => [r.item_id, Number(r.qty)])
    );

    const v = await dlg(
        `Recipe: ${p.name} ${p.size}`.trim(),
        ingredients.map(i => ({
            label: `${i.item} used per serving (${i.unit || 'units'})`,
            type: 'number',
            value: current.get(i.id) ?? '',
        })),
        { ok: 'Save' }
    );

    if (!v) return;

    const lines = [];

    for (const [k, i] of ingredients.entries()) {
        const raw = v[k].trim();

        if (raw === '') continue;

        const qty = Number(raw);

        if (!(qty >= 0)) {
            return say(`Enter a valid amount for ${i.item}.`);
        }

        if (qty > 0) {
            lines.push({
                item_id: i.id,
                qty
            });
        }
    }

    await api.put(`/products/${p.id}`, {
        ingredients: lines
    });

    await load();
}

onClick('editRecipe', el => openRecipe(find(el.dataset.id)));

onClick('deleteProduct', async el => {
    if (!(await sure('Delete this product? Past orders keep their details.'))) {
        return;
    }

    await api.del(`/products/${el.dataset.id}`);
    await load();
});
