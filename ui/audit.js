import { $ } from './kit.js';
import { api } from '../data/api.js';
import { esc, dateTimeText } from '../business/format.js';
import { register } from './router.js';


register('audit', async () => {
    const rows = await api.get('/audit-log');


    $('#m').innerHTML = `
        <h2 style="margin-top:0">Activity Log</h2>
        ${rows.map(l => `
            <p>
                <span style="flex-direction:column;align-items:flex-start;gap:0;white-space:normal">
                    <span style="font-weight:600">${esc(l.kind)}</span>
                    <span style="font-size:.82rem;color:var(--muted)">${esc(l.detail)}</span>
                </span>
                <span style="font-size:.78rem;color:var(--muted);white-space:nowrap;text-align:right">${esc(dateTimeText(l.created_at))}</span>
            </p>`).join('') ||
        `<p style="border:none;display:block;padding:40px 0;text-align:center;color:var(--muted)">Nothing logged yet.</p>`}
    `;
});
