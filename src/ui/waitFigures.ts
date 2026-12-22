const NS = "http://www.w3.org/2000/svg";
const AZ0 = Math.PI / 4;
const K = 0.5;
const ZF = Math.sqrt(1 - K * K);

type Point = [number, number];
type Cam = (x: number, y: number, z: number) => Point;
type Space = [number, number, number];

export type WaitKind = "welcome" | "sign-in" | "sort-prep" | "sort-save" | "reload-playlists" | "reload-genres" | "compare-prep" | "compare-save" | "move-prep" | "move-save" | "empty-crate" | "update";

function cam(az: number, scale: number, ox: number, oy: number): Cam {
  const c = Math.cos(az);
  const s = Math.sin(az);
  return (x, y, z) => {
    const X = x * c - y * s;
    const Y = x * s + y * c;
    return [ox + scale * X, oy + scale * (Y * K - z * ZF)];
  };
}

function d(pts: Point[], close: boolean) {
  return "M" + pts.map((p) => p[0].toFixed(1) + " " + p[1].toFixed(1)).join("L") + (close ? "Z" : "");
}

function el(name: string, attrs: Record<string, string>, parent: Element) {
  const node = document.createElementNS(NS, name);
  for (const key in attrs) node.setAttribute(key, attrs[key]);
  parent.appendChild(node);
  return node;
}

function path(parent: Element, pts: Point[], cls: string, close = true) {
  return el("path", { d: d(pts, close), class: cls }, parent);
}

function ring(cx: number, cy: number, z: number, r: number, n: number): Space[] {
  const pts: Space[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]);
  }
  return pts;
}

function project(P: Cam, pts: Space[]) {
  return pts.map((p) => P(p[0], p[1], p[2]));
}

function box(P: Cam, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
  return {
    top: project(P, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]]),
    left: project(P, [[x0, y1, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1]]),
    right: project(P, [[x1, y0, z1], [x1, y1, z1], [x1, y1, z0], [x1, y0, z0]]),
    front: project(P, [[x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0]]),
  };
}

function paintBox(g: Element, faces: ReturnType<typeof box>, hi: boolean) {
  path(g, faces.left, "mid");
  path(g, faces.right, "edge");
  path(g, faces.front, hi ? "hi" : "sil");
  path(g, faces.top, hi ? "hi" : "sil");
}

function paintPlatter(g: Element, P: Cam) {
  path(g, project(P, ring(0, 0, 0, 80, 48)), "lo");
  path(g, project(P, ring(0, 0, 6, 76, 48)), "sil");
  path(g, project(P, ring(0, 0, 10, 68, 56)), "edge");
  path(g, project(P, ring(0, 0, 10.2, 8, 18)), "mid");
}

function paintDisc(g: Element, P: Cam, ox: number, oy: number, z: number, spin: number, hi: boolean) {
  path(g, project(P, ring(ox, oy, z, 56, 56)), hi ? "hi" : "mid");
  path(g, project(P, ring(ox, oy, z, 44, 48)), "lo");
  path(g, project(P, ring(ox, oy, z, 32, 40)), "mid");
  path(g, project(P, ring(ox, oy, z + 0.2, 18, 32)), hi ? "hi" : "edge");
  path(g, project(P, ring(ox, oy, z + 0.4, 4.5, 18)), hi ? "hi" : "sil");
  path(g, project(P, [
    [ox + Math.cos(spin) * 50, oy + Math.sin(spin) * 50, z + 0.4],
    [ox + Math.cos(spin) * 60, oy + Math.sin(spin) * 60, z + 0.4],
  ]), hi ? "hi" : "edge", false);
}

function paintDeck(g: Element, P: Cam) {
  path(g, project(P, [[62, -22, 20], [36, 6, 16], [16, 24, 12]]), "sil", false);
  paintBox(g, box(P, 10, 20, 10, 24, 32, 15), true);
  paintBox(g, box(P, 54, -32, 10, 72, -14, 22), false);
}

function drawWelcome(svg: SVGSVGElement, t: number) {
  const P = cam(AZ0 + t * 0.5, 1.78, 200, 178);
  const g = el("g", {}, svg);
  paintPlatter(g, P);
  paintDisc(g, P, 0, 0, 10.6, t * 2.4, true);
  paintDeck(g, P);
}

