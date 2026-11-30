// Hash router — PRD §4: works on any static host without rewrites.

/** Compile '/belajar/:moduleId' into a matcher. Pure; unit-tested. */
export function compile(pattern) {
  const keys = [];
  const src = pattern
    .replace(/\/+$/, '')
    .split('/')
    .map((seg) => {
      if (seg.startsWith(':')) { keys.push(seg.slice(1)); return '([^/]+)'; }
      return seg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    })
    .join('/');
  const re = new RegExp(`^${src || ''}/?$`);
  return (path) => {
    const m = re.exec(path);
    if (!m) return null;
    const params = {};
    keys.forEach((k, i) => {
      try { params[k] = decodeURIComponent(m[i + 1]); } catch { params[k] = m[i + 1]; }
    });
    return params;
  };
}

/** '#/belajar/m01?x=1' -> { path: '/belajar/m01', query: URLSearchParams } */
export function parseHash(hash) {
  let h = (hash || '').replace(/^#/, '');
  if (!h.startsWith('/')) h = '/' + h;
  const qi = h.indexOf('?');
  const path = (qi === -1 ? h : h.slice(0, qi)).replace(/\/{2,}/g, '/');
  const query = new URLSearchParams(qi === -1 ? '' : h.slice(qi + 1));
  return { path: path.length > 1 ? path.replace(/\/$/, '') : path, query };
}

export function createRouter(routes, { notFound } = {}) {
  const table = routes.map((r) => ({ ...r, match: compile(r.path) }));
  return {
    resolve(hash) {
      const { path, query } = parseHash(hash);
      for (const r of table) {
        const params = r.match(path);
        if (params) return { route: r, params, query, path };
      }
      return { route: notFound, params: {}, query, path };
    },
  };
}

export function navigate(path) {
  const target = '#' + path;
  if (location.hash === target) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = target;
}
