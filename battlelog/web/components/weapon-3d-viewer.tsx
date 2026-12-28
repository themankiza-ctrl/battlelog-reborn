import { t } from '../lib/i18n';
import { useEffect, useRef, useState } from 'react';
import type { Object3D, Material, Mesh, Texture } from 'three';

export interface Weapon3DStats {
  damageMax: number | null;
  damageMin: number | null;
  rpm: number | null;
  velocity: number | null;
}
interface Weapon3DViewerProps {
  game: string;
  weaponSlug: string;
  weaponName: string;
  stats: Weapon3DStats;
}

function disposeObject(object: Object3D) {
  object.traverse(child => {
    const mesh = child as Mesh;
    mesh.geometry?.dispose();
    const materials: Material[] = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (!value || typeof value !== 'object' || !('isTexture' in value)) continue;
        // GLB images decode to ImageBitmaps, which hold memory until closed.
        const image = (value as Texture).source.data;
        if (typeof ImageBitmap !== 'undefined' && image instanceof ImageBitmap) image.close();
        (value as Texture).dispose();
      }
      material.dispose();
    }
  });
}
function assemblySound() {
  const context = new AudioContext();
  const sound = context.createOscillator();
  const gain = context.createGain();
  sound.connect(gain); gain.connect(context.destination);
  sound.frequency.setValueAtTime(350, context.currentTime);
  sound.frequency.exponentialRampToValueAtTime(70, context.currentTime + 0.12);
  gain.gain.setValueAtTime(0.04, context.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.14);
  sound.onended = () => { void context.close(); };
  sound.start(); sound.stop(context.currentTime + 0.15);
}

function Poster() {
  return <img src="/img/weapon-inspector.webp" alt="" width={960} height={381} loading="lazy" decoding="async" className="size-full object-cover opacity-60" />;
}

