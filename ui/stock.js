import { $, onClick, dlg, sure } from './kit.js';
import { api } from '../data/api.js';
import { esc } from '../business/format.js';
import { allCategories, saveCategory } from '../business/categories.js';
import { register } from './router.js';

let items = [];
let selectedCategory = '';
let categoryPanelOpen = false;

register('stock', async () => {
    selectedCategory = '';
    categoryPanelOpen = false;
    await load();
});

// Letters and spaces only. Supports international letters.
const LETTERS_PATTERN = /^[\p{L} ]+$/u;

function validLetters(value) {
    return LETTERS_PATTERN.test(value.trim());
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
    items = await api.get('/ingredients');
    draw();
}

function renderCategoryPanel() {
    const panel = $('#stock-category-panel');
    const toggleBtn = $('#stock-category-btn');
    if (!panel || !toggleBtn) return;

    const categories = allCategories(items);

    toggleBtn.textContent = selectedCategory
        ? `Category: ${selectedCategory}`
        : 'Category';

    if (!categoryPanelOpen) {
        panel.hidden = true;
        panel.innerHTML = '';
        return;
    }

    panel.hidden = false;
    panel.innerHTML = `
        <div class="cat-options">
            <button type="button" class="sec cat-opt" data-click="newCategory">
                Add this ingredient as new Category
            </button>

            ${categories.map(cat => {
                const active = selectedCategory.toLowerCase() === cat.toLowerCase();
                return `
                    <button type="button"
                            class="sec cat-opt ${active ? 'cat-selected' : ''}"
                            data-click="pickCategory"
                            data-cat="${esc(cat)}">
                        ${active ? '✓ ' : ''}Add this ingredient into Category ${esc(cat)}
                    </button>
                `;
            }).join('')}

            <small id="stock-category-error" class="field-error" role="alert" hidden></small>
            ${selectedCategory
                ? `<small class="hint" style="margin:2px 0 4px">Selected category: <strong>${esc(selectedCategory)}</strong></small>`
                : `<small class="hint" style="margin:2px 0 4px">Choose a category option above before saving.</small>`}

            <button type="button" id="stock-save-btn" data-click="saveStock" style="width:100%" ${selectedCategory ? '' : 'disabled'}>
                Save ingredient
            </button>

            <button type="button" class="sec" data-click="cancelStock" style="width:100%">
                Cancel
            </button>
        </div>
    `;
}

