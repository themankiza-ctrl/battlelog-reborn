import { useEffect, useRef, useState } from 'react';
import type { Object3D, Material, Mesh } from 'three';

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
        if (value && typeof value === 'object' && 'isTexture' in value) value.dispose();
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

export function Weapon3DViewer({game, weaponSlug, weaponName, stats}: Weapon3DViewerProps) {
  const container = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [source, setSource] = useState('Generic illustration');
  const [error, setError] = useState('');
  const [sound, setSound] = useState(false);
  const [assembly, setAssembly] = useState(0);
  const {damageMax, damageMin, rpm, velocity} = stats;

  useEffect(() => {
    if (!expanded) return;
    let cancelled = false;
    let cleanup = () => {};
    setError(''); setSource('Generic illustration');
    async function setup() {
      const [THREE, {OrbitControls}] = await Promise.all([import('three'), import('three/addons/controls/OrbitControls.js')]);
      if (cancelled || !canvas.current || !container.current) return;
      const element = canvas.current;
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
      const resize = new ResizeObserver(() => {
        const width = container.current?.clientWidth || 640;
        renderer.setSize(width, 360, false); camera.aspect = width / 360; camera.updateProjectionMatrix();
      });
      resize.observe(container.current);
      function animate() {
        if (cancelled) return;
        frame = requestAnimationFrame(animate);
        if (document.hidden) return;
        holder.scale.setScalar(Math.min(1, Math.max(0.01, (performance.now() - started) / 600)));
        controls.update(); renderer.render(scene, camera);
      }
      cleanup = () => { cancelAnimationFrame(frame); resize.disconnect(); controls.dispose(); disposeObject(scene); renderer.dispose(); };
      animate();
      // An operator can supply licensed GLB or OBJ/MTL models through this local manifest.
      try {
        const response = await fetch('/models/weapons/manifest.json');
        if (!response.ok) return;
        const manifest = await response.json() as {models?: Record<string, {url: string; format: 'glb' | 'obj'; materials?: string}>};
        const entry = manifest.models?.[game + '/' + weaponSlug];
        if (!entry || cancelled) return;
        const local = (path: string) => /^\/models\/weapons\/[a-zA-Z0-9_./-]+$/.test(path) && !path.includes('..');
        if (!local(entry.url) || entry.materials && !local(entry.materials)) return;
        let model: Object3D;
        if (entry.format === 'glb') {
          const {GLTFLoader} = await import('three/addons/loaders/GLTFLoader.js');
          model = (await new GLTFLoader().loadAsync(entry.url)).scene;
        } else if (entry.format === 'obj') {
          const {OBJLoader} = await import('three/addons/loaders/OBJLoader.js');
          const loader = new OBJLoader();
          if (entry.materials) {
            const {MTLLoader} = await import('three/addons/loaders/MTLLoader.js');
            const materials = await new MTLLoader().loadAsync(entry.materials); materials.preload(); loader.setMaterials(materials);
          }
          model = await loader.loadAsync(entry.url);
        } else return;
        if (cancelled) { disposeObject(model); return; }
        const bounds = new THREE.Box3().setFromObject(model);
        const size = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());
        const scale = 3.5 / Math.max(size.x, size.y, size.z, 0.001);
        model.scale.setScalar(scale); model.position.copy(center.multiplyScalar(-scale));
        disposeObject(holder); holder.clear(); holder.add(model); setSource('Weapon model');
      } catch { /* Keep the labeled illustration if an optional model cannot load. */ }
    }
    void setup().catch(() => {
      cleanup();
      if (!cancelled) setError('3D rendering is unavailable in this browser. The weapon stats remain available below.');
    });
    return () => { cancelled = true; cleanup(); };
  }, [expanded, game, weaponSlug, assembly, damageMax, rpm, velocity]);

  return <section className="panel overflow-hidden">
    <header className="panel-head flex flex-wrap items-center justify-between gap-2 px-4 py-3">
      <h2>3D weapon inspector · {weaponName}</h2>
      <button className="btn" aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{expanded ? 'Close 3D view' : 'Open 3D view'}</button>
    </header>
    {expanded && <>
      <div className="flex flex-wrap items-center gap-2 px-4 py-3">
        <span className="text-xs text-dim">{source}</span>
        <button className="btn" onClick={() => setSound(value => !value)} aria-pressed={sound}>Sound {sound ? 'on' : 'off'}</button>
        <button className="btn" onClick={() => { setAssembly(value => value + 1); if (sound) { try { assemblySound(); } catch {} } }}>Reassemble</button>
      </div>
      <div ref={container} className="w-full bg-black/30">
        <canvas ref={canvas} aria-label={'Interactive 3D illustration for ' + weaponName} className="block h-[360px] w-full touch-none" />
      </div>
      {error && <p role="status" className="p-4 text-sm">{error}</p>}
      <p className="px-4 py-2 text-xs text-dim">Drag to rotate · Scroll or pinch to zoom. Generic illustrations show the viewer controls until a weapon model is supplied.</p>
      <div className="flex flex-wrap gap-4 px-4 pb-4 text-sm">
        <span>Damage {damageMax ?? '—'}–{damageMin ?? '—'}</span><span>Rate of fire {rpm ?? '—'} RPM</span><span>Velocity {velocity ?? '—'} m/s</span>
      </div>
    </>}
  </section>;
}