export function Weapon3DViewer({game, weaponSlug, weaponName, stats}: Weapon3DViewerProps) {
  const container = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [ready, setReady] = useState(false);
  const [source, setSource] = useState(t("Generic illustration"));
  const [error, setError] = useState('');
  const [sound, setSound] = useState(false);
  const [assembly, setAssembly] = useState(0);
  const {damageMax, damageMin, rpm, velocity} = stats;

  useEffect(() => {
    if (!expanded) return;
    let cancelled = false;
    let cleanup = () => {};
    setError(''); setReady(false); setSource(t("Generic illustration"));
    async function setup() {
      const [THREE, {OrbitControls}] = await Promise.all([import('three'), import('three/addons/controls/OrbitControls.js')]);
      const host = container.current;
      if (cancelled || !host) return;
      // Releasing the WebGL context makes a canvas unusable, so each run gets its own.
      const element = document.createElement('canvas');
      element.className = 'absolute inset-0 block size-full touch-none';
      element.setAttribute('role', 'img');
      element.setAttribute('aria-label', t("Interactive 3D illustration for ") + weaponName);
      host.append(element);
      cleanup = () => element.remove();
      const renderer = new THREE.WebGLRenderer({canvas: element, antialias: true, alpha: true});
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
      camera.position.set(4, 3, 5);
      const controls = new OrbitControls(camera, element);
      controls.target.set(0, 1, 0); controls.enableDamping = true; controls.minDistance = 3; controls.maxDistance = 12;
      scene.add(new THREE.AmbientLight(0xffffff, 2));
      const light = new THREE.DirectionalLight(0xffa45c, 4); light.position.set(4, 8, 5); scene.add(light);
      scene.add(new THREE.GridHelper(10, 20, 0x475569, 0x1e293b));
      const holder = new THREE.Group(); holder.position.y = 1.7; scene.add(holder);
      const metal = new THREE.MeshStandardMaterial({color: 0x4b596b, metalness: 0.7, roughness: 0.3});
      const accent = new THREE.MeshStandardMaterial({color: 0xff7a00});
      function box(width: number, height: number, depth: number, x: number, y: number, material = metal) {
        const part = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), material);
        part.position.set(x, y, 0); holder.add(part);
      }
      box(1.6, 0.3, 0.25, 0, 0); box(0.9, 0.23, 0.18, -1.15, -0.05);
      box(0.2, 0.7, 0.2, 0.3, -0.4, accent); box(0.2, 0.45, 0.2, -0.5, -0.3);
      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.5, 16), metal);
      barrel.rotation.z = Math.PI / 2; barrel.position.x = 1.45; holder.add(barrel);
      const bars = [[damageMax, 100], [rpm, 1000], [velocity, 1000]];
      bars.forEach(([value, scale], index) => {
        if (value == null || !Number.isFinite(value)) return;
        const height = Math.max(0.03, Math.min(1.2, value / scale!));
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.25, height, 0.25), accent);
        bar.position.set(-0.7 + index * 0.7, height / 2, 1.2); scene.add(bar);
      });
      let frame = 0;
      const started = performance.now();
      const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (still) controls.enableDamping = false;
      const resize = new ResizeObserver(() => {
        const width = host.clientWidth || 640;
        renderer.setSize(width, 360, false); camera.aspect = width / 360; camera.updateProjectionMatrix();
      });
      resize.observe(host);
      function animate() {
        if (cancelled) return;
        frame = requestAnimationFrame(animate);
        if (document.hidden) return;
        holder.scale.setScalar(still ? 1 : Math.min(1, Math.max(0.01, (performance.now() - started) / 600)));
        controls.update(); renderer.render(scene, camera);
      }
      cleanup = () => { cancelAnimationFrame(frame); resize.disconnect(); controls.dispose(); disposeObject(scene); renderer.dispose(); renderer.forceContextLoss(); element.remove(); };
      animate(); setReady(true);
      // An operator can supply licensed GLB models through this local manifest.
      try {
        const response = await fetch('/models/weapons/manifest.json');
        if (!response.ok) return;
        const manifest = await response.json() as {models?: Record<string, {url: string; format: 'glb'}>};
        const entry = manifest.models?.[game + '/' + weaponSlug];
        if (!entry || cancelled) return;
        const local = (path: string) => /^\/models\/weapons\/[a-zA-Z0-9_./-]+$/.test(path) && !path.includes('..');
        if (entry.format !== 'glb' || !local(entry.url)) return;
        const [{GLTFLoader}, {MeshoptDecoder}] = await Promise.all([
          import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js'),
        ]);
        const model = (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(entry.url)).scene;
        if (cancelled) { disposeObject(model); return; }
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const scale = 3.5 / Math.max(size.x, size.y, size.z, 0.001);
        model.scale.setScalar(scale); model.position.copy(center.multiplyScalar(-scale));
        disposeObject(holder); holder.clear(); holder.add(model); setSource(t("Weapon model"));
      } catch { /* Keep the labeled illustration if an optional model cannot load. */ }
    }
    void setup().catch(() => {
      cleanup();
      if (!cancelled) setError(t("3D rendering is unavailable in this browser. The weapon stats remain available below."));
    });
    return () => { cancelled = true; cleanup(); };
  }, [expanded, game, weaponSlug, weaponName, assembly, damageMax, rpm, velocity]);

  return <section className="panel overflow-hidden">
    <header className="panel-head flex flex-wrap items-center justify-between gap-2 px-4 py-3">
      <h2>{t("3D weapon inspector · {0}", weaponName)}</h2>
      <button className="btn" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{expanded ? t("Close 3D view") : t("Open 3D view")}</button>
    </header>
    {!expanded && <button type="button" onClick={() => setExpanded(true)} aria-label={t("Open the 3D view for ") + weaponName}
      className="relative block h-[200px] w-full bg-black/30">
      <Poster />
      <span className="absolute inset-0 grid place-items-center"><span className="btn btn-accent">{t("View in 3D")}</span></span>
    </button>}
    {expanded && <>
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <span className="text-xs text-dim">{source}</span>
        <button className="btn" onClick={() => setSound(value => !value)} aria-pressed={sound}>{t("Sound {0}", sound ? t("on") : t("off"))}</button>
        <button className="btn" onClick={() => { setAssembly(value => value + 1); if (sound) { try { assemblySound(); } catch {} } }}>{t("Reassemble")}</button>
      </div>
      <div ref={container} className="relative h-[360px] w-full bg-black/30">{!ready && <Poster />}</div>
      {error && <p role="status" className="p-4 text-sm">{error}</p>}
      <p className="px-4 py-2 text-xs text-dim">{t("Drag to rotate · Scroll or pinch to zoom. Generic illustrations show the viewer controls until a weapon model is supplied.")}</p>
      <div className="flex flex-wrap gap-4 px-4 pb-4 text-sm">
        <span>{t("Damage {0}–{1}", damageMax ?? '—', damageMin ?? '—')}</span><span>{t("Rate of fire {0} RPM", rpm ?? '—')}</span><span>{t("Velocity {0} m/s", velocity ?? '—')}</span>
      </div>
    </>}
  </section>;
}