function smooth(u: number) {
  const x = Math.max(0, Math.min(1, u));
  return x * x * (3 - 2 * x);
}

function drawSignIn(svg: SVGSVGElement, t: number) {
  const P = cam(AZ0, 1.78, 200, 178);
  const g = el("g", {}, svg);
  paintPlatter(g, P);
  const mark = 0.7;
  const period = 5.2;
  const u = (t % period) / period;
  let k = 0;
  if (u < 0.16) {
    k = 0;
  } else if (u < 0.40) {
    k = smooth((u - 0.16) / 0.24);
  } else if (u < 0.60) {
    k = 1;
  } else if (u < 0.84) {
    k = 1 - smooth((u - 0.60) / 0.24);
  }
  paintDisc(g, P, 28 * k, -32 * k, 10.6 + 32 * k, mark, true);
  paintDeck(g, P);
}

function crateWalls(P: Cam, x: number, y: number, w: number, depth: number, h: number) {
  return {
    floor: project(P, [[x, y, 0], [x + w, y, 0], [x + w, y + depth, 0], [x, y + depth, 0]]),
    back: project(P, [[x, y, h], [x + w, y, h], [x + w, y, 0], [x, y, 0]]),
    left: project(P, [[x, y, h], [x, y + depth, h], [x, y + depth, 0], [x, y, 0]]),
    right: project(P, [[x + w, y, h], [x + w, y + depth, h], [x + w, y + depth, 0], [x + w, y, 0]]),
    front: project(P, [[x, y + depth, h], [x + w, y + depth, h], [x + w, y + depth, 0], [x, y + depth, 0]]),
    rim: project(P, [[x, y, h], [x + w, y, h], [x + w, y + depth, h], [x, y + depth, h]]),
  };
}

function paintCrateBack(g: Element, c: ReturnType<typeof crateWalls>) {
  path(g, c.floor, "lo");
  path(g, c.back, "lo");
  path(g, c.left, "mid");
}

function paintCrateFront(g: Element, c: ReturnType<typeof crateWalls>) {
  path(g, c.right, "edge");
  path(g, c.front, "sil");
  path(g, c.rim, "nf sil");
}

function sleeve(P: Cam, x: number, y: number, z: number, lift: number) {
  const w = 7;
  const depth = 42;
  const h = 42;
  const zz = z + lift;
  const faces = {
    back: project(P, [[x, y, zz + h], [x + w, y, zz + h], [x + w, y, zz], [x, y, zz]]),
    side: project(P, [[x + w, y, zz + h], [x + w, y + depth, zz + h], [x + w, y + depth, zz], [x + w, y, zz]]),
    front: project(P, [[x, y + depth, zz + h], [x + w, y + depth, zz + h], [x + w, y + depth, zz], [x, y + depth, zz]]),
    top: project(P, [[x, y, zz + h], [x + w, y, zz + h], [x + w, y + depth, zz + h], [x, y + depth, zz + h]]),
    face: project(P, [[x, y + 4, zz + h - 4], [x, y + depth - 4, zz + h - 4], [x, y + depth - 4, zz + 4], [x, y + 4, zz + 4]]),
  };
  const disc: Point[] = [];
  const hole: Point[] = [];
  const cy = y + depth / 2;
  const cz = zz + h / 2;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    disc.push(P(x, cy + Math.cos(a) * 12, cz + Math.sin(a) * 12));
    if (i < 14) hole.push(P(x, cy + Math.cos(a) * 3.4, cz + Math.sin(a) * 3.4));
  }
  return { faces, disc, hole, x, y, zz, h, depth };
}

function paintSleeve(g: Element, item: ReturnType<typeof sleeve>, hi: boolean) {
  path(g, item.faces.back, "lo");
  path(g, item.faces.side, "mid");
  path(g, item.faces.top, hi ? "hi" : "edge");
  path(g, item.faces.front, hi ? "hi" : "sil");
  path(g, item.faces.face, hi ? "hi" : "edge");
  path(g, item.disc, hi ? "hi" : "mid");
  path(g, item.hole, "lo");
}

