// Fiqh decision-tree navigation (FR-13). Pure. Only curated nodes are ever shown;
// no free-text input, no generated rulings. Choices live in memory only (not stored).

export function createNavigator(tree) {
  const byId = new Map(tree.nodes.map((n) => [n.id, n]));
  const path = [{ nodeId: tree.rootId, choice: null }];
  return {
    current: () => byId.get(path.at(-1).nodeId),
    trail: () => path.slice(1).map((p) => p.choice),
    depth: () => path.length - 1,
    choose(index) {
      const node = byId.get(path.at(-1).nodeId);
      const opt = node?.options?.[index];
      if (!opt || !byId.has(opt.nextId)) return false;
      path.push({ nodeId: opt.nextId, choice: opt.label });
      return true;
    },
    back() { if (path.length > 1) { path.pop(); return true; } return false; },
    restart() { path.length = 1; },
  };
}
