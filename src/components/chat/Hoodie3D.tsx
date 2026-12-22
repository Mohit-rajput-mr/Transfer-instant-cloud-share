"use client";
import { useEffect, useRef, useState } from "react";
import {
  ACESFilmicToneMapping, BackSide, BufferAttribute, BufferGeometry, Color, DirectionalLight, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshPhysicalMaterial,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, RepeatWrapping, Scene, SphereGeometry, SpotLight, SRGBColorSpace, TextureLoader, Vector2, WebGLRenderer, type Texture,
} from "three";

// The developer as a real 3D hoodie: drag it any way you like, it comes back to face you. The model is "this is a
// low-poly hoodie" by deymar (CC BY 4.0, credited in the footer, SiteChrome), with its arms reshaped to hang straight down and packed
// into public/hoodie (scripts/hoodie/). Light comes from above; everything under the shoulders sinks into the dark.
const DIR = "/hoodie/"; // positions there are -1..1, one unit = 80 of the model's, 0 at the base of the neck

async function geometry() {
  const r = await fetch(`${DIR}hoodie.bin`);
  if (!r.ok) throw new Error(`hoodie ${r.status}`);
  const b = await r.arrayBuffer();
  const [n, m] = new Uint32Array(b, 0, 2);
  const g = new BufferGeometry();
  let at = 8;
  const take = <T,>(make: (o: number) => T, bytes: number) => {
    const v = make(at);
    at += bytes;
    return v;
  };
  g.setAttribute("position", new BufferAttribute(take((o) => new Int16Array(b, o, n * 4), n * 8), 4, true));
  g.setAttribute("normal", new BufferAttribute(take((o) => new Int8Array(b, o, n * 4), n * 4), 4, true));
  g.setAttribute("uv", new BufferAttribute(take((o) => new Uint16Array(b, o, n * 2), n * 4), 2, true));
  g.setIndex(new BufferAttribute(take((o) => new Uint16Array(b, o, m), m * 2), 1));
  return g;
}

/** what the shiny cloth mirrors: a dark room with a wide soft lamp overhead and two thin strips at the sides */
function room(r: WebGLRenderer) {
  const s = new Scene();
  const parts: { dispose(): void }[] = [];
  const add = (geo: SphereGeometry | PlaneGeometry, hex: number, power: number, x = 0, y = 0, z = 0) => {
    const mat = new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(power), side: geo instanceof SphereGeometry ? BackSide : DoubleSide });
    const o = new Mesh(geo, mat);
    o.position.set(x, y, z);
    o.lookAt(0, 0, 0);
    s.add(o);
    parts.push(geo, mat);
  };
  add(new SphereGeometry(20, 16, 12), 0x0b0d10, 1);
  add(new PlaneGeometry(9, 5), 0xffffff, 9, 0, 10, 4);
  add(new PlaneGeometry(1.6, 10), 0xcfe0ff, 5, -10, 3, -3);
  add(new PlaneGeometry(1.6, 10), 0xffffff, 4, 10, 3, -3);
  const pm = new PMREMGenerator(r);
  const t = pm.fromScene(s, 0.03);
  pm.dispose();
  parts.forEach((p) => p.dispose());
  return t;
}

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const REST = { yaw: -0.32, pitch: 0.03 };