function paintHash(g: Element, P: Cam, item: ReturnType<typeof sleeve>) {
  const x = item.x - 0.2;
  const y0 = item.y + 12;
  const z0 = item.zz + 14;
  path(g, project(P, [[x, y0, z0 + 12], [x, y0 + 3, z0]]), "hi", false);
  path(g, project(P, [[x, y0 + 8, z0 + 12], [x, y0 + 11, z0]]), "hi", false);
  path(g, project(P, [[x, y0 - 1, z0 + 8], [x, y0 + 13, z0 + 8]]), "hi", false);
  path(g, project(P, [[x, y0 - 1, z0 + 4], [x, y0 + 13, z0 + 4]]), "hi", false);
}

function drawReloadPlaylists(svg: SVGSVGElement, t: number) {
  const P = cam(AZ0, 1.92, 200, 196);
  const g = el("g", {}, svg);
  const crate = crateWalls(P, -62, -30, 124, 60, 26);
  paintCrateBack(g, crate);
  const n = 6;
  const fill = n * 1.15;
  const hold = 1.1;
  const clear = n * 0.7;
  const period = fill + hold + clear;
  const u = t % period;
  for (let i = 0; i < n; i++) {
    let lift = 0;
    let visible = false;
    let hi = false;
    if (u < fill) {
      const start = i * 1.15;
      if (u >= start + 1.15) {
        visible = true;
      } else if (u >= start) {
        visible = true;
        hi = true;
        const k = smooth((u - start) / 1.15);
        lift = (1 - k) * 36;
      }
    } else if (u < fill + hold) {
      visible = true;
    } else {
      const start = fill + hold + (n - 1 - i) * 0.7;
      if (u < start) {
        visible = true;
      } else if (u < start + 0.7) {
        visible = true;
        hi = true;
        lift = smooth((u - start) / 0.7) * 36;
      }
    }
    if (visible) paintSleeve(g, sleeve(P, -48 + i * 16, -21, 4, lift), hi);
  }
  paintCrateFront(g, crate);
}

function drawReloadGenres(svg: SVGSVGElement, t: number) {
  const P = cam(AZ0, 1.92, 200, 196);
  const g = el("g", {}, svg);
  const crate = crateWalls(P, -62, -30, 124, 60, 26);
  paintCrateBack(g, crate);
  const n = 6;
  const step = 1.05;
  const hold = 1.2;
  const period = n * step + hold;
  const u = t % period;
  for (let i = 0; i < n; i++) {
    const start = i * step;
    const tagged = u >= start + step * 0.45 || u >= n * step;
    const active = u >= start && u < start + step;
    const lift = active ? Math.sin(((u - start) / step) * Math.PI) * 10 : 0;
    const item = sleeve(P, -48 + i * 16, -21, 4, lift);
    paintSleeve(g, item, active || tagged);
    if (tagged && u < n * step + hold) paintHash(g, P, item);
  }
  paintCrateFront(g, crate);
}

function drawEmptyCrate(svg: SVGSVGElement, _t: number) {
  const P = cam(AZ0, 1.92, 200, 196);
  const g = el("g", {}, svg);
  const crate = crateWalls(P, -62, -30, 124, 60, 26);
  paintCrateBack(g, crate);
  paintCrateFront(g, crate);
}

function drawUpdate(svg: SVGSVGElement, t: number) {
  const P = cam(AZ0, 1.92, 200, 196);
  const g = el("g", {}, svg);
  const crate = crateWalls(P, -62, -30, 124, 60, 26);
  paintCrateBack(g, crate);
  const n = 6;
  const step = 1.25;
  const hold = 1.3;
  const period = n * step + hold;
  const u = t % period;
  const done = Math.min(n, Math.floor(u / step));
  for (let i = 0; i < n; i++) {
    const x = -48 + i * 16;
    if (u >= n * step || i < done) {
      paintSleeve(g, sleeve(P, x, -21, 4, 0), true);
      continue;
    }
    if (i > done) {
      paintSleeve(g, sleeve(P, x, -21, 4, 0), false);
      continue;
    }
    const local = (u - done * step) / step;
    if (local < 0.42) {
      paintSleeve(g, sleeve(P, x, -21, 4, smooth(local / 0.42) * 38), false);
    } else if (local < 0.52) {
      continue;
    } else {
      paintSleeve(g, sleeve(P, x, -21, 4, (1 - smooth((local - 0.52) / 0.48)) * 38), true);
    }
  }
  paintCrateFront(g, crate);
}

