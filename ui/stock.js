import { $, onClick, dlg, sure } from './kit.js';
import { api } from '../data/api.js';
import { esc } from '../business/format.js';
import { register } from './router.js';

let items = [];

register('stock', load);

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

function draw() {
    $('#m').innerHTML = `
        <h2 style="margin-top:0">Stock &amp; Inventory</h2>

        <button data-click="addStock" style="width:100%;margin-bottom:12px">
            + Add ingredient
        </button>

        <div id="stock-add-form" style="display:none;background:var(--surface);border:1px solid var(--border);border-radius:var(--r);padding:16px;margin-bottom:20px">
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
                Unit (optional)
            </label>
            <input id="stock-unit" type="text" placeholder="e.g. g, pcs, ml" autocomplete="off">
            <small id="stock-unit-error" style="display:none;color:var(--err);margin:4px 0 10px"></small>

            <button data-click="saveStock" style="width:100%;margin-top:8px">
                Save ingredient
            </button>

            <button class="sec" data-click="cancelStock" style="width:100%;margin-top:8px">
                Cancel
            </button>
        </div>

        <h3>${items.length} ingredient${items.length !== 1 ? 's' : ''}</h3>

        ${items.map(s => `
            <p>
                <span style="font-weight:600">${esc(s.item)}</span>
                <span>
                    <span style="min-width:60px;text-align:right;font-weight:600">
                        ${Number(s.qty)}
                        <span style="color:var(--muted);font-weight:400">${esc(s.unit || '')}</span>
                    </span>
                    <button class="sec" data-click="updateStock" data-id="${esc(s.id)}">Update</button>
                    <button class="sec" data-click="removeStock" data-id="${esc(s.id)}" aria-label="Remove ${esc(s.item)}">Remove</button>
                </span>
            </p>
        `).join('') || `
            <p style="border:none;display:block;padding:20px 0;text-align:center;color:var(--muted)">
                No ingredients yet. Add one to track stock.
            </p>
        `}
    `;

    attachStockValidation();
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

onClick('addStock', () => {
    const form = $('#stock-add-form');

    form.style.display = 'block';
    $('#stock-name').focus();
});

onClick('cancelStock', () => {
    $('#stock-add-form').style.display = 'none';
});

onClick('saveStock', async () => {
    const nameInput = $('#stock-name');
    const qtyInput = $('#stock-qty');
    const unitInput = $('#stock-unit');

    const nameError = $('#stock-name-error');
    const unitError = $('#stock-unit-error');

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

    if (!valid) {
        if (!name || !validLetters(name)) {
            nameInput.focus();
        } else if (unit && !validLetters(unit)) {
            unitInput.focus();
        } else {
            qtyInput.focus();
        }

        return;
    }

    await api.post('/ingredients', {
        item: name,
        qty,
        unit: unit || null
    });

    await load();
});

onClick('updateStock', async el => {
    const s = items.find(x => x.id === el.dataset.id);

    if (!s) return;

    const v = await dlg('Update quantity', [
        {
            label: 'New quantity',
            type: 'number',
            value: Number(s.qty),
            req: 1
        },
    ], { ok: 'Save' });

    if (!v) return;

    const qty = Number(v[0]);

    if (v[0].trim() === '' || !Number.isFinite(qty) || qty < 0) {
        return;
    }

    await api.put(`/ingredients/${s.id}`, {
        qty
    });

    await load();
});

// The server archives it and refuses while a drink still uses it.
onClick('removeStock', async el => {
    if (!(await sure('Remove this ingredient?'))) return;

    await api.del(`/ingredients/${el.dataset.id}`);
    await load();
});