function draw() {
    $('#m').innerHTML = `
        <h2 style="margin-top:0">Stock &amp; Inventory</h2>

        <div id="stock-add-form" style="background:var(--surface);border:1px solid var(--border);border-radius:var(--r);padding:16px;margin-bottom:20px">
            <h3 style="margin-top:0">Add ingredient</h3>

            <label for="stock-name" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">
                Ingredient name
            </label>
            <input id="stock-name" type="text" placeholder="e.g. Brown Sugar" autocomplete="off">
            <small id="stock-name-error" style="display:none;color:var(--err);margin:4px 0 10px"></small>

            <label for="stock-qty" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">
                Quantity
            </label>
            <input id="stock-qty" type="number" inputmode="decimal" min="0" step="any" value="0">

            <label for="stock-unit" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">
                Unit
            </label>
            <input id="stock-unit" type="text" placeholder="e.g. g, pcs, ml" autocomplete="off">
            <small id="stock-unit-error" style="display:none;color:var(--err);margin:4px 0 10px"></small>

            <button type="button" id="stock-category-btn" data-click="toggleCategoryPanel" style="min-width:160px;margin-top:6px">
                Category
            </button>

            <div id="stock-category-panel" hidden></div>
        </div>

        <h3>${items.length} ingredient${items.length !== 1 ? 's' : ''}</h3>

        ${items.length ? `
            <div class="table-card">
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Ingredient</th>
                            <th>Category</th>
                            <th class="num">Stock</th>
                            <th class="act">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${items.map(s => `
                            <tr>
                                <td class="cell-primary">${esc(s.item)}</td>
                                <td>${s.category ? `<span class="cat-badge">${esc(s.category)}</span>` : '<span class="cell-muted">—</span>'}</td>
                                <td class="num cell-qty">
                                    <strong>${Number(s.qty)}</strong>
                                    ${s.unit ? `<span class="cell-muted">${esc(s.unit)}</span>` : ''}
                                </td>
                                <td class="act">
                                    <div class="table-actions">
                                        <button class="sec" data-click="updateStock" data-id="${esc(s.id)}">Update</button>
                                        <button class="sec" data-click="removeStock" data-id="${esc(s.id)}" aria-label="Remove ${esc(s.item)}">Remove</button>
                                    </div>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        ` : `
            <p style="border:none;display:block;padding:20px 0;text-align:center;color:var(--muted)">
                No ingredients yet. Add one above to track stock.
            </p>
        `}
    `;

    attachStockValidation();
    renderCategoryPanel();
}

function attachStockValidation() {
    const nameInput = $('#stock-name');
    const unitInput = $('#stock-unit');

    const nameError = $('#stock-name-error');
    const unitError = $('#stock-unit-error');

    nameInput.addEventListener('input', () => {
        const value = nameInput.value;

        let message = '';

        if (value && !/^[\p{L} ]*$/u.test(value)) {
            message = 'Ingredient name must contain letters and spaces only. Numbers and symbols are not allowed.';
        }

        setFieldError(nameInput, nameError, message);
    });

    unitInput.addEventListener('input', () => {
        const value = unitInput.value;

        let message = '';

        if (value && !/^[\p{L} ]*$/u.test(value)) {
            message = 'Unit must contain letters and spaces only. Numbers and symbols are not allowed.';
        }

        setFieldError(unitInput, unitError, message);
    });
}

onClick('toggleCategoryPanel', () => {
    categoryPanelOpen = !categoryPanelOpen;
    renderCategoryPanel();
});

onClick('pickCategory', el => {
    selectedCategory = el.dataset.cat || '';
    renderCategoryPanel();
});

onClick('newCategory', async () => {
    const v = await dlg('New Category', [
        {
            label: 'Category name',
            placeholder: 'e.g. Drinks, Powder, Bread',
            req: 1,
            validate: value => value === '' || /^[\p{L} ]*$/u.test(value),
            finalValidate: validLetters,
            error: 'Category name must contain letters and spaces only.',
            requiredMessage: 'Category name is required.',
        },
    ], { ok: 'Add Category' });

    if (!v || !v[0].trim()) return;

    selectedCategory = saveCategory(v[0].trim());
    categoryPanelOpen = true;
    renderCategoryPanel();
});

onClick('cancelStock', () => {
    const nameInput = $('#stock-name');
    const qtyInput = $('#stock-qty');
    const unitInput = $('#stock-unit');

    if (nameInput) nameInput.value = '';
    if (qtyInput) {
        qtyInput.value = '0';
        qtyInput.style.borderColor = '';
        qtyInput.setAttribute('aria-invalid', 'false');
    }
    if (unitInput) unitInput.value = '';

    setFieldError(nameInput, $('#stock-name-error'), '');
    setFieldError(unitInput, $('#stock-unit-error'), '');

    selectedCategory = '';
    categoryPanelOpen = false;
    renderCategoryPanel();
});

onClick('saveStock', async () => {
    const nameInput = $('#stock-name');
    const qtyInput = $('#stock-qty');
    const unitInput = $('#stock-unit');

    const nameError = $('#stock-name-error');
    const unitError = $('#stock-unit-error');
    const catError = $('#stock-category-error');

    const name = nameInput.value.trim();
    const qtyRaw = qtyInput.value.trim();
    const unit = unitInput.value.trim();

    let valid = true;

    if (!name) {
        setFieldError(nameInput, nameError, 'Ingredient name is required.');
        valid = false;
    } else if (!validLetters(name)) {
        setFieldError(nameInput, nameError, 'Ingredient name must contain letters and spaces only.');
        valid = false;
    } else {
        setFieldError(nameInput, nameError, '');
    }

    if (unit && !validLetters(unit)) {
        setFieldError(unitInput, unitError, 'Unit must contain letters and spaces only.');
        valid = false;
    } else {
        setFieldError(unitInput, unitError, '');
    }

    const qty = Number(qtyRaw);

    if (qtyRaw === '' || !Number.isFinite(qty) || qty < 0) {
        qtyInput.style.borderColor = 'var(--err)';
        qtyInput.setAttribute('aria-invalid', 'true');
        valid = false;
    } else {
        qtyInput.style.borderColor = '';
        qtyInput.setAttribute('aria-invalid', 'false');
    }

    if (!selectedCategory) {
        if (catError) {
            catError.textContent = 'Please choose or create a category before saving.';
            catError.hidden = false;
        }
        valid = false;
    } else if (catError) {
        catError.textContent = '';
        catError.hidden = true;
    }

    if (!valid) {
        if (!name || !validLetters(name)) {
            nameInput.focus();
        } else if (unit && !validLetters(unit)) {
            unitInput.focus();
        } else if (qtyRaw === '' || !Number.isFinite(qty) || qty < 0) {
            qtyInput.focus();
        }

        return;
    }

    await api.post('/ingredients', {
        item: name,
        qty,
        unit: unit || null,
        category: selectedCategory,
    });

    saveCategory(selectedCategory);
    selectedCategory = '';
    categoryPanelOpen = false;
    await load();
});

onClick('updateStock', async el => {
    const s = items.find(x => x.id === el.dataset.id);

    if (!s) return;

    const categories = allCategories(items);
    const fields = [
        {
            label: 'New quantity',
            type: 'number',
            value: Number(s.qty),
            req: 1,
        },
    ];

    if (categories.length) {
        fields.push({
            label: 'Category',
            type: 'select',
            value: s.category || '',
            options: [
                { v: '', t: 'Uncategorized' },
                ...categories.map(c => ({ v: c, t: c })),
            ],
        });
    }

    const v = await dlg('Update stock', fields, { ok: 'Save' });

    if (!v) return;

    const qty = Number(v[0]);

    if (v[0].trim() === '' || !Number.isFinite(qty) || qty < 0) {
        return;
    }

    const payload = { qty };
    if (categories.length) {
        payload.category = v[1] || null;
    }

    await api.put(`/ingredients/${s.id}`, payload);

    await load();
});

// The server archives it and refuses while a drink still uses it.
onClick('removeStock', async el => {
    if (!(await sure('Remove this ingredient?'))) return;

    await api.del(`/ingredients/${el.dataset.id}`);
    await load();
});