function drawSortPrep(svg: SVGSVGElement, t: number) {
  const P = cam(AZ0, 1.92, 200, 196);
  const g = el("g", {}, svg);
  const crate = crateWalls(P, -62, -30, 124, 60, 26);
  paintCrateBack(g, crate);
  const n = 6;
  const cycle = (t * 0.5) % n;
  for (let i = 0; i < n; i++) {
    const local = (cycle - i + n) % n;
    const active = local < 1;
    const lift = active ? Math.sin(local * Math.PI) * 16 : 0;
    paintSleeve(g, sleeve(P, -48 + i * 16, -21, 4, lift), active);
  }
  paintCrateFront(g, crate);
}

function drawSortSave(svg: SVGSVGElement, t: number) {
  const P = cam(AZ0, 1.08, 200, 196);
  const g = el("g", {}, svg);
  const crates = [-200, -62, 76].map((x) => ({
    x,
    walls: crateWalls(P, x, -30, 124, 60, 26),
    sleeveX: x + 14,
    sleeveY: -21,
  }));
  const n = 6;
  const cycle = (t * 0.38) % n;
  const flying = Math.floor(cycle);
  const raw = cycle - flying;
  const u = raw * raw * (3 - 2 * raw);
  const destOf = (i: number) => {
    const crate = crates[i % 2 === 0 ? 1 : 2]!;
    const slot = Math.floor(i / 2);
    return { crate, x: crate.sleeveX + slot * 16, y: crate.sleeveY };
  };
  crates.forEach((crate) => paintCrateBack(g, crate.walls));
  for (let i = 0; i < n; i++) {
    if (i > flying) paintSleeve(g, sleeve(P, crates[0]!.sleeveX + i * 16, crates[0]!.sleeveY, 4, 0), false);
  }
  paintCrateFront(g, crates[0]!.walls);
  for (let crateIndex = 1; crateIndex < crates.length; crateIndex++) {
    for (let slot = 0; slot < 3; slot++) {
      const i = slot * 2 + (crateIndex === 1 ? 0 : 1);
      if (i >= flying) continue;
      const dest = destOf(i);
      paintSleeve(g, sleeve(P, dest.x, dest.y, 4, 0), false);
    }
    paintCrateFront(g, crates[crateIndex]!.walls);
  }
  if (flying < n) {
    const dest = destOf(flying);
    const fromX = crates[0]!.sleeveX + flying * 16;
    const x = fromX + (dest.x - fromX) * u;
    const y = crates[0]!.sleeveY + (dest.y - crates[0]!.sleeveY) * u;
    const lift = 16 + Math.sin(u * Math.PI) * 16;
    paintSleeve(g, sleeve(P, x, y, 4, lift), true);
  }
}

function album(P: Cam, x: number, y: number, z: number, rot: number) {
  const h = 13;
  const c = Math.cos(rot);
  const s = Math.sin(rot);
  function corner(dx: number, dy: number): Point {
    return [x + dx * c - dy * s, y + dx * s + dy * c];
  }
  const a = corner(-h, -h);
  const b = corner(h, -h);
  const cnr = corner(h, h);
  const d0 = corner(-h, h);
  const top = project(P, [[a[0], a[1], z + 3.2], [b[0], b[1], z + 3.2], [cnr[0], cnr[1], z + 3.2], [d0[0], d0[1], z + 3.2]]);
  const sideA = project(P, [[d0[0], d0[1], z + 3.2], [cnr[0], cnr[1], z + 3.2], [cnr[0], cnr[1], z], [d0[0], d0[1], z]]);
  const sideB = project(P, [[b[0], b[1], z + 3.2], [cnr[0], cnr[1], z + 3.2], [cnr[0], cnr[1], z], [b[0], b[1], z]]);
  const disc: Point[] = [];
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    disc.push(P(x + Math.cos(ang) * 6, y + Math.sin(ang) * 6, z + 3.4));
  }
  return { top, sideA, sideB, disc };
}

