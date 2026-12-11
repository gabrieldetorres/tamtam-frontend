/* ui/stock.js - ingredient stock */


import { $, onClick, dlg, sure } from './kit.js';
import { api } from '../data/api.js';
import { esc } from '../business/format.js';
import { register } from './router.js';


let items = [];


register('stock', load);


async function load() {
    items = await api.get('/ingredients');


    $('#m').innerHTML = `
        <h2 style="margin-top:0">Stock &amp; Inventory</h2>
        <button data-click="addStock" style="width:100%;margin-bottom:20px">+ Add ingredient</button>
        <h3>${items.length} ingredient${items.length !== 1 ? 's' : ''}</h3>
        ${items.map(s => `
            <p>
                <span style="font-weight:600">${esc(s.item)}</span>
                <span>
                    <span style="min-width:60px;text-align:right;font-weight:600">${Number(s.qty)} <span style="color:var(--muted);font-weight:400">${esc(s.unit || '')}</span></span>
                    <button class="sec" data-click="updateStock" data-id="${esc(s.id)}">Update</button>
                    <button class="sec" data-click="removeStock" data-id="${esc(s.id)}" aria-label="Remove ${esc(s.item)}">Remove</button>
                </span>
            </p>`).join('') || `<p style="border:none;display:block;padding:20px 0;text-align:center;color:var(--muted)">No ingredients yet. Add one to track stock.</p>`}
    `;
}


onClick('addStock', async () => {
    const v = await dlg('Add ingredient', [
        { label: 'Ingredient', req: 1 },
        { label: 'Quantity', type: 'number', value: 0, req: 1 },
        { label: 'Unit (g, pcs)' },
    ], { ok: 'Save' });


    if (!v || !v[0].trim()) return;


    await api.post('/ingredients', { item: v[0].trim(), qty: Number(v[1]), unit: v[2].trim() || null });
    await load();
});


onClick('updateStock', async el => {
    const s = items.find(x => x.id === el.dataset.id);


    const v = await dlg('Update quantity', [
        { label: 'New quantity', type: 'number', value: Number(s.qty), req: 1 },
    ], { ok: 'Save' });


    if (!v) return;


    await api.put(`/ingredients/${s.id}`, { qty: Number(v[0]) });
    await load();
});


// the server archives it, and refuses while a drink still uses it
onClick('removeStock', async el => {
    if (!(await sure('Remove this ingredient?'))) return;


    await api.del(`/ingredients/${el.dataset.id}`);
    await load();
});