export default function Hoodie3D({ onReady, onFail }: { onReady: () => void; onFail: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const cb = useRef({ onReady, onFail });
  const [touched, setTouched] = useState(false);
  useEffect(() => {
    cb.current = { onReady, onFail };
  });

  useEffect(() => {
    const canvas = ref.current!;
    let r: WebGLRenderer;
    try {
      r = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
    } catch {
      return cb.current.onFail();
    }
    let on = true, raf = 0, wake = () => {};
    const off: (() => void)[] = [];
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    r.toneMapping = ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;

    const scene = new Scene();
    const env = room(r);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.5;
    const cam = new PerspectiveCamera(24, 1, 0.1, 50);
    const lamp = new SpotLight(0xffffff, 60, 0, 0.5, 0.8, 2); // from above, a little in front
    lamp.position.set(0.3, 3.6, 1.9);
    const flash = new DirectionalLight(0xffffff, 0);
    flash.position.set(0, 3, 1.4);
    const left = new DirectionalLight(0xbcd3ff, 1.6), right = new DirectionalLight(0xffffff, 1.1);
    left.position.set(-2.4, 1, -1.6);
    right.position.set(2.4, 1.2, -1.4);
    scene.add(lamp, lamp.target, flash, left, right);
    const body = new Group();
    scene.add(body);

    const loader = new TextureLoader();
    const map = (name: string, srgb = false) =>
      loader.loadAsync(DIR + name).then((t) => {
        t.flipY = false;
        t.wrapS = t.wrapT = RepeatWrapping;
        t.anisotropy = 4;
        if (srgb) t.colorSpace = SRGBColorSpace;
        return t;
      });
    const sweep = { value: 9 }; // how high the band of light is right now (9: nowhere)
    const made: { dispose(): void }[] = [env, r];

    Promise.all([geometry(), map("color.webp", true), map("orm.webp"), map("normal.webp")]).then(
      ([geo, color, orm, normal]: [BufferGeometry, Texture, Texture, Texture]) => {
        const mat = new MeshPhysicalMaterial({
          map: color, aoMap: orm, roughnessMap: orm, metalnessMap: orm, normalMap: normal, normalScale: new Vector2(1.1, -1.1),
          roughness: 0.72, metalness: 0.6, clearcoat: 0.55, clearcoatRoughness: 0.34, side: DoubleSide,
        });
        mat.onBeforeCompile = (s) => {
          s.uniforms.sweep = sweep;
          s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;\nvarying float vUp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position;\nvUp = (modelMatrix * vec4(position, 1.0)).y;");
          s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;\nvarying float vUp;\nuniform float sweep;").replace(
            "#include <opaque_fragment>",
            // under the shoulders: into the dark. Inside the hood: a little lining at the rim, then nothing at all
            `float band = exp(-pow((vUp - sweep) / 0.055, 2.0));
             outgoingLight = outgoingLight * (1.0 + 2.6 * band) + band * 0.06;
             outgoingLight *= mix(0.012, 1.0, smoothstep(-0.34, -0.03, vAt.y));
             if (!gl_FrontFacing) outgoingLight *= 0.22 * smoothstep(0.1, 0.2, vAt.z);
             #include <opaque_fragment>`,
          );
        };
        made.push(geo, mat, color, orm, normal);
        if (!on) return made.forEach((m) => m.dispose());
        const mesh = new Mesh(geo, mat);
        mesh.frustumCulled = false;
        body.add(mesh);
        begin();
      },
      () => on && cb.current.onFail(),
    );

    let yaw = REST.yaw, pitch = REST.pitch, vy = 0, vp = 0, held = -1, px = 0, py = 0, let_ = -1e9, t0 = 0, last = 0;
    const size = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      r.setPixelRatio(Math.min(devicePixelRatio, 2));
      r.setSize(w, h, false);
      cam.aspect = w / h;
      // the hood and shoulders fill the height, whatever the width
      cam.position.set(0, 0.07, 2.05 * Math.max(1, 0.98 / cam.aspect));
      cam.lookAt(0, 0.055, 0);
      cam.updateProjectionMatrix();
      wake();
    };
    const draw = (now: number) => {
      raf = 0;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016), s = (now - t0) / 1000;
      last = now;
      if (held < 0) {
        yaw += vy * dt;
        pitch = clamp(pitch + vp * dt, -1.25, 1.25);
        const slow = Math.exp(-2.6 * dt);
        vy *= slow;
        vp *= slow;
        // left alone for a moment: turns back to you, the short way round
        const idle = now - let_ > 2200;
        if (idle) {
          const sway = still ? 0 : Math.sin(s * 0.55) * 0.2;
          const k = 1 - Math.exp(-1.7 * dt);
          yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw));
          yaw += (REST.yaw + 0.32 * 0.7 + sway - yaw) * k;
          pitch += (REST.pitch - pitch) * k;
        }
      }
      body.rotation.set(pitch, yaw, 0);
      // one soft flash from the top as it appears, then every 7 s: a glow that fades while a band of light runs down
      const f = still ? 0 : (s % 7) - 0.5, glow = f < 0 ? 0 : f < 0.12 ? f / 0.12 : Math.exp(-(f - 0.12) * 2.6);
      flash.intensity = glow * 4;
      flash.position.x = -2 + f * 2.2;
      sweep.value = f < 0 ? 9 : 0.5 - f * 0.62;
      r.render(scene, cam);
      const moving = !still || held >= 0 || Math.abs(vy) + Math.abs(vp) > 0.01 || now - let_ < 6000;
      if (moving && on && !document.hidden) raf = requestAnimationFrame(draw);
    };
    const begin = () => {
      t0 = last = performance.now();
      wake = () => {
        if (raf || !on) return;
        last = performance.now();
        raf = requestAnimationFrame(draw);
      };
      size();
      draw(t0);
      cb.current.onReady();
    };
    const listen = <K extends keyof HTMLElementEventMap>(k: K, f: (e: HTMLElementEventMap[K]) => void) => {
      canvas.addEventListener(k, f);
      off.push(() => canvas.removeEventListener(k, f));
    };
    listen("pointerdown", (e) => {
      if (held >= 0 || e.button) return;
      held = e.pointerId;
      canvas.setPointerCapture(held);
      [px, py, vy, vp] = [e.clientX, e.clientY, 0, 0];
      setTouched(true);
      wake();
    });
    let moved = 0;
    listen("pointermove", (e) => {
      if (e.pointerId !== held) return;
      const now = performance.now(), dt = Math.max(0.008, (now - moved) / 1000), dx = (e.clientX - px) * 0.0105, dy = (e.clientY - py) * 0.0085;
      [px, py, moved] = [e.clientX, e.clientY, now];
      yaw += dx;
      pitch = clamp(pitch + dy, -1.25, 1.25);
      vy = clamp(dx / dt, -9, 9);
      vp = clamp(dy / dt, -6, 6);
    });
    const drop = (e: PointerEvent) => {
      if (e.pointerId !== held) return;
      held = -1;
      let_ = performance.now();
      if (let_ - moved > 80 || still) vy = vp = 0; // held still before letting go: no spin
      wake();
    };
    listen("pointerup", drop);
    listen("pointercancel", drop);
    listen("keydown", (e) => {
      const k = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
      if (!k) return;
      e.preventDefault();
      yaw += k[0] * 0.3;
      pitch = clamp(pitch + k[1] * 0.2, -1.25, 1.25);
      let_ = performance.now();
      wake();
    });
    const lost = (e: Event) => (e.preventDefault(), cb.current.onFail());
    canvas.addEventListener("webglcontextlost", lost);
    const show = () => wake();
    document.addEventListener("visibilitychange", show);
    const ro = new ResizeObserver(size);
    ro.observe(canvas);
    return () => {
      on = false;
      cancelAnimationFrame(raf);
      canvas.removeEventListener("webglcontextlost", lost);
      document.removeEventListener("visibilitychange", show);
      ro.disconnect();
      off.forEach((f) => f());
      made.forEach((m) => m.dispose());
    };
  }, []);

  return (
    <>
      <canvas ref={ref} tabIndex={0} role="img" aria-label="Someone in a black hoodie, face hidden. Drag or use the arrow keys to turn." />
      {!touched && <span className="ch-hint" aria-hidden>Drag me around</span>}
    </>
  );
}
