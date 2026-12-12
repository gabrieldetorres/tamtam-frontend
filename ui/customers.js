
import { $, onClick, onChange, dlg, say, sure } from './kit.js';
import { api } from '../data/api.js';
import { loadProducts } from '../business/catalog.js';
import { state, fillFromOrder } from '../business/cart.js';
import { M, esc, dateText } from '../business/format.js';
import { register, go } from './router.js';

let profile = null;

const validCustomerName = value =>
    value === '' || /^[\p{L}][\p{L}\s'.-]*$/u.test(value);

const validContactWhileTyping = value =>
    value === '' || /^\+?\d*$/.test(value);

const validContactOnSave = value =>
    value === '' || /^\+?\d+$/.test(value);

// Shared with the Order screen: asks for details and creates the customer.
export async function addCustomerDialog(name = '') {
    const v = await dlg('Add customer', [
        {
            label: 'Customer name',
            value: name,
            req: 1,
            validate: validCustomerName,
            error: 'Letters only. Spaces, hyphens, apostrophes, and periods are allowed.',
            requiredMessage: 'Please enter the customer name.',
        },
        {
            label: 'Contact number (optional)',
            inputmode: 'tel',
            validate: validContactWhileTyping,
            finalValidate: validContactOnSave,
            error: 'Numbers only. You may use + at the beginning.',
        },
    ], { ok: 'Save' });

    if (!v || !v[0].trim()) return null;

    return api.post('/customers', {
        name: v[0].trim(),
        contact: v[1].trim() || null,
    });
}

register('customers', async () => list(''));

async function list(q) {
    const customers = await api.get('/customers', { search: q });

    $('#m').innerHTML = `
        <h2 style="margin-top:0">Clients</h2>

        <input
            id="q"
            placeholder="Search by name or number"
            value="${esc(q)}"
            data-change="searchCustomers"
        >

        <div class="row">
            <button data-click="addCustomer" style="width:100%">
                + Add customer
            </button>
        </div>

        ${customers.map(c => `
            <p class="pick" data-click="openCustomer" data-id="${esc(c.id)}">
                <span style="font-weight:600">${esc(c.name)}</span>
                <span style="color:var(--muted)">${esc(c.contact || '')}</span>
            </p>
        `).join('') ||
        `<p style="border:none;display:block;padding:20px 0;text-align:center;color:var(--muted)">
            No customers found.
        </p>`}
    `;
}

onChange('searchCustomers', el => list(el.value));

onClick('addCustomer', async () => {
    const customer = await addCustomerDialog();
    if (!customer) return;

    state.customer = customer;
    go('pos');
});

onClick('openCustomer', async el => {
    profile = await api.get(`/customers/${el.dataset.id}/profile`);
    drawProfile();
});

function drawProfile() {
    const { customer: c, stats: s, top_products: top, history } = profile;

    $('#m').innerHTML = `
        <h2 style="margin-top:0">${esc(c.name)}</h2>

        ${c.contact
            ? `<h3 style="margin-top:0;text-transform:none;letter-spacing:0;font-size:1rem">
                ${esc(c.contact)}
               </h3>`
            : ''}

        <div class="g">
            <div><b>${s.orders}</b>Orders</div>
            <div><b>${M(s.total_spend)}</b>Total spend</div>
            <div>
                <b style="font-size:.95rem">
                    ${s.last_order_at ? dateText(s.last_order_at) : '—'}
                </b>
                Last order
            </div>
        </div>

        <h3>Usually orders</h3>

        <p style="border:none;padding:4px 0 12px;display:block;white-space:normal">
            ${top.map(x => esc(x.name) + ' ×' + x.qty).join(', ') || '—'}
        </p>

        <div class="row">
            <button ${history[0] ? '' : 'disabled'} data-click="repeatOrder">
                Repeat last order
            </button>
            <button class="sec" data-click="archiveCustomer">
                Archive
            </button>
        </div>

        <h3>Order history</h3>

        ${history.map(o => `
            <p>
                <span style="flex-direction:column;align-items:flex-start;gap:0;white-space:normal">
                    <span style="font-size:.82rem;color:var(--muted)">
                        ${dateText(o.created_at)}
                    </span>
                    <span style="font-size:.92rem">
                        ${o.items.map(i => i.qty + '× ' + esc(i.name)).join(', ')}
                    </span>
                </span>
                <span style="font-weight:600">${M(o.total)}</span>
            </p>
        `).join('') ||
        `<p style="border:none;display:block;padding:20px 0;text-align:center;color:var(--muted)">
            No orders yet.
        </p>`}
    `;
}

onClick('repeatOrder', async () => {
    await loadProducts();

    const skipped = fillFromOrder(profile.history[0].items);
    state.customer = profile.customer;

    await go('pos');

    if (skipped.length) {
        say('Skipped or reduced (not enough stock): ' + skipped.join(', '));
    }
});

onClick('archiveCustomer', async () => {
    if (!(await sure('Archive this customer?'))) return;

    await api.patch(`/customers/${profile.customer.id}/archive`);

    if (state.customer?.id === profile.customer.id) {
        state.customer = null;
    }

    go('customers');
});
