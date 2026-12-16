import { $, onClick, onInput, dlg, say, sure } from './kit.js';
import { api } from '../data/api.js';
import { M, esc } from '../business/format.js';
import { groupByCategory, removeStoredCategory } from '../business/categories.js';
import { register } from './router.js';

let products = [];
let ingredients = [];
let editingRecipeProduct = null;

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
    editingRecipeProduct = null;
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

        ${products.length ? `
            <div class="table-card">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Product</th>
                            <th>Size</th>
                            <th class="num">Price</th>
                            <th>Recipe</th>
                            <th class="act">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${products.map(p => `
                            <tr>
                                <td class="cell-primary">${esc(p.name)}</td>
                                <td>${p.size ? `<span class="size-badge">${esc(p.size)}</span>` : '<span class="cell-muted">—</span>'}</td>
                                <td class="num cell-price">${M(p.price)}</td>
                                <td class="cell-recipe ${p.ingredients.length ? '' : 'cell-warn'}">
                                    ${p.ingredients.length
                                        ? esc(p.ingredients.map(r => `${r.item.item} ×${Number(r.qty)}`).join(', '))
                                        : '⚠ No recipe'}
                                </td>
                                <td class="act">
                                    <div class="table-actions">
                                        <button class="sec" data-click="editRecipe" data-id="${esc(p.id)}">Recipe</button>
                                        <button class="sec" data-click="editProduct" data-id="${esc(p.id)}">Edit</button>
                                        <button class="sec" data-click="deleteProduct" data-id="${esc(p.id)}" aria-label="Delete ${esc(p.name)}">Delete</button>
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        ` : `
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

    const fresh = find(created.id);
    if (fresh) openRecipe(fresh);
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

function updateCategoryDots() {
    document.querySelectorAll('.recipe-card').forEach(card => {
        const dot = card.querySelector('.recipe-dot');
        if (!dot) return;

        const hasQty = [...card.querySelectorAll('.recipe-qty')].some(input => {
            const raw = input.value.trim();
            return raw !== '' && Number(raw) > 0;
        });

        dot.classList.toggle('filled', hasQty);
    });
}

function drawRecipeView(p, draftValues = null) {
    editingRecipeProduct = p;

    const saved = new Map(p.ingredients.map(r => [r.item_id, String(Number(r.qty))]));
    const values = draftValues || saved;
    const groups = groupByCategory(ingredients);

    $('#m').innerHTML = `
        <div class="recipe-header">
            <h1 style="margin:0">Add recipe</h1>
            <small class="hint" style="margin:4px 0 0">${esc(p.name)}${p.size ? ' ' + esc(p.size) : ''}</small>
        </div>

        <div class="recipe-grid">
            ${groups.map(g => {
                const active = g.items.some(i => {
                    const v = values.get(i.id);
                    return v !== undefined && v !== '' && Number(v) > 0;
                });

                return `
                    <section class="recipe-card" data-category="${esc(g.name)}">
                        <div class="recipe-card-head">
                            <span class="recipe-dot ${active ? 'filled' : ''}" aria-hidden="true"></span>
                            <h4>${esc(g.name)}</h4>
                            <button type="button"
                                    class="recipe-close"
                                    data-click="closeRecipeCard"
                                    data-category="${esc(g.name)}"
                                    data-empty="${g.items.length === 0 && !g.uncategorized ? '1' : '0'}"
                                    aria-label="${g.items.length === 0 ? 'Remove ' + esc(g.name) : 'Clear ' + esc(g.name)}"
                                    title="${g.items.length === 0 ? 'Remove empty category' : 'Clear amounts in ' + esc(g.name)}">×</button>
                        </div>

                        <div class="recipe-card-body">
                            ${g.items.length ? g.items.map(i => `
                                <label class="recipe-field">
                                    <span>${esc(i.item)} used per serving${i.unit ? ` (${esc(i.unit)})` : ''}</span>
                                    <input
                                        class="recipe-qty"
                                        type="number"
                                        step="any"
                                        min="0"
                                        inputmode="decimal"
                                        data-input="recipeQty"
                                        data-item-id="${esc(i.id)}"
                                        data-item-name="${esc(i.item)}"
                                        value="${esc(values.get(i.id) ?? '')}"
                                    >
                                </label>
                            `).join('') : `
                                <div class="recipe-empty">No recipe yet</div>
                            `}
                        </div>

                        ${g.items.length ? `
                            <div class="recipe-card-actions">
                                <button type="button" class="sec" data-click="saveRecipe">Save</button>
                                <button type="button" data-click="cancelRecipeCard" data-category="${esc(g.name)}">Cancel</button>
                            </div>
                        ` : ''}
                    </section>
                `;
            }).join('')}
        </div>

        <div class="recipe-footer">
            <button type="button" class="sec" data-click="backToMenu">Back</button>
        </div>
    `;
}

function collectDraftValues() {
    const map = new Map();
    document.querySelectorAll('.recipe-qty').forEach(input => {
        map.set(input.dataset.itemId, input.value);
    });
    return map;
}

function openRecipe(p) {
    const groups = groupByCategory(ingredients);
    if (!ingredients.length && !groups.length) {
        return say('Add ingredients in Stock first, then set this product’s recipe.');
    }

    drawRecipeView(p);
}

onInput('recipeQty', () => {
    updateCategoryDots();
});

onClick('saveRecipe', async () => {
    if (!editingRecipeProduct) return;

    const lines = [];
    const inputs = [...document.querySelectorAll('.recipe-qty')];

    for (const input of inputs) {
        const raw = input.value.trim();
        if (raw === '') continue;

        const qty = Number(raw);
        if (!Number.isFinite(qty) || qty < 0) {
            input.focus();
            return say(`Enter a valid amount for ${input.dataset.itemName}.`);
        }

        if (qty > 0) {
            lines.push({
                item_id: input.dataset.itemId,
                qty,
            });
        }
    }

    await api.put(`/products/${editingRecipeProduct.id}`, {
        ingredients: lines,
    });

    await load();
});

onClick('cancelRecipeCard', el => {
    if (!editingRecipeProduct) return;

    const saved = new Map(editingRecipeProduct.ingredients.map(r => [r.item_id, String(Number(r.qty))]));
    const card = el.closest('.recipe-card');
    if (!card) return;

    card.querySelectorAll('.recipe-qty').forEach(input => {
        input.value = saved.get(input.dataset.itemId) ?? '';
    });

    updateCategoryDots();
});

onClick('closeRecipeCard', async el => {
    if (!editingRecipeProduct) return;

    const category = el.dataset.category || '';
    const isEmpty = el.dataset.empty === '1';

    if (isEmpty) {
        if (!(await sure(`Remove empty category "${category}"?`))) return;
        const draft = collectDraftValues();
        removeStoredCategory(category);
        drawRecipeView(editingRecipeProduct, draft);
        return;
    }

    const card = el.closest('.recipe-card');
    if (!card) return;

    card.querySelectorAll('.recipe-qty').forEach(input => {
        input.value = '';
    });
    updateCategoryDots();
});

onClick('backToMenu', () => {
    editingRecipeProduct = null;
    draw();
});

onClick('editRecipe', el => openRecipe(find(el.dataset.id)));

onClick('deleteProduct', async el => {
    if (!(await sure('Delete this product? Past orders keep their details.'))) {
        return;
    }

    await api.del(`/products/${el.dataset.id}`);
    await load();
});