function paintAlbum(g: Element, item: ReturnType<typeof album>, hi: boolean, showTop = true) {
  path(g, item.sideA, "mid");
  path(g, item.sideB, "edge");
  if (!showTop) return;
  path(g, item.top, hi ? "hi" : "sil");
  path(g, item.disc, hi ? "hi" : "edge");
}

function paintStack(g: Element, P: Cam, x: number, y: number, count: number, hi: boolean) {
  for (let i = 0; i < count; i++) paintAlbum(g, album(P, x, y, i * 3.6, 0), hi && i === count - 1);
}

const STACKS: Point[] = [[0, 0], [58, -18], [-56, 22]];
const LOOSE: Array<[number, number, number]> = [
  [78, 28, 0.35], [64, -52, -0.28], [-78, -36, 0.42], [-70, 54, -0.4],
  [18, 72, 0.18], [-12, -74, -0.22], [40, 50, 0.3], [-34, -58, -0.36],
];
const INTO = [0, 1, 2, 0, 1, 2, 0, 1];
const LAND = LOOSE.map((_, i) => {
  const pile = INTO[i]!;
  const layer = Math.floor(i / 3);
  const base = pile === 0 ? 3 : 2;
  return [STACKS[pile]![0], STACKS[pile]![1], (base + layer) * 3.6] as [number, number, number];
});

function pingpong(t: number, period: number) {
  const p = (t / period) % 2;
  return p < 1 ? p : 2 - p;
}

const MOVE_STEP = 3.2;
const MOVE_LOOSE: Array<[number, number, number, number]> = [
  [78, 28, 1, 0.35], [64, -52, 1, -0.28], [-78, -36, 1, 0.42], [-70, 54, 1, -0.4],
  [18, 72, 1, 0.18], [-12, -74, 1, -0.22], [40, 50, 1, 0.3], [-34, -58, 1, -0.36],
];
const MOVE_HOMES: Point[] = [[-70, 24], [0, -62], [72, 22]];

type MoveAlbum = {
  from: [number, number, number];
  to: [number, number, number];
  rot: number;
  lift: number;
  delay: number;
};

function lerp(a: number, b: number, u: number) {
  return a + (b - a) * u;
}

function movePrepAlbums(): MoveAlbum[] {
  return MOVE_LOOSE.map((item, i) => ({
    from: [item[0], item[1], item[2]],
    to: [0, 0, i * MOVE_STEP],
    rot: item[3],
    lift: 8,
    delay: i * 0.04,
  }));
}

function moveSaveAlbums(): MoveAlbum[] {
  const n = MOVE_LOOSE.length;
  return MOVE_LOOSE.map((_, i) => {
    const order = n - 1 - i;
    const home = MOVE_HOMES[order % 3]!;
    return {
      from: [0, 0, i * MOVE_STEP],
      to: [home[0], home[1], Math.floor(order / 3) * MOVE_STEP],
      rot: 0,
      lift: 12,
      delay: order * 0.04,
    };
  });
}

function paintMoveAlbums(g: Element, P: Cam, items: MoveAlbum[], u: number) {
  const placed = items.map((item, i) => {
    const k = smooth((u - item.delay) / Math.max(0.001, 1 - item.delay));
    return {
      i,
      k,
      x: lerp(item.from[0], item.to[0], k),
      y: lerp(item.from[1], item.to[1], k),
      z: lerp(item.from[2], item.to[2], k) + Math.sin(k * Math.PI) * item.lift,
      rot: item.rot * (1 - k),
    };
  });
  const tops = new Set<number>();
  placed.forEach((item) => {
    const covered = placed.some((other) => {
      if (other.i === item.i) return false;
      const dx = other.x - item.x;
      const dy = other.y - item.y;
      return other.z > item.z + 0.2 && dx * dx + dy * dy < 36;
    });
    if (!covered) tops.add(item.i);
  });
  const s = Math.sin(AZ0);
  const c = Math.cos(AZ0);
  placed.sort((left, right) => {
    const ld = left.x * s + left.y * c;
    const rd = right.x * s + right.y * c;
    return ld - rd || left.z - right.z;
  });
  placed.forEach((item) => {
    const showTop = tops.has(item.i);
    paintAlbum(g, album(P, item.x, item.y, item.z, item.rot), item.k > 0.2 && showTop, showTop);
  });
}

