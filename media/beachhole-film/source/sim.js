// THE PHYSICS: a 2D shallow-water + sand solver (CPU, deterministic, no dependencies — node can test it: node simtest.mjs).
//   Water: depth-averaged shallow-water equations, finite volumes, HLL fluxes with hydrostatic reconstruction (Audusse et al.
//          2004, interface bed of Chen & Noelle 2017: well-balanced — still water stays still over any bed — and depth stays ≥ 0 at wet/dry fronts), Manning bed
//          friction (semi-implicit), solid cells = walls/columns/houses (reflective).
//          The sea enters through one edge: given level η(t) and either the simple-wave velocity 2(√(g h) − √(g h0)) of a long
//          wave running in from still water, or a given current.
//   Sand:  Shields number θ = u*²/((s−1) g d) with u*² = g n² |u|² / h^⅓ (d = 0.3 mm beach sand, s = 2.65), threshold θc = 0.047;
//          bed load q = 8 (θ−θc)^1.5 √((s−1) g d³) (Meyer-Peter & Müller) plus a gravity term (grains roll down-slope);
//          suspended sand: pick-up toward the van Rijn equilibrium concentration, settling at ws = 4 cm/s, carried by the flow;
//          Exner: ∂b/∂t = −(∇·q + E − D)/(1−p), porosity p = 0.4; slopes steeper than the angle of repose avalanche:
//          damp beach sand holds steep walls (≈ 50°, the water between the grains glues them — why sandcastles stand), sand under
//          water ≈ 28°, and under a fast current the bed load sweeps slopes down further (gravity term) — loose sand "melts".
//   Foam:  made where the flow breaks (the surface rises fast at a high Froude number: a bore) or slams into a wall,
//          carried by the flow, decaying over seconds; spray drops are thrown from the same places (ballistic + air drag).
//   Floating bodies (boats, cars, junk, a person): dragged by the current, float at their draft, pitch/roll with the surface,
//          collide with solid cells — a flat face stops them, a round column lets them slide past — and report hits.
export const G = 9.81;
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

