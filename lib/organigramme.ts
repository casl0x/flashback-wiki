// Place les groupes de l'organigramme en réseau : les groupes liés s'attirent, les autres se repoussent.
// Le tirage est fixe (même liste, même dessin) : le schéma ne bouge pas d'une visite à l'autre.

export const ORGA = { width: 900, minHeight: 600 } as const;

/** Place prise sous un rond par le nom et le nombre de membres. */
const LABEL = { h: 52, half: 82 } as const;

/** `chars` : longueur du texte affiché sous le rond, pour que les traits s'arrêtent avant. */
type Node = { id: string; members: number; chars: number };
type Edge = { id: string; a: string; b: string };
export type Placed = { x: number; y: number; r: number };
/** Trait d'un bord de rond à l'autre ; `angle` est sa direction en degrés (flèche). */
export type Trait = { id: string; x1: number; y1: number; x2: number; y2: number; angle: number };

/** Rayon : grandit avec le nombre de membres, sans qu'un très gros groupe écrase les autres. */
const radius = (members: number) => Math.round(Math.min(60, 28 + Math.sqrt(members) * 2.6));

function random(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function layoutOrganigramme(nodes: Node[], edges: Edge[]) {
  const n = nodes.length;
  const height = Math.max(ORGA.minHeight, 300 + n * 40);
  const index = new Map(nodes.map((x, i) => [x.id, i]));
  // Beaucoup de groupes : des ronds un peu plus petits laissent de la place aux traits.
  const scale = n > 40 ? 0.7 : n > 20 ? 0.82 : 1;
  const r = nodes.map((x) => Math.round(radius(x.members) * scale));
  const links = edges.flatMap((e) => {
    const a = index.get(e.a);
    const b = index.get(e.b);
    return a === undefined || b === undefined ? [] : [[a, b] as const];
  });
  const clamp = (p: { x: number; y: number }, i: number) => {
    const side = Math.max(r[i], LABEL.half) + 10;
    p.x = Math.min(ORGA.width - side, Math.max(side, p.x));
    p.y = Math.min(height - r[i] - LABEL.h - 12, Math.max(r[i] + 20, p.y));
  };
  const ideal = Math.min(300, Math.sqrt((ORGA.width * height) / Math.max(1, n)) * 0.9);

  const run = (seed: number) => {
    const rnd = random(seed);
    const p = nodes.map(() => ({ x: ORGA.width * (0.1 + 0.8 * rnd()), y: height * (0.1 + 0.8 * rnd()) }));
    const steps = 260;
    for (let s = 0; s < steps; s++) {
      const heat = 42 * (1 - s / steps) + 1;
      const f = p.map(() => ({ x: 0, y: 0 }));
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n; j++) {
          const dx = p[i].x - p[j].x || 0.1;
          const dy = p[i].y - p[j].y || 0.1;
          const d = Math.hypot(dx, dy);
          const push = (ideal * ideal) / d / d;
          f[i].x += dx * push;
          f[i].y += dy * push;
          f[j].x -= dx * push;
          f[j].y -= dy * push;
        }
      for (const [a, b] of links) {
        const dx = p[a].x - p[b].x;
        const dy = p[a].y - p[b].y;
        const pull = Math.hypot(dx, dy) / ideal;
        f[a].x -= dx * pull;
        f[a].y -= dy * pull;
        f[b].x += dx * pull;
        f[b].y += dy * pull;
      }
      for (let i = 0; i < n; i++) {
        // Légère attraction vers le centre, sinon tout s'aligne contre les bords.
        f[i].x += (ORGA.width / 2 - p[i].x) * 0.35;
        f[i].y += (height / 2 - p[i].y) * 0.12;
        const d = Math.hypot(f[i].x, f[i].y) || 1;
        p[i].x += (f[i].x / d) * Math.min(d, heat);
        p[i].y += (f[i].y / d) * Math.min(d, heat);
        clamp(p[i], i);
      }
      // Ni les ronds ni leurs noms ne se chevauchent (plusieurs passes à la fin, quand tout est en place).
      for (let pass = s < steps - 1 ? 1 : 60; pass > 0; pass--)
        for (let i = 0; i < n; i++)
          for (let j = i + 1; j < n; j++) {
            const [hi, lo] = p[i].y <= p[j].y ? [i, j] : [j, i];
            const ox = Math.max(r[i], LABEL.half) + Math.max(r[j], LABEL.half) + 12 - Math.abs(p[i].x - p[j].x);
            const oy = r[hi] + LABEL.h + r[lo] + 14 - (p[lo].y - p[hi].y);
            if (ox <= 0 || oy <= 0) continue;
            if (ox < oy) {
              const k = p[i].x < p[j].x ? -1 : 1;
              p[i].x += (k * ox) / 2;
              p[j].x -= (k * ox) / 2;
            } else {
              p[hi].y -= oy / 2;
              p[lo].y += oy / 2;
            }
            clamp(p[i], i);
            clamp(p[j], j);
          }
    }
    return p;
  };

  // Plusieurs essais : on garde celui où les traits se croisent le moins et ne passent sur aucun groupe.
  const cost = (p: { x: number; y: number }[]) => {
    const side = (a: number, b: number, c: number) =>
      Math.sign((p[b].x - p[a].x) * (p[c].y - p[a].y) - (p[b].y - p[a].y) * (p[c].x - p[a].x));
    let c = 0;
    for (let i = 0; i < links.length; i++) {
      const [a, b] = links[i];
      for (let j = i + 1; j < links.length; j++) {
        const [u, v] = links[j];
        if (a === u || a === v || b === u || b === v) continue;
        if (side(a, b, u) !== side(a, b, v) && side(u, v, a) !== side(u, v, b)) c += 1;
      }
      const dx = p[b].x - p[a].x;
      const dy = p[b].y - p[a].y;
      const len2 = dx * dx + dy * dy || 1;
      c += Math.sqrt(len2) / 2500;
      for (let k = 0; k < n; k++) {
        if (k === a || k === b) continue;
        // Le nom est sous le rond : on vise le milieu de l'ensemble.
        const cy = p[k].y + LABEL.h / 2;
        const t = Math.min(1, Math.max(0, ((p[k].x - p[a].x) * dx + (cy - p[a].y) * dy) / len2));
        if (Math.hypot(p[a].x + t * dx - p[k].x, p[a].y + t * dy - cy) < r[k] + LABEL.h / 2 + 4) c += 2;
      }
    }
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const dy = Math.abs(p[i].y - p[j].y);
        if (Math.abs(p[i].x - p[j].x) < 2 * LABEL.half && dy < r[i] + r[j] + LABEL.h) c += 4;
      }
    return c;
  };
  let best = run(1);
  let low = cost(best);
  const tries = n > 40 ? 5 : n > 20 ? 12 : 24;
  for (let seed = 2; seed <= tries && low > 1; seed++) {
    const p = run(seed * 7919);
    const c = cost(p);
    if (c < low) [best, low] = [p, c];
  }

  const pos = new Map<string, Placed>(
    nodes.map((x, i) => [x.id, { x: Math.round(best[i].x), y: Math.round(best[i].y), r: r[i] }]),
  );
  const half = new Map(nodes.map((x) => [x.id, x.chars * 4.7 + 4]));
  /** Distance du centre au bord dans la direction (ux, uy) : le rond, ou son texte si le trait le traverse. */
  const edge = (id: string, ux: number, uy: number) => {
    const r0 = pos.get(id)!.r + 8;
    if (uy <= 0) return r0;
    const w = half.get(id)!;
    const bottom = r0 + LABEL.h - 6;
    const out = Math.min(bottom / uy, ux ? w / Math.abs(ux) : Infinity);
    // Le trait sort de la boîte sous le haut du texte : il le traverserait.
    return out * uy > r0 + 2 ? Math.max(r0, out) : r0;
  };
  const traits: Trait[] = edges.flatMap((e) => {
    const a = pos.get(e.a);
    const b = pos.get(e.b);
    if (!a || !b) return [];
    const d = Math.hypot(b.x - a.x, b.y - a.y) || 1;
    const [ux, uy] = [(b.x - a.x) / d, (b.y - a.y) / d];
    let da = edge(e.a, ux, uy);
    let db = edge(e.b, -ux, -uy);
    // Groupes très proches : mieux vaut un trait derrière le texte que pas de trait.
    if (da + db > d - 20) [da, db] = [a.r + 8, b.r + 8];
    return [
      {
        id: e.id,
        x1: Math.round(a.x + ux * da),
        y1: Math.round(a.y + uy * da),
        x2: Math.round(b.x - ux * db),
        y2: Math.round(b.y - uy * db),
        angle: Math.round((Math.atan2(uy, ux) * 180) / Math.PI),
      },
    ];
  });
  return { height, pos, traits };
}
