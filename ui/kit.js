
import { esc } from '../business/format.js';
import { hooks } from '../data/api.js';

export const root = document.getElementById('app');
export const $ = s => document.querySelector(s);

hooks.slow = () => {
    const b = $('#busy');
    if (b) b.hidden = false;
};

hooks.done = () => {
    const b = $('#busy');
    if (b) b.hidden = true;
};

const registry = { click: {}, input: {}, change: {}, submit: {} };

export const onClick = (name, fn) => { registry.click[name] = fn; };
export const onInput = (name, fn) => { registry.input[name] = fn; };
export const onChange = (name, fn) => { registry.change[name] = fn; };
export const onSubmit = (name, fn) => { registry.submit[name] = fn; };

for (const type of Object.keys(registry)) {
    document.addEventListener(type, e => {
        const el = e.target instanceof Element
            ? e.target.closest(`[data-${type}]`)
            : null;

        if (!el || el.disabled) return;

        if (type === 'submit') e.preventDefault();

        const fn = registry[type][el.dataset[type]];
        if (fn) Promise.resolve().then(() => fn(el, e)).catch(showError);
    });
}

export function dlg(title, fields = [], o = {}) {
    const ok = o.ok || 'OK';
    const cancel = o.cancel !== false;

    return new Promise(resolve => {
        const ov = document.createElement('div');
        ov.className = 'ov';

        ov.innerHTML = `
            <form class="md" novalidate>
                <h3>${esc(title)}</h3>

                ${fields.map((f, i) => `
                    <label>
                        ${esc(f.label)}

                        ${f.type === 'select'
                            ? `<select name="f${i}">
                                ${(f.options || []).map(x => `
                                    <option value="${esc(x.v)}"
                                        ${x.v == f.value ? 'selected' : ''}>
                                        ${esc(x.t)}
                                    </option>
                                `).join('')}
                              </select>`
                            : `<input
                                name="f${i}"
                                type="${f.type || 'text'}"
                                ${f.type === 'number' ? 'step="any" inputmode="decimal"' : ''}
                                ${f.placeholder ? `placeholder="${esc(f.placeholder)}"` : ''}
                                value="${esc(f.value ?? '')}"
                                ${f.req ? 'required' : ''}
                                ${f.inputmode ? `inputmode="${esc(f.inputmode)}"` : ''}
                                aria-describedby="f${i}-error"
                            >`
                        }

                        ${f.type === 'select' ? '' : `
                            <small
                                id="f${i}-error"
                                class="field-error"
                                role="alert"
                                hidden
                            ></small>
                        `}
                    </label>
                `).join('')}

                <div class="row">
                    ${cancel
                        ? '<button type="button" class="sec" id="dx">Cancel</button>'
                        : ''}
                    <button type="submit" id="dok">${esc(ok)}</button>
                </div>
            </form>
        `;

        document.body.appendChild(ov);

        const form = ov.querySelector('form');
        const close = v => {
            ov.remove();
            resolve(v);
        };

        function validateField(i, finalCheck = false) {
            const f = fields[i];
            const control = form.elements['f' + i];

            if (!control) return true;

            const value = control.value;
            let message = '';

            const validator = finalCheck
                ? (f.finalValidate || f.validate)
                : f.validate;

            if (validator && !validator(value)) {
                message = f.error || 'Please enter a valid value.';
            }

            if (!value.trim() && f.req) {
                message = f.requiredMessage || `${f.label} is required.`;
            }

            const error = ov.querySelector(`#f${i}-error`);

            if (error) {
                error.textContent = message;
                error.hidden = !message;
            }

            control.classList.toggle('input-invalid', Boolean(message));
            control.setAttribute('aria-invalid', message ? 'true' : 'false');

            return !message;
        }

        fields.forEach((f, i) => {
            const control = form.elements['f' + i];

            if (control && f.validate) {
                control.addEventListener('input', () => {
                    validateField(i, false);
                });
            }
        });

        form.onsubmit = e => {
            e.preventDefault();

            let valid = true;

            fields.forEach((_, i) => {
                if (!validateField(i, true)) valid = false;
            });

            if (!valid) {
                const firstInvalid = form.querySelector('.input-invalid');
                firstInvalid?.focus();
                return;
            }

            close(fields.map((_, i) => form.elements['f' + i].value));
        };

        if (cancel) {
            ov.querySelector('#dx').onclick = () => close(null);
            ov.onkeydown = e => {
                if (e.key === 'Escape') close(null);
            };
        }

        (form.querySelector('input,select') || form.querySelector('#dok')).focus();
    });
}

export const say = message =>
    dlg(message, [], { cancel: false }).then(() => {});

export const sure = message =>
    dlg(message, [], { ok: 'Yes' }).then(v => v !== null);

export function showError(err) {
    if (err?.status === 401) return;
    return say(err?.message || 'Something went wrong. Please try again.');
}
