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

/** Coloured icon chip: tone = teal | saffron | sky | rose | violet. Decorative. */
export function iconChip(name, tone = 'teal') {
  const chip = h('span', { class: 'icon-chip', dataset: { tone }, aria: { hidden: 'true' } });
  chip.append(icon(name));
  return chip;
}

/**
 * Circular SVG progress ring. Accessible as an image with a text label.
 * segments > 0 draws separated arcs (e.g. 7 for tawaf/sa'i).
 */
export function ring({ value, max, size = 56, stroke = 6, label, text, tone, segments = 0, className = '' }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
  svg.setAttribute('aria-hidden', 'true');
  const mk = (cls, extra = {}) => {
    const el = document.createElementNS(SVG_NS, 'circle');
    el.setAttribute('cx', size / 2); el.setAttribute('cy', size / 2); el.setAttribute('r', r);
    el.setAttribute('class', cls); el.setAttribute('stroke-width', stroke);
    for (const [k, v] of Object.entries(extra)) el.setAttribute(k, v);
    svg.append(el);
    return el;
  };
  if (segments > 0) {
    const gap = Math.min(10, c / segments / 4);
    const seg = c / segments - gap;
    for (let i = 0; i < segments; i++) {
      const filled = i < Math.round(pct * segments);
      mk(filled ? 'ring__bar ring__seg is-on' : 'ring__track ring__seg', {
        'stroke-dasharray': `${seg} ${c - seg}`,
        'stroke-dashoffset': String(-(i * (seg + gap))),
        'stroke-linecap': 'butt',
      });
    }
  } else {
    mk('ring__track');
    mk('ring__bar', { 'stroke-dasharray': String(c), 'stroke-dashoffset': String(c * (1 - pct)) });
  }
  const wrap = label === false
    ? h('span', { class: ['ring', className], aria: { hidden: 'true' }, dataset: tone ? { tone } : {} })
    : h('span', { class: ['ring', className], role: 'img', aria: { label: label || `${value} dari ${max}` }, dataset: tone ? { tone } : {} });
  wrap.append(svg);
  if (text !== undefined) wrap.append(h('span', { class: 'ring__label', aria: { hidden: 'true' } }, text));
  return wrap;
}
