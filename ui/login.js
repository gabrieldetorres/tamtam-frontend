import { $, root, say, onClick, onSubmit } from './kit.js';
import { esc } from '../business/format.js';
import { signIn, sendReset, setPassword, signOutEverywhere } from '../data/auth.js';
import { go } from './router.js';


export function login() {
    root.innerHTML = `
        <form class="box" data-submit="login" novalidate>
            <h1>${esc(window.APP_CONFIG.STALL)}</h1>
            <label for="em" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">Email</label>
            <input id="em" type="email" placeholder="you@example.com" autocomplete="username">
            <label for="pw" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">Password</label>
            <input id="pw" type="password" placeholder="••••••••" autocomplete="current-password">
            <button id="go" style="width:100%;margin-top:8px">Log in</button>
            <p style="border:none;padding-top:14px;justify-content:center">
                <button type="button" class="sec" style="width:100%" data-click="forgot">Forgot password?</button>
            </p>
        </form>`;
}


onSubmit('login', async () => {
    const email = $('#em').value.trim();
    const password = $('#pw').value;


    if (!email || !password) return say('Enter your email and password.');


    $('#go').disabled = true;
    const { error } = await signIn(email, password);
    $('#go').disabled = false;


    if (error) return say(error.message);


    go('pos');
});


onClick('forgot', async () => {
    const email = $('#em').value.trim();
    if (!email) return say('Enter your email first.');


    await sendReset(email);
    say('If that email matches the admin account, a reset link was sent.');
});


export function recovery() {
    root.innerHTML = `
        <form class="box" data-submit="recovery" novalidate>
            <h1 style="font-size:1.3rem">Set new password</h1>
            <label for="p1" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">New password (8+ characters)</label>
            <input id="p1" type="password" placeholder="••••••••" autocomplete="new-password">
            <label for="p2" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">Repeat password</label>
            <input id="p2" type="password" placeholder="••••••••" autocomplete="new-password">
            <button id="go" style="width:100%;margin-top:8px">Save password</button>
        </form>`;
}


onSubmit('recovery', async () => {
    const a = $('#p1').value;


    if (a.length < 8 || a !== $('#p2').value) {
        return say('Passwords must match and be 8+ characters.');
    }


    const { error } = await setPassword(a);
    if (error) return say(error.message);


    await signOutEverywhere();
    location.hash = '';
    login();
});
