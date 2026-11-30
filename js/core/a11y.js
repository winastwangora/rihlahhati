import { h } from './dom.js';

let live;
/** Announce to screen readers via a polite live region. */
export function announce(message) {
  live ||= document.getElementById('live-region');
  if (!live) return;
  live.textContent = '';
  // Next frame so repeated identical messages are still read.
  requestAnimationFrame(() => { live.textContent = message; });
}

/** Move focus to the page heading after route change. */
export function focusHeading(root) {
  const target = root.querySelector('h1') || root;
  if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
  target.focus({ preventScroll: false });
}

/**
 * Accessible confirm dialog using native <dialog>. Restores focus to the opener.
 * Resolves true/false. Destructive actions must use this (PRD §6.2).
 */
export function confirmDialog({ title, message, confirmLabel = 'Ya', cancelLabel = 'Batal', destructive = false }) {
  const opener = document.activeElement;
  return new Promise((resolve) => {
    const titleId = `dlg-${Math.random().toString(36).slice(2)}`;
    const cancel = h('button', { type: 'button', class: 'btn btn--secondary', value: 'cancel' }, cancelLabel);
    const ok = h('button', { type: 'button', class: destructive ? 'btn btn--danger' : 'btn', value: 'ok' }, confirmLabel);
    const dlg = h('dialog', { class: 'dialog', aria: { labelledby: titleId } },
      h('h2', { id: titleId }, title),
      message ? h('p', {}, message) : null,
      h('div', { class: 'dialog__actions' }, cancel, ok),
    );
    let answer = false;
    cancel.addEventListener('click', () => { answer = false; dlg.close(); });
    ok.addEventListener('click', () => { answer = true; dlg.close(); });
    dlg.addEventListener('close', () => {
      dlg.remove();
      if (opener && typeof opener.focus === 'function') opener.focus();
      resolve(answer);
    });
    document.body.append(dlg);
    dlg.showModal();
    cancel.focus(); // safe default for destructive dialogs
  });
}

/** Informational dialog with a single close button. */
export function infoDialog({ title, paragraphs = [], closeLabel = 'Tutup' }) {
  const opener = document.activeElement;
  return new Promise((resolve) => {
    const titleId = `dlg-${Math.random().toString(36).slice(2)}`;
    const close = h('button', { type: 'button', class: 'btn' }, closeLabel);
    const dlg = h('dialog', { class: 'dialog', aria: { labelledby: titleId } },
      h('h2', { id: titleId }, title),
      paragraphs.map((p) => h('p', {}, p)),
      h('div', { class: 'dialog__actions' }, close),
    );
    close.addEventListener('click', () => dlg.close());
    dlg.addEventListener('close', () => {
      dlg.remove();
      if (opener && typeof opener.focus === 'function') opener.focus();
      resolve();
    });
    document.body.append(dlg);
    dlg.showModal();
    close.focus();
  });
}

/** Text prompt dialog. Resolves the new value, or null if cancelled. */
export function promptDialog({ title, label, value = '', confirmLabel = 'Simpan', maxlength = 200 }) {
  const opener = document.activeElement;
  return new Promise((resolve) => {
    const id = `dlg-${Math.random().toString(36).slice(2)}`;
    const input = h('input', { id: `${id}-in`, class: 'input', value, maxlength, autocomplete: 'off' });
    let result = null;
    const form = h('form', { method: 'dialog' },
      h('h2', { id }, title),
      h('div', { class: 'field' }, h('label', { for: `${id}-in` }, label), input),
      h('div', { class: 'dialog__actions' },
        h('button', { type: 'button', class: 'btn btn--secondary', onClick: () => dlg.close() }, 'Batal'),
        h('button', { type: 'submit', class: 'btn' }, confirmLabel)),
    );
    form.addEventListener('submit', (e) => { e.preventDefault(); result = input.value; dlg.close(); });
    const dlg = h('dialog', { class: 'dialog', aria: { labelledby: id } }, form);
    dlg.addEventListener('close', () => {
      dlg.remove();
      if (opener && typeof opener.focus === 'function') opener.focus();
      resolve(result);
    });
    document.body.append(dlg);
    dlg.showModal();
    input.focus();
    input.select();
  });
}
