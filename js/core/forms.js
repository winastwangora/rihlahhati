// Small accessible form helpers (labels always visible, errors linked via aria-describedby).
import { h } from './dom.js';

let seq = 0;
const nextId = (p) => `${p}-${++seq}`;

export function textField({ label, name, value = '', type = 'text', hint, error, required, maxlength, lang, dir, autocomplete = 'off', inputmode, rows }) {
  const id = nextId(name);
  const hintId = hint ? `${id}-hint` : null;
  const errId = error ? `${id}-err` : null;
  const attrs = {
    id, name, value: value ?? '', required, maxlength, lang, dir, autocomplete, inputmode,
    class: 'input', aria: { describedby: [hintId, errId].filter(Boolean).join(' ') || undefined, invalid: error ? 'true' : undefined },
  };
  const control = rows ? h('textarea', { ...attrs, rows, value: undefined }, value ?? '') : h('input', { ...attrs, type });
  return h('div', { class: 'field' },
    h('label', { for: id }, label, required ? h('span', { aria: { hidden: 'true' } }, ' *') : null),
    control,
    hint ? h('p', { class: 'field__hint', id: hintId }, hint) : null,
    error ? h('p', { class: 'field__error', id: errId }, error) : null,
  );
}

export function selectField({ label, name, value, options, hint }) {
  const id = nextId(name);
  return h('div', { class: 'field' },
    h('label', { for: id }, label),
    h('select', { id, name, class: 'input' }, options.map(([v, t]) => h('option', { value: v, selected: v === value }, t))),
    hint ? h('p', { class: 'field__hint' }, hint) : null,
  );
}

/** Read a form into a nested object using dotted names: "hotel.makkah.name". */
export function readForm(form) {
  const out = {};
  for (const el of form.elements) {
    if (!el.name || el.disabled) continue;
    if ((el.type === 'checkbox' || el.type === 'radio') && !el.checked) continue;
    const parts = el.name.split('.');
    let o = out;
    parts.slice(0, -1).forEach((p) => { o = o[p] ||= {}; });
    o[parts.at(-1)] = el.type === 'checkbox' ? true : el.value;
  }
  return out;
}
