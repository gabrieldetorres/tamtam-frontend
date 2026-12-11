import { $, onClick, onInput, say, sure, showError } from './kit.js';
import { api } from '../data/api.js';
import { loadProducts } from '../business/catalog.js';
import { state, canMake, servingsLeft, needsRecipe, addToCart, changeQty, cartTotal, lineTotal, orderLines, clearOrder } from '../business/cart.js';
import { M, esc, newRef } from '../business/format.js';
import { register, go } from './router.js';
import { addCustomerDialog } from './customers.js';


let found = [];        
let searchSeq = 0;    
let searchTimer;
let checkoutRef = null;
let lastReceipt = null;


register('pos', async () => {
    await loadProducts();
    drawPos();
});


/* ---------- order screen ---------- */


function drawPos() {
    $('#m').innerHTML = `
        <h2 style="margin-top:0">New Order</h2>


        <label for="cs" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">Customer</label>
        <input id="cs" placeholder="Search customer name (optional)" autocomplete="off"
               value="${esc(state.customer?.name || '')}" data-input="findCustomer">
        <small id="cinfo" class="hint"></small>
        <div id="cl"></div>


        <h3>Products</h3>
        <div class="pg" id="pg"></div>


        <h3>Order</h3>
        <div id="cart"></div>
        <h2 id="tot" style="margin:16px 0 12px"></h2>


        <div class="row">
        <button id="confirm" data-click="pay" style="width:100%">Confirm &amp; Pay</button>
        </div>`;


    drawCustomerInfo();
    drawGrid();
    drawCart();
}


function drawGrid() {
    $('#pg').innerHTML = state.products.map(p => {
        const ok = canMake(p);
        const left = servingsLeft(p);
        const note = !ok ? (needsRecipe(p) ? ' (no recipe)' : ' (out)') : left <= 5 ? ` · ${left} left` : ''; // warn when running low
        return `
            <button ${ok ? '' : 'disabled'} data-click="add" data-id="${esc(p.id)}">
                ${esc(p.name)}
                <small>${p.size ? esc(p.size) + ' · ' : ''}${M(p.price)}${note}</small>
            </button>`;
    }).join('') || '<p>Add products in Menu first.</p>';
}


function drawCart() {
    $('#cart').innerHTML = state.cart.map((line, k) => `
        <p>
            <span style="flex-direction:column;align-items:flex-start;gap:0;white-space:normal">
                <span style="font-weight:600">${esc(line.p.name)}</span>
                <span style="font-size:.82rem;color:var(--muted)">${esc(line.p.size)}</span>
            </span>
            <span>
                <button class="sec" data-click="qty" data-k="${k}" data-d="-1"
                        style="padding:8px 14px;font-size:1.1rem;min-height:40px" aria-label="Remove one">−</button>
                <span style="min-width:24px;text-align:center;font-weight:600">${line.q}</span>
                <button class="sec" data-click="qty" data-k="${k}" data-d="1"
                        style="padding:8px 14px;font-size:1.1rem;min-height:40px" aria-label="Add one">+</button>
                <span style="min-width:52px;text-align:right;font-weight:600">${M(lineTotal(line))}</span>
            </span>
        </p>`).join('') ||
        `<p style="border:none;color:var(--muted);display:block;padding:20px 0;text-align:center">
            Tap a product above to add it to the order.
        </p>`;


    $('#tot').textContent = 'Total  ' + M(cartTotal());
    $('#confirm').disabled = !state.cart.length;
}


function drawCustomerInfo() {
    const el = $('#cinfo');
    if (!el) return;


    const c = state.customer;
    el.textContent = c
        ? '✓ ' + c.name + (c.contact ? ' · ' + c.contact : '')
        : 'Walk-in (no customer attached)';
}


onClick('add', el => {
    addToCart(el.dataset.id);
    drawGrid();
    drawCart();
});


onClick('qty', el => {
    changeQty(Number(el.dataset.k), Number(el.dataset.d));
    drawGrid();
    drawCart();
});


/* ---------- customer lookup ---------- */


onInput('findCustomer', el => {
    const q = el.value.trim();


   
    if (state.customer && state.customer.name !== q) state.customer = null;
    drawCustomerInfo();


    clearTimeout(searchTimer);


    if (!q) {
        found = [];
        $('#cl').innerHTML = '';
        return;
    }


    const seq = ++searchSeq;
    searchTimer = setTimeout(async () => {
        try {
            const list = await api.get('/customers', { search: q });
            if (seq !== searchSeq) return;


            found = list.slice(0, 5);
            drawCustomerList(q);
        } catch (err) {
            showError(err);
        }
    }, 300);
});


function drawCustomerList(q) {
    $('#cl').innerHTML =
        found.map((c, i) => `
            <p class="pick" data-click="pickCustomer" data-i="${i}">
                ${esc(c.name)} <span>${esc(c.contact || '')}</span>
            </p>`).join('') +
        `<p class="pick" data-click="newCustomer" data-name="${esc(q)}">+ Add "${esc(q)}" as new customer</p>`;
}


