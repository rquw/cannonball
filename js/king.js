// Small pictures made of squares. The king is seen from the front and has the same 9 by 14 blocks as in the game.
import { COLORS } from "./render.js";
const INK = "#14120F", MAP = [".G..G..G.", ".GGGGGGG.", ".GGGCGGG.", ".SSSSSSS.", ".SSKSKSS.", ".SWSSSWS.", ".SWWWWWS.", ".WWWWWWW.", ".CCWWWCC.", ".CCCWCCC.", ".CCCWCCC.", ".CCCWCCC.", "CCCCWCCCC", "WWKWWWKWW"];
const ASK = [".........", ".........", ".........", ".........", "..WWWWW..", ".WW...WW.", "......WW.", "....WWW..", "....WW...", ".........", "....WW..."], HAND = ["...11......", "...11......", "...11......", "...11......", "...1111....", "...1111111.", "11.11111111", "11111111111", ".1111111111", ".1111111111", "..111111111", "..11111111.", "...1111111.", "...1111111."];
export const mix = (a, b, f) => "#" + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - f) + parseInt(b.slice(i, i + 2), 16) * f).toString(16).padStart(2, "0")).join("");
const cells = (map, ok) => map.flatMap((r, y) => [...r].map((z, x) => ok(z, x) ? `M${x} ${y}h1v1h-1z` : "")).join(""), BODY = cells(MAP, z => z !== "."), cache = new Map();
const tone = c => ({ G: "#FFCB1F", S: "#F3C6A0", W: "#FFFFFF", K: INK, C: c }), svg = (w, h, inside) => `<svg viewBox="-1 -1 ${w + 2} ${h + 2}" shape-rendering="crispEdges" aria-hidden="true">${inside}</svg>`, edge = (d, c = INK) => `<path d="${d}" fill="${c}" stroke="${c}" stroke-width="2"/>`;
const keep = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
/** all blocks in their colours, a bit darker on one side */
const full = (c, line, pale = 0) => { const t = tone(COLORS[c]); for (const k in t) t[k] = mix(t[k], "#FFFFFF", pale); return svg(9, 14, edge(BODY, line) + Object.keys(t).map(k => `<path d="${cells(MAP, (z, x) => z === k && x < 7)}" fill="${t[k]}"/><path d="${cells(MAP, (z, x) => z === k && x > 6)}" fill="${mix(t[k], INK, 0.2 - pale * 0.2)}"/>`).join("")); };
/** the king in the colour of player c */
export const king = c => keep("k" + c, () => full(c, INK));
/** a place where my king could stand */
export const ghost = c => keep("g" + c, () => full(c, "#FFFFFF", 0.58));
/** a place where somebody else's king could stand */
export const shadow = c => keep("s" + c, () => svg(9, 14, edge(BODY) + `<path d="${BODY}" fill="${mix(COLORS[c], INK, 0.45)}"/><path d="${cells(ASK, z => z === "W")}" fill="#fff"/>`));
export const hand = () => keep("h", () => { const d = cells(HAND, z => z === "1"); return svg(11, 14, edge(d) + `<path d="${d}" fill="#fff"/><path d="M5 5v3M7 5v3M9 6v2" stroke="${INK}" stroke-width=".7"/>`); });
/** the same on a canvas: x, y is the middle between his feet, s the size of one block */
export function drawKing(g, x, y, s, c) {
  const t = tone(COLORS[c]), a = x - 4.5 * s, b = y - 14 * s, e = s * 0.9; g.fillStyle = INK; MAP.forEach((r, j) => [...r].forEach((z, i) => z !== "." && g.fillRect(a + i * s - e, b + j * s - e, s + 2 * e, s + 2 * e))); MAP.forEach((r, j) => [...r].forEach((z, i) => { if (z === ".") return; g.fillStyle = i > 6 ? mix(t[z], INK, 0.2) : t[z]; g.fillRect(a + i * s - 0.2, b + j * s - 0.2, s + 0.4, s + 0.4); }));
}
