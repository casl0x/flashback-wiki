// Place les groupes de l'organigramme : trois bandes (services publics, entreprises, groupes),
// puis un ordre dans chaque bande qui rapproche les groupes liés pour limiter les croisements.
import type { GroupeType } from "@/lib/groupe-types";

export const ORGA = { width: 1232, nodeW: 190, nodeH: 92, row: 170, top: 116, perRow: 4 } as const;

const BANDS: { title: string; types: GroupeType[] }[] = [
  { title: "Services publics", types: ["SERVICE_PUBLIC"] },
  { title: "Entreprises", types: ["ENTREPRISE"] },
  { title: "Groupes et associations", types: ["GROUPE", "ASSOCIATION"] },
];

type Node = { id: string; nom: string; type: GroupeType };
type Edge = { id: string; a: string; b: string };
export type Band = { title: string; y: number; height: number };
export type Placed = { x: number; y: number };
export type Trait = {
  id: string;
  d: string;
  mx: number;
  my: number;
  /** Point où le trait touche la carte du second groupe, et sa direction en degrés (flèche). */
  tip: { x: number; y: number; angle: number };
};

export function layoutOrganigramme(nodes: Node[], edges: Edge[]) {
  const near = new Map<string, string[]>();
  for (const e of edges) {
    near.set(e.a, [...(near.get(e.a) ?? []), e.b]);
    near.set(e.b, [...(near.get(e.b) ?? []), e.a]);
  }
  const bands = BANDS.map((b) => ({
    title: b.title,
    list: nodes.filter((n) => b.types.includes(n.type)).sort((x, y) => x.nom.localeCompare(y.nom, "fr")),
  })).filter((b) => b.list.length > 0);

  const pos = new Map<string, Placed>();
  // Décalage horizontal de chaque rangée, en fraction de pas.
  const shifts = new Map<string, number>();
  const rowKeys = new Set<string>();
  const place = () => {
    const out: Band[] = [];
    let y = 0;
    for (const b of bands) {
      const rows = Math.ceil(b.list.length / ORGA.perRow);
      // Rangées équilibrées : 5 groupes font 3 + 2, pas 4 + 1.
      const size = Math.ceil(b.list.length / rows);
      b.list.forEach((n, i) => {
        const row = Math.floor(i / size);
        const count = Math.min(size, b.list.length - row * size);
        const step = ORGA.width / count;
        const key = `${b.title}-${row}`;
        rowKeys.add(key);
        const room = (step - ORGA.nodeW) / 2 - 12;
        const shift = (shifts.get(key) ?? 0) * Math.max(0, room);
        pos.set(n.id, {
          x: step * ((i % size) + 0.5) + shift,
          y: y + ORGA.top + row * ORGA.row,
        });
      });
      const height = ORGA.top + (rows - 1) * ORGA.row + ORGA.nodeH / 2 + 46;
      out.push({ title: b.title, y, height });
      y += height;
    }
    return { out, height: y };
  };

  let placed = place();
  // Barycentres : chaque groupe se range vers la moyenne de ses voisins.
  for (let pass = 0; pass < 6; pass++) {
    for (const b of pass % 2 ? [...bands].reverse() : bands) {
      const score = new Map(
        b.list.map((n) => {
          const xs = (near.get(n.id) ?? []).map((k) => pos.get(k)?.x).filter((x): x is number => x != null);
          return [n.id, xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : pos.get(n.id)!.x];
        }),
      );
      b.list.sort((x, y) => score.get(x.id)! - score.get(y.id)! || x.nom.localeCompare(y.nom, "fr"));
      placed = place();
    }
  }

  // Un trait qui passe derrière une carte se lit mal : on décale les rangées pour en laisser le moins possible.
  const hidden = () => {
    let n = 0;
    for (const e of edges) {
      const a = pos.get(e.a);
      const b = pos.get(e.b);
      if (!a || !b || a.y === b.y) continue;
      for (const [k, c] of pos) {
        if (k === e.a || k === e.b || (c.y - a.y) * (c.y - b.y) >= 0) continue;
        const x = a.x + ((c.y - a.y) / (b.y - a.y)) * (b.x - a.x);
        const d = Math.abs(x - c.x);
        if (d < ORGA.nodeW / 2 + 14) n += 1 + (ORGA.nodeW / 2 - d) / ORGA.nodeW;
      }
    }
    return n;
  };
  const crossings = () => {
    const seg = edges.flatMap((e) => {
      const a = pos.get(e.a);
      const b = pos.get(e.b);
      return a && b ? [{ e, a, b }] : [];
    });
    const side = (p: Placed, q: Placed, r: Placed) => Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x));
    let n = 0;
    for (let i = 0; i < seg.length; i++)
      for (let j = i + 1; j < seg.length; j++) {
        const [s, t] = [seg[i], seg[j]];
        if ([t.e.a, t.e.b].includes(s.e.a) || [t.e.a, t.e.b].includes(s.e.b)) continue;
        if (side(s.a, s.b, t.a) !== side(s.a, s.b, t.b) && side(t.a, t.b, s.a) !== side(t.a, t.b, s.b)) n++;
      }
    const length = seg.reduce((sum, { a, b }) => sum + Math.hypot(a.x - b.x, a.y - b.y), 0);
    return n + length / 1500;
  };
  const cost = () => hidden() * 3 + crossings();
  let best = cost();
  const improves = () => {
    placed = place();
    const c = cost();
    if (c >= best - 0.01) return false;
    best = c;
    return true;
  };
  for (let pass = 0; pass < 3; pass++) {
    const before = best;
    for (const { list } of bands) {
      for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) {
          [list[i], list[j]] = [list[j], list[i]];
          if (!improves()) [list[i], list[j]] = [list[j], list[i]];
        }
    }
    for (const key of rowKeys) {
      let keep = shifts.get(key) ?? 0;
      for (const v of [0, -0.5, 0.5, -1, 1]) {
        shifts.set(key, v);
        if (improves()) keep = v;
      }
      shifts.set(key, keep);
    }
    if (before - best < 0.01) break;
  }
  placed = place();

  // Traits droits ; un arc sous les cartes quand un autre groupe se trouve entre les deux.
  const labels: Placed[] = [];
  const free = (p: Placed) =>
    labels.every((l) => Math.abs(l.x - p.x) > 104 || Math.abs(l.y - p.y) > 32) &&
    [...pos.values()].every(
      (n) => Math.abs(n.x - p.x) > ORGA.nodeW / 2 + 40 || Math.abs(n.y - p.y) > ORGA.nodeH / 2 + 12,
    );
  const traits: Trait[] = [];
  for (const e of edges) {
    const a = pos.get(e.a);
    const b = pos.get(e.b);
    if (!a || !b) continue;
    const between = [...pos.entries()].some(
      ([k, n]) =>
        k !== e.a && k !== e.b && a.y === b.y && n.y === a.y && n.x > Math.min(a.x, b.x) && n.x < Math.max(a.x, b.x),
    );
    const bend = between ? ORGA.nodeH + 46 : 0;
    const c = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 + bend };
    const at = (t: number): Placed => ({
      x: (1 - t) ** 2 * a.x + 2 * t * (1 - t) * c.x + t * t * b.x,
      y: (1 - t) ** 2 * a.y + 2 * t * (1 - t) * c.y + t * t * b.y,
    });
    const spot = [0.5, 0.42, 0.58, 0.35, 0.65, 0.3, 0.7].map(at).find(free) ?? at(0.5);
    labels.push(spot);
    // Direction d'arrivée sur b : depuis a, ou depuis le creux de l'arc.
    const from = bend ? c : a;
    const [dx, dy] = [b.x - from.x, b.y - from.y];
    const cut = Math.min(ORGA.nodeW / 2 / Math.abs(dx || 1e-6), ORGA.nodeH / 2 / Math.abs(dy || 1e-6));
    traits.push({
      tip: { x: b.x - dx * cut, y: b.y - dy * cut, angle: (Math.atan2(dy, dx) * 180) / Math.PI },
      id: e.id,
      d: bend ? `M${a.x} ${a.y} Q${c.x} ${c.y} ${b.x} ${b.y}` : `M${a.x} ${a.y} L${b.x} ${b.y}`,
      mx: spot.x,
      my: spot.y,
    });
  }
  return { bands: placed.out, height: placed.height, pos, traits };
}
