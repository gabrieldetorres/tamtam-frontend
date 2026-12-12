
import { $, root, say, onClick, onSubmit } from './kit.js';
import { esc } from '../business/format.js';
import { signIn, sendReset, setPassword, signOutEverywhere } from '../data/auth.js';
import { go } from './router.js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmail(value) {
    const email = value.trim();

    if (!email) return 'Email is required.';
    if (!EMAIL_PATTERN.test(email)) return 'Please enter a valid email address.';

    return '';
}

function validatePassword(value) {
    if (!value) return 'Password is required.';

    if (value.length < 8) {
        return 'Password must be at least 8 characters long.';
    }

    return '';
}

function showFieldError(input, error, message) {
    const invalid = Boolean(message);

    input.style.borderColor = invalid ? '#dc2626' : '';
    input.setAttribute('aria-invalid', String(invalid));

    error.textContent = message;
    error.style.display = invalid ? 'block' : 'none';
}

function setupLoginValidation() {
    const email = $('#em');
    const password = $('#pw');

    const emailError = $('#em-error');
    const passwordError = $('#pw-error');

    // Validate email while typing and when leaving the field.
    email.addEventListener('input', () => {
        const message = email.dataset.touched === 'true' || email.value
            ? validateEmail(email.value)
            : '';

        showFieldError(email, emailError, message);
    });

    email.addEventListener('blur', () => {
        email.dataset.touched = 'true';
        showFieldError(email, emailError, validateEmail(email.value));
    });

    // Validate password while typing and when leaving the field.
    password.addEventListener('input', () => {
        const message = password.dataset.touched === 'true' || password.value
            ? validatePassword(password.value)
            : '';

        showFieldError(password, passwordError, message);
    });

    password.addEventListener('blur', () => {
        password.dataset.touched = 'true';
        showFieldError(password, passwordError, validatePassword(password.value));
    });

    // Show / hide password.
    $('#pw-toggle').addEventListener('click', () => {
        const button = $('#pw-toggle');
        const showing = password.type === 'text';

        password.type = showing ? 'password' : 'text';
        button.textContent = showing ? 'Show' : 'Hide';
        button.setAttribute(
            'aria-label',
            showing ? 'Show password' : 'Hide password'
        );
    });
}

export function login() {
    root.innerHTML = `
        <form class="box" data-submit="login" novalidate>
            <h1>${esc(window.APP_CONFIG.STALL)}</h1>

            <label for="em" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">
                Email
            </label>

            <input
                id="em"
                type="email"
                placeholder="you@example.com"
                autocomplete="username"
                aria-describedby="em-error"
            >

            <small
                id="em-error"
                style="display:none;color:#dc2626;font-size:.8rem;margin:4px 0 10px"
            ></small>

            <label for="pw" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">
                Password
            </label>

            <div style="position:relative">
                <input
                    id="pw"
                    type="password"
                    placeholder="••••••••"
                    autocomplete="current-password"
                    aria-describedby="pw-error"
                    style="padding-right:65px"
                >

                <button
                    id="pw-toggle"
                    type="button"
                    class="sec"
                    aria-label="Show password"
                    style="position:absolute;right:5px;top:50%;transform:translateY(-50%);padding:6px 10px"
                >
                    Show
                </button>
            </div>

            <small
                id="pw-error"
                style="display:none;color:#dc2626;font-size:.8rem;margin:4px 0 10px"
            ></small>

            <button id="go" style="width:100%;margin-top:8px">
                Log in
            </button>

            <p style="border:none;padding-top:14px;justify-content:center">
                <button type="button" class="sec" style="width:100%" data-click="forgot">
                    Forgot password?
                </button>
            </p>
        </form>
    `;

    setupLoginValidation();
}

onSubmit('login', async () => {
    const emailInput = $('#em');
    const passwordInput = $('#pw');

    const emailError = $('#em-error');
    const passwordError = $('#pw-error');

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    // Mark both fields as touched when submitting.
    emailInput.dataset.touched = 'true';
    passwordInput.dataset.touched = 'true';

    const emailMessage = validateEmail(email);
    const passwordMessage = validatePassword(password);

    showFieldError(emailInput, emailError, emailMessage);
    showFieldError(passwordInput, passwordError, passwordMessage);

    if (emailMessage || passwordMessage) {
        if (emailMessage) {
            emailInput.focus();
        } else {
            passwordInput.focus();
        }

        return;
    }

    const button = $('#go');

    button.disabled = true;
    button.textContent = 'Signing in...';

    try {
        const { error } = await signIn(email, password);

        if (error) {
            return say('Email or password is incorrect. Please try again.');
        }

        go('pos');
    } catch (error) {
        say('Unable to sign in. Please check your internet connection and try again.');
    } finally {
        if ($('#go')) {
            $('#go').disabled = false;
            $('#go').textContent = 'Log in';
        }
    }
});

onClick('forgot', async () => {
    const emailInput = $('#em');
    const emailError = $('#em-error');

    const email = emailInput.value.trim();
    const message = validateEmail(email);

    emailInput.dataset.touched = 'true';
    showFieldError(emailInput, emailError, message);

    if (message) {
        emailInput.focus();
        return;
    }

    try {
        const { error } = await sendReset(email);

        if (error) {
            return say('Unable to send the reset email. Please try again.');
        }

        say('If that email matches the admin account, a reset link was sent.');
    } catch (error) {
        say('Unable to send the reset email. Please check your connection.');
    }
});

export function recovery() {
    root.innerHTML = `
        <form class="box" data-submit="recovery" novalidate>
            <h1 style="font-size:1.3rem">Set new password</h1>

            <label for="p1" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">
                New password (8+ characters)
            </label>

            <input id="p1" type="password" placeholder="••••••••" autocomplete="new-password">

            <label for="p2" style="display:block;font-size:.85rem;font-weight:600;color:var(--ink2);margin-bottom:2px">
                Repeat password
            </label>

            <input id="p2" type="password" placeholder="••••••••" autocomplete="new-password">

            <button id="go" style="width:100%;margin-top:8px">
                Save password
            </button>
        </form>
    `;
}

onSubmit('recovery', async () => {
    const a = $('#p1').value;

    if (a.length < 8 || a !== $('#p2').value) {
        return say('Passwords must match and be 8+ characters.');
    }

    const button = $('#go');
    button.disabled = true;
    button.textContent = 'Saving...';

    try {
        const { error } = await setPassword(a);

        if (error) {
            return say(error.message);
        }

        await signOutEverywhere();

        location.hash = '';
        login();
    } catch (error) {
        say('Unable to update password. Please try again.');
    } finally {
        if ($('#go')) {
            $('#go').disabled = false;
            $('#go').textContent = 'Save password';
        }
    }
});
