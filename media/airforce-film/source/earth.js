// Earth from space: real NASA-derived day/night/cloud maps (three-globe, MIT), atmosphere scattering shell, EMP footprint shader.
// Units: 1 unit = 100 km, so R = 63.71.
import { THREE, V, scene } from "./engine.js";
export const R = 63.71;
export const ll = (lat, lon, h = 0) => { const a = (lat * Math.PI) / 180, o = (lon * Math.PI) / 180, k = R + h / 100; return V(k * Math.cos(a) * Math.sin(o), k * Math.sin(a), k * Math.cos(a) * Math.cos(o)); };
const load = (u) => new Promise((ok) => new THREE.TextureLoader().load(u, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; ok(t); }));
export async function makeEarth() {
  const [day, night, cloud, water] = await Promise.all([load("tex/earth-blue-marble.jpg"), load("tex/earth-night.jpg"), load("tex/clouds.png"), load("tex/earth-water.png")]);
  water.colorSpace = THREE.NoColorSpace;
  const g = new THREE.Group();
  const U = { sun: { value: V(0.8, 0.25, 0.55).normalize() }, burst: { value: V(0, 0, 0) }, rad: { value: 0 }, ring: { value: 0 }, lights: { value: 1 }, dark: { value: new THREE.Vector4(0, 0, 0, 0) }, tm: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms: { day: { value: day }, night: { value: night }, water: { value: water }, ...U },
    vertexShader: "varying vec2 uv_; varying vec3 n_; varying vec3 w_; void main(){ uv_=uv; n_=normalize(position); w_=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: `varying vec2 uv_; varying vec3 n_; varying vec3 w_; uniform sampler2D day,night,water; uniform vec3 sun,burst; uniform float rad,ring,lights; uniform vec4 dark; uniform float tm;
      void main(){ vec3 d=texture2D(day,uv_).rgb; vec3 nt=texture2D(night,uv_).rgb; float wm=texture2D(water,uv_).r;
        float l=dot(n_,sun); float dayk=smoothstep(-0.12,0.18,l); vec3 c=d*(0.04+1.15*max(l,0.))*vec3(1.,.98,.94);
        // ocean sun glint
        vec3 vdir=normalize(cameraPosition-w_); vec3 h=normalize(sun+vdir); float spec=pow(max(dot(n_,h),0.),180.)*wm*2.2; c+=vec3(1.,.95,.85)*spec*dayk;
        // city lights (night side), dimmed where the pulse has passed (dark.xyz centre, dark.w radius in units)
        float lit=1.-smoothstep(-0.02,0.12,l); float out_=0.; if(dark.w>0.){ out_=1.-smoothstep(dark.w*0.97,dark.w,distance(w_,dark.xyz)); }
        c+=nt*vec3(1.,.82,.5)*1.6*lit*lights*(1.-out_);
        // EMP: expanding wavefront on the ground (distance from the burst point)
        float dist=distance(normalize(w_)*63.71,burst); float f=1.-smoothstep(0.,0.6,abs(dist-rad)); c+=vec3(.45,.8,1.)*f*ring*(0.7+0.3*sin(dist*18.-tm*6.));
        c+=vec3(.12,.25,.45)*ring*(1.-smoothstep(rad-0.4,rad,dist))*step(dist,rad)*0.35;
        gl_FragColor=linearToOutputTexel(vec4(c,1.)); }`,
  });
  const sg = (k, a, b) => { const q = new THREE.SphereGeometry(k, a, b); q.rotateY(-Math.PI / 2); return q; };
  const globe = new THREE.Mesh(sg(R, 128, 64), mat); g.add(globe);
  const cl = new THREE.Mesh(sg(R * 1.0045, 96, 48), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: cloud }, sun: U.sun },
    vertexShader: "varying vec2 uv_; varying vec3 n_; void main(){ uv_=uv; n_=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "varying vec2 uv_; varying vec3 n_; uniform sampler2D map; uniform vec3 sun; void main(){ vec4 t=texture2D(map,uv_); float l=dot(n_,sun); float k=0.02+1.25*smoothstep(-0.05,0.35,l); gl_FragColor=linearToOutputTexel(vec4(vec3(1.,.99,.97)*k, t.a*0.8)); }" })); g.add(cl);
  const atm = new THREE.Mesh(sg(R * 1.035, 96, 48), new THREE.ShaderMaterial({ transparent: true, side: THREE.BackSide, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { sun: U.sun },
    vertexShader: "varying vec3 n; varying vec3 p; void main(){ n=normalize(normalMatrix*normal); p=(modelViewMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*vec4(p,1.); }",
    fragmentShader: "varying vec3 n; varying vec3 p; void main(){ float i=pow(clamp(0.72+dot(n,normalize(p)),0.,1.),5.); gl_FragColor=vec4(.25,.55,1.,1.)*i*1.5; }" }));
  g.add(atm);
  const atmIn = new THREE.Mesh(sg(R * 1.012, 96, 48), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { sun: U.sun },
    vertexShader: "varying vec3 n; varying vec3 v; varying vec3 wn; void main(){ n=normalize(normalMatrix*normal); wn=normalize(position); v=normalize((modelViewMatrix*vec4(position,1.)).xyz); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
    fragmentShader: "uniform vec3 sun; varying vec3 n; varying vec3 v; varying vec3 wn; void main(){ float f=pow(1.-abs(dot(n,-v)),3.); float l=smoothstep(-0.2,0.3,dot(wn,sun)); gl_FragColor=vec4(.3,.6,1.,1.)*f*l*0.9; }" }));
  g.add(atmIn);
  g.userData = { U, cl, mat, globe };
  return g;
}
export function stars(n = 2500) {
  const p = new Float32Array(n * 3), c = new Float32Array(n * 3); let s = 3;
  const rn = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) { const a = rn() * 6.283, b = Math.acos(2 * rn() - 1), k = 3000; p.set([k * Math.sin(b) * Math.cos(a), k * Math.cos(b), k * Math.sin(b) * Math.sin(a)], i * 3); const m = 0.4 + rn() * 0.6; c.set([m, m * (0.9 + rn() * 0.1), m * (0.85 + rn() * 0.15)], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return new THREE.Points(g, new THREE.PointsMaterial({ size: 1.6, sizeAttenuation: false, vertexColors: true, fog: false }));
}
