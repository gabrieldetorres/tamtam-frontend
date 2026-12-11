/* ui/router.js - the screen registry and the bottom navigation bar */


import { $, root, onClick } from './kit.js';
import { esc } from '../business/format.js';
import { signOut } from '../data/auth.js';


// SVG icons — simple line icons, clear for adult users, no emoji ambiguity
const icons = {
    pos: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
    products: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`,
    customers: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`,
    stock: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/></svg>`,
    reports: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>`,
    audit: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`,
    exit: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>`,
};


const tabs = [
    ['pos', 'Order'],
    ['products', 'Menu'],
    ['customers', 'Customers'],
    ['stock', 'Stock'],
    ['reports', 'Reports'],
    ['audit', 'Log'],
];


const views = {};
let current = 'pos';


// each screen file registers itself: register('pos', async () => {...})
export const register = (name, fn) => { views[name] = fn; };


export async function go(name, arg) {
    current = name;


    root.innerHTML = `
        <main id="m"><p style="justify-content:center;color:var(--muted)">Loading…</p></main>
        <nav>
            ${tabs.map(t => `
                <button class="${t[0] === name ? 'on' : ''}" data-click="nav" data-v="${t[0]}"
                        aria-label="${t[1]}" aria-current="${t[0] === name ? 'page' : 'false'}"
                        title="${t[1]}">
                    ${icons[t[0]]}<small>${t[1]}</small>
                </button>`).join('')}
            <button data-click="exit" aria-label="Exit" title="Exit">${icons.exit}<small>Exit</small></button>
        </nav>`;


    try {
        await views[name](arg);
    } catch (err) {
        if (err?.status === 401) return;
        $('#m').innerHTML = `
            <div style="text-align:center;padding:40px 0">
                <p style="border:none;display:block;font-size:1rem;color:var(--muted);margin-bottom:16px">
                    ${esc(err?.message || 'Something went wrong.')}
                </p>
                <button data-click="retry">Try again</button>
            </div>`;
    }
}


onClick('nav', el => {
    go(el.dataset.v);
});
onClick('retry', () => go(current));
onClick('exit', () => {
    signOut();
});