onClick('pickCustomer', el => {
    state.customer = found[Number(el.dataset.i)];
    $('#cs').value = state.customer.name;
    $('#cl').innerHTML = '';
    drawCustomerInfo();
});


onClick('newCustomer', async el => {
    const customer = await addCustomerDialog(el.dataset.name);
    if (!customer) return;


    state.customer = customer;
    $('#cs').value = customer.name;
    $('#cl').innerHTML = '';
    drawCustomerInfo();
});


/* ---------- void ---------- */


onClick('voidOrder', async () => {
    if (!state.cart.length) {
        clearOrder();
        return drawPos();
    }


    if (!(await sure('Void this order? It will be logged.'))) return;


    await api.post('/orders/void', {
        client_ref: newRef(),
        customer_id: state.customer?.id ?? null,
        items: orderLines(),
    });


    clearOrder();
    drawPos();
});


/* ---------- payment ---------- */


onClick('pay', () => {
    checkoutRef = newRef();


    $('#m').innerHTML = `
        <h2 style="margin-top:0">Payment</h2>


        <div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--r);padding:16px;margin-bottom:16px">
            ${state.cart.map(line => `
                <p style="padding:8px 0">
                    <span>${line.q} × ${esc(line.p.name)} ${esc(line.p.size)}</span>
                    <span style="font-weight:600">${M(lineTotal(line))}</span>
                </p>`).join('')}
            <p style="border-top:2px solid var(--border);padding-top:12px;font-size:1.1rem;font-weight:700">
                <span>Total</span><span>${M(cartTotal())}</span>
            </p>
        </div>


        <label for="cash" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">Cash tendered</label>
        <input id="cash" type="number" inputmode="decimal" min="0" step="any"
               placeholder="0.00" data-input="cash" style="font-size:1.3rem;font-weight:700">
        <h2 id="ch" style="color:var(--ok);margin:8px 0 20px">Change: —</h2>


        <div class="row">
        <button class="sec" data-click="voidOrder">Void order</button>
        <button id="pb" disabled data-click="done">Mark as Paid</button>
        </div>`;
});





onInput('cash', () => {
    const t = cartTotal();
    const raw = $('#cash').value;
    const v = Number(raw);
    const enough = raw !== '' && v >= t;


    $('#pb').disabled = !enough;
    $('#ch').textContent = enough ? 'Change: ' + M(v - t) : 'Change: —';
});


onClick('done', async el => {
    el.disabled = true;


    try {
        const order = await api.post('/orders', {
            client_ref: checkoutRef,
            customer_id: state.customer?.id ?? null,
            items: orderLines(),
            tendered: Number($('#cash').value),
        });


        showReceipt(order);
    } catch (err) {
        await showError(err);
        el.disabled = false;


       
        if (err.status === 422) {
            await loadProducts().catch(() => {});
            drawPos();
        }
    }
});


/* ---------- receipt ---------- */


function showReceipt(o) {
    const L = [
        window.APP_CONFIG.STALL,
        new Date(o.paid_at || o.created_at).toLocaleString(),
        'Order #' + o.order_no,
        '-'.repeat(30),
        ...o.items.map(i => `${i.qty}x ${i.name} ${i.size || ''}  ${(Number(i.price) * i.qty).toFixed(2)}`),
        '-'.repeat(30),
        'Total: ' + Number(o.total).toFixed(2),
        'Payment: Cash',
        'Cash: ' + Number(o.tendered).toFixed(2),
        'Change: ' + Number(o.change_due).toFixed(2),
    ];


    lastReceipt = ['receipt-' + o.order_no + '.pdf', L];


    clearOrder();
    loadProducts().catch(() => {}); // stock changed after the sale


    $('#m').innerHTML = `
        <div style="text-align:center;padding:24px 0 16px">
            <div style="font-size:2.5rem;margin-bottom:8px">✓</div>
            <h2 style="margin:0 0 4px;color:var(--ok)">Payment received</h2>
            <p style="border:none;display:block;color:var(--muted);padding:0">Order #${esc(String(o.order_no))}</p>
        </div>
        <pre>${esc(L.join('\n'))}</pre>
        <div class="row" style="margin-top:16px">
            <button class="sec" data-click="pdf">Download receipt PDF</button>
            <button data-click="newOrder">New order</button>
        </div>`;
}


onClick('newOrder', () => {
    go('pos');
});


// 80 mm wide PDF receipt
onClick('pdf', () => {
    if (!window.jspdf) return say('PDF tool did not load. Check your internet and refresh.');


    const { jsPDF } = window.jspdf;
    const [name, L] = lastReceipt;
    const w = 80, m = 6, ln = 4.6;


    const rows = L.flatMap(l => l.match(/.{1,35}/g) || ['']);
    const h = rows.length * ln + 2 * m;


    const d = new jsPDF({ unit: 'mm', format: [w, h], orientation: h > w ? 'p' : 'l' });
    d.setFont('courier', 'normal');
    d.setFontSize(9);
    rows.forEach((r, i) => d.text(r, m, m + ln * (i + 1) - 1.5));
    d.save(name);
});