export class Sim {
  /** o: { x0, z0, nx, nz, dx, dt, t0, bed(x,z), solidFn(x,z)→bool, wet0(x,z)→initial water level or null, vel0(x,z)→[u,v],
   *       bc(t)→{ eta, base, u? } for the z0 (sea) edge, n (Manning), sand (bool), reposeDry/reposeWet (deg), slumpWet (1/s), seed } */
  constructor(o) {
    Object.assign(this, { n: 0.025, sand: true, d50: 0.0003, s: 2.65, por: 0.4, ws: 0.04, r0: 8.0, reposeDry: 50, reposeWet: 28, slumpDry: 6, slumpWet: 1.5,
      foamTau: 2.5, seed: 7, sprayMax: 3500, wetTau: 90 }, o);
    const N = this.nx * this.nz; this.N = N;
    const F = (v = 0) => new Float32Array(N).fill(v);
    this.h = F(); this.hu = F(); this.hv = F(); this.b = F(); this.C = F(); this.foam = F(); this.wet = F(); this.solid = new Uint8Array(N);
    this.b0 = F(); this.etaPrev = F(); this.wallP = F(); this.acc = [F(), F(), F(), F()];
    this.rand = rng(this.seed); this.t = this.t0 ?? 0; this.steps = 0; this.uid = (Sim._n = (Sim._n || 0) + 1);
    this.spray = []; this.bodies = []; this.events = []; this.force = 0;
    for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) { const k = j * this.nx + i, x = this.X(i), z = this.Z(j);
      this.b[k] = this.b0[k] = this.bed(x, z); const sv = this.solidFn ? this.solidFn(x, z) : 0; this.solid[k] = sv === 2 ? 2 : sv ? 1 : 0;   // 1 flat-faced, 2 round
      const w = this.wet0 ? this.wet0(x, z) : null; if (w != null && !this.solid[k]) this.h[k] = Math.max(0, w - this.b[k]);
      if (this.h[k] > 0 && this.vel0) { const [u, v] = this.vel0(x, z); this.hu[k] = this.h[k] * u; this.hv[k] = this.h[k] * v; }
      this.wet[k] = this.h[k] > 0.01 ? 1 : 0; this.etaPrev[k] = this.b[k] + this.h[k]; }
  }
  X(i) { return this.x0 + (i + 0.5) * this.dx; }
  Z(j) { return this.z0 + (j + 0.5) * this.dx; }
  get x1() { return this.x0 + this.nx * this.dx; }
  get z1() { return this.z0 + this.nz * this.dx; }
  /** distance inside the domain (negative outside) */
  inside(x, z) { return Math.min(x - this.x0, this.x1 - x, z - this.z0, this.z1 - z); }
  /** bilinear sample of a field at world (x, z), clamped to the domain (so the edge state extends outward) */
  sample(f, x, z) { const A = typeof f === "string" ? this[f] : f;
    const fi = Math.max(0, Math.min(this.nx - 1.0001, (x - this.x0) / this.dx - 0.5)), fj = Math.max(0, Math.min(this.nz - 1.0001, (z - this.z0) / this.dx - 0.5));
    const i = Math.floor(fi), j = Math.floor(fj), a = fi - i, c = fj - j, k = j * this.nx + i;
    return (A[k] * (1 - a) + A[k + 1] * a) * (1 - c) + (A[k + this.nx] * (1 - a) + A[k + this.nx + 1] * a) * c; }
  depth(x, z) { return this.sample("h", x, z); }
  /** absolute water level; null where dry */
  eta(x, z) { const h = this.sample("h", x, z); return h > 0.01 ? this.sample("b", x, z) + h : null; }
  vel(x, z) { const h = this.sample("h", x, z); if (h < 0.03) return [0, 0]; return [this.sample("hu", x, z) / h, this.sample("hv", x, z) / h]; }
  isSolid(x, z) { const i = Math.floor((x - this.x0) / this.dx), j = Math.floor((z - this.z0) / this.dx); return i >= 0 && j >= 0 && i < this.nx && j < this.nz ? this.solid[j * this.nx + i] : 0; }

  // ---------------- one time step ----------------
  hll(hL, uL, vL, hR, uR, vR, out) {   // u normal, v tangential; out = [F_h, F_hu, F_hv]
    if (hL <= 0 && hR <= 0) { out[0] = out[1] = out[2] = 0; return; }
    const cL = Math.sqrt(G * hL), cR = Math.sqrt(G * hR);
    const sL = Math.min(uL - cL, uR - cR), sR = Math.max(uL + cL, uR + cR);
    const FL0 = hL * uL, FL1 = hL * uL * uL + 0.5 * G * hL * hL, FL2 = hL * uL * vL, FR0 = hR * uR, FR1 = hR * uR * uR + 0.5 * G * hR * hR, FR2 = hR * uR * vR;
    if (sL >= 0) { out[0] = FL0; out[1] = FL1; out[2] = FL2; return; }
    if (sR <= 0) { out[0] = FR0; out[1] = FR1; out[2] = FR2; return; }
    const k = 1 / (sR - sL);
    out[0] = (sR * FL0 - sL * FR0 + sL * sR * (hR - hL)) * k;
    out[1] = (sR * FL1 - sL * FR1 + sL * sR * (hR * uR - hL * uL)) * k;
    out[2] = (sR * FL2 - sL * FR2 + sL * sR * (hR * vR - hL * vL)) * k;
  }
  /** flux across one interface between cell kL (left/below) and kR; dir 0 = x, 1 = z; kind of a missing side: "wall" | "open" | "sea" */
  face(kL, kR, Ls, Rs, dir, missing, bc) {
    const { h, hu, hv, b, C } = this, eps = 1e-4, out = this._o || (this._o = [0, 0, 0]);
    const N = dir ? hv : hu, T = dir ? hu : hv;
    let hL, uL, vL, bL, cL, hR, uR, vR, bR, cR;
    if (!Ls) { hL = h[kL]; bL = b[kL]; uL = hL > eps ? N[kL] / hL : 0; vL = hL > eps ? T[kL] / hL : 0; cL = C[kL]; }
    if (!Rs) { hR = h[kR]; bR = b[kR]; uR = hR > eps ? N[kR] / hR : 0; vR = hR > eps ? T[kR] / hR : 0; cR = C[kR]; }
    if (Ls) { bL = bR; cL = 0;
      if (missing === "sea" && bc) { const hb = Math.max(0, bc.eta - bR), h0 = Math.max(0, (bc.base ?? 0) - bR);
        if (bc.u != null) { hL = hb; uL = bc.u; vL = 0; }
        else { // characteristic (absorbing) sea edge: the wave coming in carries R+ = u + 2c of a simple wave from still water; whatever
               // the beach sends back leaves freely on R− = u − 2c of the inside water
          const ce = Math.sqrt(G * hb), c0 = Math.sqrt(G * h0), Rp = 4 * ce - 2 * c0, Rm = uR - 2 * Math.sqrt(G * Math.max(hR, 0));
          const cg = Math.max(0, (Rp - Rm) / 4); hL = cg * cg / G; uL = (Rp + Rm) / 2; vL = 0; } }
      else if (missing === "wall") { hL = hR; uL = -uR; vL = vR; cL = cR; } else { hL = hR; uL = uR; vL = vR; cL = cR; } }
    if (Rs) { bR = bL; if (missing === "wall") { hR = hL; uR = -uL; vR = vL; cR = cL; } else { hR = hL; uR = Math.max(uL, 0); vR = vL; cR = cL; } }
    // interface bed after Chen & Noelle (2017): never above the lower of the two water levels — the classic hydrostatic
    // reconstruction (bs = max bed) goes wrong where the bed jumps by more than the depth (pit walls, a sand hill's flanks)
    const eL = hL + bL, eR = hR + bR, bs = Math.min(Math.max(bL, bR), Math.min(eL, eR));
    const hLs = Math.min(hL, Math.max(0, eL - bs)), hRs = Math.min(hR, Math.max(0, eR - bs));
    this.hll(hLs, uL, vL, hRs, uR, vR, out);
    const F0 = out[0], F1 = out[1], F2 = out[2], Fc = F0 * (F0 > 0 ? cL : cR), A = this.acc, iN = dir ? 2 : 1, iT = dir ? 1 : 2;
    if (!Ls) { A[0][kL] += F0; A[iN][kL] += F1 + 0.5 * G * (hL * hL - hLs * hLs); A[iT][kL] += F2; A[3][kL] += Fc; }
    if (!Rs) { A[0][kR] -= F0; A[iN][kR] -= F1 + 0.5 * G * (hR * hR - hRs * hRs); A[iT][kR] -= F2; A[3][kR] -= Fc; }
    if (missing === "wall") {   // dynamic push on a solid face beyond the still-water pressure (per unit width, per ρ): ≈ h u²
      if (Rs && !Ls) { const p = Math.max(0, F1 - 0.5 * G * hL * hL); this.wallP[kL] += p; this.force += p * this.dx; if (dir === 1) this.forceZ += F1 * this.dx; }
      if (Ls && !Rs) { const p = Math.max(0, F1 - 0.5 * G * hR * hR); this.wallP[kR] += p; this.force += p * this.dx; } }
  }
  step() {
    const { nx, nz, dt, dx, h, hu, hv, C, solid } = this, N = this.N;
    const bc = this.bc ? this.bc(this.t) : null;
    this.wallP.fill(0); this.force = 0; this.forceZ = 0;   // forceZ: total push (pressure + momentum, per ρ) on faces facing the sea
    for (let j = 0; j < nz; j++) for (let i = -1; i < nx; i++) {
      const kL = j * nx + i, kR = kL + 1, edge = i < 0 || i >= nx - 1;
      const Ls = i < 0 || solid[kL] > 0, Rs = i >= nx - 1 || solid[kR] > 0; if (Ls && Rs) continue;
      this.face(kL, kR, Ls, Rs, 0, edge ? "open" : "wall", null); }
    for (let j = -1; j < nz; j++) for (let i = 0; i < nx; i++) {
      const kL = j * nx + i, kR = kL + nx;
      const Ls = j < 0 || solid[kL] > 0, Rs = j >= nz - 1 || solid[kR] > 0; if (Ls && Rs) continue;
      this.face(kL, kR, Ls, Rs, 1, j < 0 ? "sea" : j >= nz - 1 ? "open" : "wall", bc); }
    const r = dt / dx, A = this.acc, n2 = this.n * this.n, wd = Math.exp(-dt / this.wetTau);
    for (let k = 0; k < N; k++) { if (solid[k]) { A[0][k] = A[1][k] = A[2][k] = A[3][k] = 0; continue; }
      let nh = h[k] - r * A[0][k], nu = hu[k] - r * A[1][k], nv = hv[k] - r * A[2][k], nc = h[k] * C[k] - r * A[3][k];
      A[0][k] = A[1][k] = A[2][k] = A[3][k] = 0;
      if (nh < 1e-5) { nh = 0; nu = 0; nv = 0; nc = 0; }
      else { const hf = Math.max(nh, 0.02), sp = Math.hypot(nu, nv) / hf, f = 1 + dt * G * n2 * sp / Math.pow(hf, 4 / 3); nu /= f; nv /= f;   // Manning, semi-implicit
        if (nh < 0.02) { nu *= nh / 0.02; nv *= nh / 0.02; }                                                                                  // thin sheets: no runaway speeds
        const s2 = Math.hypot(nu, nv) / nh; if (s2 > 20) { nu *= 20 / s2; nv *= 20 / s2; } }
      h[k] = nh; hu[k] = nu; hv[k] = nv; C[k] = nh > 1e-3 ? Math.max(0, Math.min(0.3, nc / nh)) : 0;
      this.wet[k] = nh > 0.01 ? 1 : this.wet[k] * wd;
    }
    if (this.sand) this.sediment();
    this.foamAndSpray();
    this.stepBodies();
    this.t += dt; this.steps++;
    if (this.onStep) this.onStep(this);
  }

  // ---------------- sand ----------------
  sediment() {
    const { nx, nz, dx, dt, h, hu, hv, b, C, solid } = this, N = this.N;
    const sg = this.s - 1, d = this.d50, qs0 = Math.sqrt(sg * G * d * d * d), thc = 0.047, n2 = this.n * this.n, inv = 1 / (1 - this.por);
    const Dst = d * Math.cbrt(sg * G / 1e-12);   // dimensionless grain size (ν = 1e-6 m²/s)
    if (!this._qx) { this._qx = new Float32Array(N); this._qz = new Float32Array(N); this._db = new Float32Array(N); }
    const qx = this._qx, qz = this._qz, db = this._db; db.fill(0);
    for (let k = 0; k < N; k++) { qx[k] = qz[k] = 0; if (solid[k] || h[k] < 0.01) continue;
      const u = hu[k] / h[k], v = hv[k] / h[k], sp = Math.hypot(u, v);
      let th = 0; if (sp > 1e-3) { const us2 = G * n2 * sp * sp / Math.cbrt(Math.max(h[k], 0.02)); th = us2 / (sg * G * d); }
      if (th > thc) { const q = Math.min(0.2, 8 * Math.pow(th - thc, 1.5) * qs0); qx[k] = q * u / sp; qz[k] = q * v / sp;
        // suspension uses the grain (skin) part of the shear: n' = d^⅙/21 ≈ 0.012 → θ' ≈ (n'/n)² θ; van Rijn reference concentration, ≤ 5 %
        const thp = th * Math.pow(Math.pow(d, 1 / 6) / 21 / this.n, 2), T = Math.max(0, (thp - thc) / thc);
        const ceq = Math.min(0.05, 0.015 * (d / Math.max(h[k] * 0.05, 0.01)) * Math.pow(T, 1.5) / Math.pow(Dst, 0.3));
        const ex = this.ws * this.r0 * (ceq - C[k]) * dt, exv = Math.max(-C[k] * h[k], ex); C[k] += exv / h[k]; db[k] -= exv * inv; }
      else if (C[k] > 0) { const dep = Math.min(C[k] * h[k], this.ws * this.r0 * C[k] * dt); C[k] -= dep / h[k]; db[k] += dep * inv; }
    }
    const r = dt / dx * inv;
    const pass = (a, c, qa, qc) => { if (solid[a] || solid[c]) return; let q = (qa + qc) > 0 ? qa : qc;
      const mag = 0.5 * (Math.hypot(qx[a], qz[a]) + Math.hypot(qx[c], qz[c])); q -= 1.5 * mag * (b[c] - b[a]) / dx; db[a] -= r * q; db[c] += r * q; };
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx - 1; i++) { const a = j * nx + i; pass(a, a + 1, qx[a], qx[a + 1]); }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx; i++) { const a = j * nx + i; pass(a, a + nx, qz[a], qz[a + nx]); }
    for (let k = 0; k < N; k++) { const d0 = db[k]; if (!d0) continue; b[k] += d0; if (h[k] > 0) h[k] = Math.max(0, h[k] - d0); }   // the surface stays put
    this.slump();
  }
  /** avalanching: wherever the slope between two cells is steeper than the angle of repose, sand moves from the high cell to the low one */
  slump() {
    const { nx, nz, dx, dt, h, b, solid } = this;
    const tD = Math.tan(this.reposeDry * Math.PI / 180), tW = Math.tan(this.reposeWet * Math.PI / 180);
    const kD = 1 - Math.exp(-this.slumpDry * dt), kW = 1 - Math.exp(-this.slumpWet * dt);
    const one = (a, c) => { if (solid[a] || solid[c]) return; const wet = h[a] > 0.02 || h[c] > 0.02, tn = wet ? tW : tD, s = (b[c] - b[a]) / dx, as = Math.abs(s); if (as <= tn) return;
      const mv = (as - tn) * dx * 0.5 * (wet ? kW : kD) * Math.sign(s); b[c] -= mv; b[a] += mv;
      // the water column over each cell keeps its surface: sand arriving under water displaces it
      if (h[a] > 0) h[a] = Math.max(0, h[a] - mv); if (h[c] > 0) h[c] = Math.max(0, h[c] + mv); };
    const odd = this.steps & 1;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx - 1; i++) { const ii = odd ? nx - 2 - i : i, a = j * nx + ii; one(a, a + 1); }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx; i++) { const jj = odd ? nz - 2 - j : j, a = jj * nx + i; one(a, a + nx); }
  }

  // ---------------- foam and spray ----------------
  foamAndSpray() {
    const { nx, nz, dx, dt, h, hu, hv, b, foam, solid, etaPrev, wallP } = this, N = this.N;
    if (!this._f2) this._f2 = new Float32Array(N); const f2 = this._f2, dec = Math.exp(-dt / this.foamTau);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i;
      if (solid[k] || h[k] < 0.01) { f2[k] = 0; etaPrev[k] = b[k] + h[k]; continue; }
      const u = hu[k] / h[k], v = hv[k] / h[k];
      let x = i - u * dt / dx, y = j - v * dt / dx; x = Math.max(0, Math.min(nx - 1.001, x)); y = Math.max(0, Math.min(nz - 1.001, y));
      const i0 = Math.floor(x), j0 = Math.floor(y), a = x - i0, c = y - j0, q = j0 * nx + i0;
      let f = ((foam[q] * (1 - a) + foam[q + 1] * a) * (1 - c) + (foam[q + nx] * (1 - a) + foam[q + nx + 1] * a) * c) * dec;
      const eta = b[k] + h[k], rise = (eta - etaPrev[k]) / dt, sp = Math.hypot(u, v), c0 = Math.sqrt(G * Math.max(h[k], 0.01)), Fr = sp / c0;
      // whitewater coverage where the water is broken up right now: a bore front passing (the surface jumps up), shooting flow
      // (Froude > 1), a wall being hit; it then drifts with the current and fades as the bubbles rise out (τ ≈ 4 s)
      const target = Math.min(1, Math.max(0, rise - 0.3) / (Math.max(0, rise - 0.3) + 1.2) * 1.4 + 0.45 * Math.max(0, Math.min(1, (Fr - 1.0) / 1.5)) * Math.min(1, h[k] / 0.3)
        + Math.min(1, wallP[k] / (G * Math.max(h[k], 0.2))));
      if (target > f) f += (target - f) * (1 - Math.exp(-dt / 0.12));
      f2[k] = f; etaPrev[k] = eta;
      if (this.spray.length >= this.sprayMax) continue;
      // spray: drops thrown up by a breaking front (≈ a fraction of the wave speed) or a jet up a wall (stagnation: ≈ the impact speed);
      // rate per square metre of breaking water
      const jet = wallP[k] > 0 ? Math.sqrt(wallP[k] / Math.max(h[k], 0.1)) : 0, brk = Math.max(0, rise - 0.8);
      let nS = (brk * Math.min(h[k], 1.5) * 8 + (jet > 2 ? (jet - 2) * 12 : 0)) * dx * dx * dt;
      while (nS > 0 && this.spray.length < this.sprayMax) { if (this.rand() < nS) {
          const R = this.rand, wall = jet > 1.5 && R() < jet / (jet + brk + 0.01), ang = R() * Math.PI * 2, hs = wall ? 0.5 + R() * 1.0 : 0.3 + R() * 1.0;
          const up = wall ? jet * (0.5 + 0.7 * R()) : c0 * (0.15 + 0.35 * R());
          this.spray.push({ x: this.X(i) + (R() - 0.5) * dx, y: eta - (wall ? R() * h[k] * 0.5 : 0), z: this.Z(j) + (R() - 0.5) * dx,
            vx: u * (wall ? -0.1 : 0.9) + Math.cos(ang) * hs, vy: up, vz: v * (wall ? -0.1 : 0.9) + Math.sin(ang) * hs, age: 0, life: 0.8 + R() * 1.6, r: 0.04 + R() * 0.12 }); }
        nS -= 1; }
    }
    foam.set(f2);
    // drops: gravity + quadratic air drag (terminal speed ≈ 8 m/s); they end when they fall back into the water or onto sand/solids
    const kd = 0.15;
    for (let s = this.spray.length - 1; s >= 0; s--) { const p = this.spray[s], sp = Math.hypot(p.vx, p.vy, p.vz);
      p.vx -= kd * sp * p.vx * dt; p.vy -= (G + kd * sp * p.vy) * dt; p.vz -= kd * sp * p.vz * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.age += dt;
      if (p.age > p.life) { this.spray.splice(s, 1); continue; }
      if (p.vy < 0) { const bb = this.sample("b", p.x, p.z), hh = this.sample("h", p.x, p.z); if (p.y < bb + hh) { this.spray.splice(s, 1); continue; } }
      if (this.isSolid(p.x, p.z)) { p.vx *= -0.2; p.vz *= -0.2; p.x += p.vx * dt * 2; p.z += p.vz * dt * 2; } }
  }

  // ---------------- floating bodies ----------------
  /** o: { id, x, z, yaw, r (half width m), len (length m, along yaw), mass (t), area (wetted side area m²), draft (m), cd } */
  addBody(o) { const B = Object.assign({ vx: 0, vz: 0, wy: 0, y: null, pitch: 0, roll: 0, len: 0, cd: 1.0, afloat: false, hitT: 0 }, o); this.bodies.push(B); return B; }
  bodyPts(B, x, z) { const n = B.len > 2 * B.r ? 3 : 1, pts = []; const fx = Math.sin(B.yaw), fz = Math.cos(B.yaw), L = Math.max(0, B.len / 2 - B.r);
    for (let i = 0; i < n; i++) { const s = n === 1 ? 0 : (i / (n - 1) * 2 - 1) * L; pts.push([x + fx * s, z + fz * s]); } return pts; }
  stepBodies() {
    const dt = this.dt;
    for (const B of this.bodies) {
      if (B.frozen) continue;
      const [u, v] = this.vel(B.x, B.z), hh = this.sample("h", B.x, B.z), bb = this.sample("b", B.x, B.z), e = bb + hh;
      if (B.y == null) B.y = Math.max(bb, e - B.draft);
      const sub = Math.max(0, Math.min(1, hh / Math.max(B.draft, 0.05)));   // how much of the draft the water reaches
      B.afloat = hh > B.draft * 0.95;
      // drag: ½ ρ Cd A |Δu| Δu, A scaled by how deep the body sits; ρ = 1.025 t/m³
      const dxv = u - B.vx, dzv = v - B.vz, dv = Math.hypot(dxv, dzv), k = 0.5 * 1.025 * B.cd * B.area * sub / B.mass;
      B.vx += k * dv * dxv * dt; B.vz += k * dv * dzv * dt;
      if (!B.afloat) { const fr = Math.exp(-dt * 4 * (1 - sub)); B.vx *= fr; B.vz *= fr; }   // grounded: friction on the sand
      const ty = B.afloat ? e - B.draft : bb; B.y += (ty - B.y) * Math.min(1, dt * 5);
      const L = Math.max(0.6, B.len * 0.4 || B.r), ex = (this.eta(B.x + L, B.z) ?? e) - (this.eta(B.x - L, B.z) ?? e), ez = (this.eta(B.x, B.z + L) ?? e) - (this.eta(B.x, B.z - L) ?? e);
      const cy = Math.cos(B.yaw), sy = Math.sin(B.yaw), along = (ex * sy + ez * cy) / (2 * L), across = (ex * cy - ez * sy) / (2 * L);
      B.pitch += (-Math.atan(along) - B.pitch) * Math.min(1, dt * 3); B.roll += (Math.atan(across) - B.roll) * Math.min(1, dt * 3);
      if (B.len && B.afloat) { const sp = Math.hypot(u, v); if (sp > 0.3) { const fy = Math.atan2(u, v); let d = fy - B.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(d) > Math.PI / 2) d = Math.atan2(Math.sin(d + Math.PI), Math.cos(d + Math.PI)); B.wy += d * 0.4 * Math.min(1, sp / 3) * dt; } }
      let nx = B.x + B.vx * dt, nz = B.z + B.vz * dt;
      // collisions: rings of sample points around each disc of the body
      let px = 0, pz = 0, hit = false, round = 0, flat = 0, cxs = 0, czs = 0;
      for (const [cx, cz] of this.bodyPts(B, nx, nz)) for (let a = 0; a < 16; a++) { const ca = Math.cos(a * Math.PI / 8), sa = Math.sin(a * Math.PI / 8);
        const ty = this.isSolid(cx + ca * B.r, cz + sa * B.r); if (ty) { hit = true; px += ca; pz += sa; cxs += cx - nx; czs += cz - nz; if (ty === 2) round++; else flat++; } }
      if (hit) { const Ln = Math.hypot(px, pz) || 1; px /= Ln; pz /= Ln; const vn = B.vx * px + B.vz * pz;
        if (vn > 0) { if (vn > 0.6) { this.events.push({ t: this.t, kind: "hit", id: B.id, x: nx + px * B.r, z: nz + pz * B.r, y: B.y + B.draft, v: vn, mass: B.mass }); if (!B.hitT) B.hitT = this.t; }
          B.vx -= vn * px * 1.15; B.vz -= vn * pz * 1.15;
          // Coulomb friction along the contact (μ ≈ 0.5): against a flat face the current presses the body straight on and it stays
          // pinned; against a round column the push has a sideways part larger than the friction and the body slides around it
          const mu = round > flat ? 0.08 : 0.5, tx = -pz, tz = px, vt = B.vx * tx + B.vz * tz, dvt = Math.sign(vt) * Math.min(Math.abs(vt), mu * vn * 1.15);
          B.vx -= dvt * tx; B.vz -= dvt * tz; B.wy += vt * 0.15 / Math.max(1, B.len);
          // a long hull caught off-centre on a round column: the current swings it around the contact point
          if (B.len && round > flat) { const n = round + flat, ox = cxs / n, oz = czs / n, arm = ox * Math.sin(B.yaw) + oz * Math.cos(B.yaw); B.wy -= Math.sign(arm || 1) * vn * 0.25; } }
        nx = B.x + B.vx * dt; nz = B.z + B.vz * dt;
        let guard = 0; while (guard++ < 4 && this.bodyPts(B, nx, nz).some(([cx, cz]) => this.isSolid(cx + px * B.r, cz + pz * B.r))) { nx -= px * this.dx * 0.5; nz -= pz * this.dx * 0.5; } }
      B.x = nx; B.z = nz; B.yaw += B.wy * dt; B.wy *= Math.exp(-dt * 2);
    }
  }
  /** run until time t (fixed steps: deterministic, so every render shard reaches the same state) */
  advance(t) { while (this.t + this.dt * 0.5 < t) this.step(); }
}
