import { $, onClick, dlg, say, sure } from './kit.js';
import { api } from '../data/api.js';
import { M, esc } from '../business/format.js';
import { register } from './router.js';


let products = [];
let ingredients = [];


register('products', load);


async function load() {
    [products, ingredients] = await Promise.all([api.get('/products'), api.get('/ingredients')]);
    draw();
}




const recipeNote = p =>
    p.ingredients.length
        ? 'Recipe: ' + p.ingredients.map(r => `${r.item.item} ×${Number(r.qty)}`).join(', ')
        : '⚠ No recipe: not sold until one is set';


function draw() {
    $('#m').innerHTML = `
        <h2 style="margin-top:0">Menu</h2>


        <div style="background:var(--surface);border:1px solid var(--border);border-radius:var(--r);padding:16px;margin-bottom:20px">
            <h3 style="margin-top:0">Add new product</h3>
            <label style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">Name</label>
            <input id="pn" placeholder="e.g. Milk Tea">
            <label style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">Size (optional)</label>
            <input id="ps" placeholder="e.g. M, L, 16oz">
            <label style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">Price</label>
            <input id="pp" type="number" inputmode="decimal" min="0" step="any" placeholder="0.00">
            <button data-click="addProduct" style="width:100%;margin-top:4px">Add product</button>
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
            </p>`).join('') || `<p style="border:none;display:block;padding:20px 0;text-align:center;color:var(--muted)">No products yet — add one above.</p>`}
    `;
}


const find = id => products.find(p => p.id === id);


onClick('addProduct', async () => {
    const name = $('#pn').value.trim();
    const price = Number($('#pp').value);


    if (!name || $('#pp').value === '' || !(price >= 0)) return say('Enter a valid name and price.');


    const created = await api.post('/products', { name, size: $('#ps').value.trim(), price });
    await load();


   
    await openRecipe(find(created.id));
});


onClick('editProduct', async el => {
    const p = find(el.dataset.id);


    const v = await dlg('Edit product', [
        { label: 'Name', value: p.name, req: 1 },
        { label: 'Size', value: p.size },
        { label: 'Price', type: 'number', value: p.price, req: 1 },
    ], { ok: 'Save' });


    if (!v) return;
    if (!v[0].trim()) return say('Enter a name.');
    if (!(Number(v[2]) >= 0)) return say('Enter a valid price.');


    await api.put(`/products/${p.id}`, { name: v[0].trim(), size: v[1].trim(), price: Number(v[2]) });
    await load();
});


async function openRecipe(p) {
    if (!ingredients.length) return say('Add ingredients in Stock first, then set this product’s recipe.');


    const current = new Map(p.ingredients.map(r => [r.item_id, Number(r.qty)]));


    const v = await dlg(`Recipe: ${p.name} ${p.size}`.trim(), ingredients.map(i => ({
        label: `${i.item} used per serving (${i.unit || 'units'})`,
        type: 'number',
        value: current.get(i.id) ?? '',
    })), { ok: 'Save' });


    if (!v) return;


    const lines = [];


    for (const [k, i] of ingredients.entries()) {
        const raw = v[k].trim();
        if (raw === '') continue;


        const qty = Number(raw);
        if (!(qty >= 0)) return say(`Enter a valid amount for ${i.item}.`);
        if (qty > 0) lines.push({ item_id: i.id, qty });
    }


    await api.put(`/products/${p.id}`, { ingredients: lines });
    await load();
}


onClick('editRecipe', el => openRecipe(find(el.dataset.id)));


onClick('deleteProduct', async el => {
    if (!(await sure('Delete this product? Past orders keep their details.'))) return;


    await api.del(`/products/${el.dataset.id}`);
    await load();
});


