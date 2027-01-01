// Writing to the page, and only when something changed.
export const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; if (tag === 'button') e.type = 'button'; return e; };
export const clamp = (a, x, b) => Math.min(b, Math.max(a, x));
export const mix = (a, b, k) => a + (b - a) * k;
export const smooth = (a, b, x) => { const k = clamp(0, (x - a) / (b - a), 1); return k * k * (3 - 2 * k); };
export const set = (node, prop, v) => { if (node['_' + prop] !== v) { node['_' + prop] = v; node.style[prop] = v; } };
export const say = (node, text) => { if (node._text !== text) { node._text = text; node.textContent = text; } };
export const move = (node, x, y, s = 1) => set(node, 'transform', `translate(${x.toFixed(2)}px,${y.toFixed(2)}px)${s === 1 ? '' : ` scale(${s.toFixed(4)})`}`);
export const fade = (node, v) => { const o = clamp(0, v, 1); set(node, 'opacity', o.toFixed(3)); set(node, 'visibility', o < .004 ? 'hidden' : 'visible'); };
