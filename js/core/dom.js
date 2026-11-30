// Safe DOM builder. Never uses innerHTML: all text goes through textContent (PRD §10).

const SVG_NS = 'http://www.w3.org/2000/svg';
const FORBIDDEN = new Set(['innerHTML', 'outerHTML', 'srcdoc']);

/**
 * h('a', { href: '#/x', class: 'btn', onClick: fn, aria: { current: 'page' } }, 'teks', childNode)
 */
export function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  applyAttrs(el, attrs);
  append(el, children);
  return el;
}

function applyAttrs(el, attrs) {
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (FORBIDDEN.has(k)) throw new Error(`Attribute ${k} is not allowed`);
    if (k === 'class') el.className = Array.isArray(v) ? v.filter(Boolean).join(' ') : v;
    else if (k === 'text') el.textContent = v;
    else if (k === 'aria') for (const [ak, av] of Object.entries(v)) { if (av !== undefined && av !== null) el.setAttribute(`aria-${ak}`, String(av)); }
    else if (k === 'dataset') Object.assign(el.dataset, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'href' && typeof v === 'string' && /^\s*javascript:/i.test(v)) throw new Error('javascript: URLs are not allowed');
    else if (k in el && typeof v !== 'string' && k !== 'style') el[k] = v;
    else if (k === 'style') throw new Error('Use classes instead of inline style (CSP)');
    else el.setAttribute(k, v === true ? '' : String(v));
  }
}

function append(el, children) {
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
}

/** Lucide icon from the local sprite. Decorative unless a label is given. */
export function icon(name, { label, size } = {}) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', size === 'sm' ? 'icon icon--sm' : 'icon');
  if (label) { svg.setAttribute('role', 'img'); svg.setAttribute('aria-label', label); }
  else svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  const use = document.createElementNS(SVG_NS, 'use');
  use.setAttribute('href', `./assets/icons/sprite.svg#i-${name}`);
  svg.append(use);
  return svg;
}

/** Arabic text node: lang=ar dir=rtl always (FR-07, FR-10). */
export function arabic(text, tag = 'p') {
  return h(tag, { lang: 'ar', dir: 'rtl' }, text);
}

export function clear(el) {
  el.replaceChildren();
  return el;
}

/** Replace children, skipping null/false like h() does. */
export function fill(el, ...children) {
  el.replaceChildren();
  append(el, children);
  return el;
}
