import { $ } from './kit.js';
import { api } from '../data/api.js';
import { esc, dateTimeText } from '../business/format.js';
import { register } from './router.js';


const line = text => `<div>${esc(text)}</div>`;

const ingredientLines = list => list.split(', ').map(item => {
    const m = item.match(/^(.*) (\d+(?:\.\d+)?)$/);
    return line(m ? `${m[1]}: ${Number(m[2])}` : item);
}).join('');


function mobileEntry(l) {
    const kind = String(l.kind).replace(/_/g, ' ').toLowerCase();
    const detail = String(l.detail ?? '');

    let title = kind.charAt(0).toUpperCase() + kind.slice(1);
    let body = line(detail);
    let total = '';

    const voided = detail.match(/^(Order #\S+) total (.+)$/i);
    const recipe = detail.match(/^(.*?) recipe: (.*)$/i);

    if (voided) {
        body = line(voided[1]);
        total = 'total: ' + voided[2];
    } else if (recipe) {
        title = 'Recipe Change: ' + recipe[1];
        const [before, after] = recipe[2].split(' to ');

        if (after === undefined) body = ingredientLines(before);
        else if (before === 'none') body = ingredientLines(after);
        else body = `<div class="log-label">Before</div>${ingredientLines(before)}
                     <div class="log-label">After</div>${ingredientLines(after)}`;
    } else if (kind.includes('customer') && kind.includes('archiv')) {
        title = 'Archived Customer:';
    } else if (kind.includes('stock')) {
        body = line(detail.replace(/\.000\b/g, ''));
    }

    return `
        <div class="log">
            <div class="log-title">${esc(title)}</div>
            ${body}
            <div class="log-foot">
                <span>${esc(dateTimeText(l.created_at))}</span>
                <span>${esc(total)}</span>
            </div>
        </div>`;
}



const desktopEntry = l => `
    <p>
        <span style="flex-direction:column;align-items:flex-start;gap:0;white-space:normal">
            <span style="font-weight:600">${esc(l.kind)}</span>
            <span style="font-size:.82rem;color:var(--muted)">${esc(l.detail)}</span>
        </span>
        <span style="font-size:.78rem;color:var(--muted);white-space:nowrap;text-align:right">${esc(dateTimeText(l.created_at))}</span>
    </p>`;


register('audit', async () => {
    const rows = await api.get('/audit-log', { limit: 30 });
    const isMobile = window.matchMedia('(max-width: 768px)').matches;

    $('#m').innerHTML = `
        <h2 style="margin-top:0">Activity Log</h2>
        ${rows.map(isMobile ? mobileEntry : desktopEntry).join('') ||
        `<p style="border:none;display:block;padding:40px 0;text-align:center;color:var(--muted)">Nothing logged yet.</p>`}
    `;
});