function drawMove(svg: SVGSVGElement, t: number, saving: boolean) {
  const P = cam(AZ0, 1.62, 200, 172);
  const g = el("g", {}, svg);
  paintMoveAlbums(g, P, saving ? moveSaveAlbums() : movePrepAlbums(), smooth(pingpong(t, 4.4)));
}

function drawCompare(svg: SVGSVGElement, t: number, saving: boolean) {
  const P = cam(AZ0, 1.62, 200, 172);
  const g = el("g", {}, svg);
  const gathered = saving ? smooth(pingpong(t, 4.4)) : 0;
  STACKS.forEach((stack, i) => {
    paintStack(g, P, stack[0], stack[1], i === 0 ? 3 : 2, saving && gathered > 0.55 && i === 0);
  });
  LOOSE.forEach((item, i) => {
    const dest = LAND[i]!;
    const delay = i * 0.035;
    const u = saving ? smooth((gathered - delay) / (1 - delay)) : 0;
    const drift = saving ? 0 : Math.sin(t * 1.3 + i) * 1.8;
    const x = item[0] + (dest[0] - item[0]) * u + drift;
    const y = item[1] + (dest[1] - item[1]) * u;
    const z = 1 + (dest[2] - 1) * u;
    paintAlbum(g, album(P, x, y, z, item[2] * (1 - u)), saving && u > 0.18);
  });
}

const drawers: Record<WaitKind, (svg: SVGSVGElement, t: number) => void> = {
  welcome: drawWelcome,
  "sign-in": drawSignIn,
  "sort-prep": drawSortPrep,
  "sort-save": drawSortSave,
  "reload-playlists": drawReloadPlaylists,
  "reload-genres": drawReloadGenres,
  "compare-prep": (svg, t) => drawCompare(svg, t, false),
  "compare-save": (svg, t) => drawCompare(svg, t, true),
  "move-prep": (svg, t) => drawMove(svg, t, false),
  "move-save": (svg, t) => drawMove(svg, t, true),
  "empty-crate": drawEmptyCrate,
  update: drawUpdate,
};

export function drawWaitFigure(svg: SVGSVGElement, kind: WaitKind, t: number) {
  svg.replaceChildren();
  drawers[kind](svg, t);
}

function sleevePoints(item: ReturnType<typeof sleeve>) {
  return [
    ...item.faces.back,
    ...item.faces.side,
    ...item.faces.front,
    ...item.faces.top,
    ...item.faces.face,
    ...item.disc,
    ...item.hole,
  ];
}

function sleeveBox(points: Point[]) {
  const xs = points.map((point) => point[0]);
  const ys = points.map((point) => point[1]);
  return {
    cx: (Math.min(...xs) + Math.max(...xs)) / 2,
    cy: (Math.min(...ys) + Math.max(...ys)) / 2,
  };
}

/** The sleeve from the sort crate, with its disk inside, still and without accent strokes. */
export function drawCoverDisc(svg: SVGSVGElement) {
  svg.replaceChildren();
  const scale = 1.85;
  const raw = cam(AZ0, scale, 0, 0);
  const placed = sleeve(raw, -3.5, -21, 0, 0);
  const box = sleeveBox(sleevePoints(placed));
  const P = cam(AZ0, scale, 60 - box.cx, 60 - box.cy);
  const g = el("g", {}, svg);
  const item = sleeve(P, -3.5, -21, 0, 0);
  paintSleeve(g, item, false);
  g.lastElementChild?.remove();
  const hole: Point[] = [];
  const cy = -21 + 21;
  const cz = 21;
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    hole.push(P(-3.5, cy + Math.cos(a) * 3.4, cz + Math.sin(a) * 3.4));
  }
  path(g, hole, "mid");
}

export function createWaitSvg(host: HTMLElement) {
  host.replaceChildren();
  return el("svg", { viewBox: "0 0 400 320", "aria-hidden": "true" }, host) as SVGSVGElement;
}
