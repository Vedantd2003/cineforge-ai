"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Camera, Pause, Play, Plus, Save, Video } from "lucide-react";
import { api } from "@/lib/api";
import { useSelectedShot, useStudio } from "@/lib/store";
import type { Camera3D, CameraKeyframe, Project } from "@/lib/types";
import { Badge, EmptyState, Field, Select, Slider, ViewHeader, cn } from "@/components/ui";

const PRESETS = ["dolly", "orbit", "tracking", "crane", "pan", "tilt", "push-in", "pull-out", "reveal", "dolly-zoom", "follow"];
const VIEWS = ["perspective", "camera", "top", "side", "front"] as const;

function lerpVec(a: [number, number, number], b: [number, number, number], t: number): [number, number, number] {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
}

function sampleKeyframes(kfs: CameraKeyframe[], t: number): { pos: [number, number, number]; target: [number, number, number]; focal: number } {
  if (!kfs.length) return { pos: [6, 2.2, 7], target: [0, 1.5, 0], focal: 35 };
  const sorted = [...kfs].sort((a, b) => a.time - b.time);
  if (t <= sorted[0].time) return { pos: sorted[0].position, target: sorted[0].target, focal: sorted[0].focal_length_mm };
  const last = sorted[sorted.length - 1];
  if (t >= last.time) return { pos: last.position, target: last.target, focal: last.focal_length_mm };
  for (let i = 0; i < sorted.length - 1; i++) {
    const a = sorted[i], b = sorted[i + 1];
    if (t >= a.time && t <= b.time) {
      const f = (t - a.time) / Math.max(0.001, b.time - a.time);
      return { pos: lerpVec(a.position, b.position, f), target: lerpVec(a.target, b.target, f), focal: a.focal_length_mm + (b.focal_length_mm - a.focal_length_mm) * f };
    }
  }
  return { pos: last.position, target: last.target, focal: last.focal_length_mm };
}

export function CameraStudio() {
  const s = useStudio();
  const shot = useSelectedShot();
  const project = s.project!;
  const [viewMode, setViewMode] = useState<(typeof VIEWS)[number]>("perspective");
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const [cam, setCam] = useState<Camera3D | null>(null);
  const [sceneData, setSceneData] = useState<Record<string, any>>(project.virtual_scene || {});
  const mountRef = useRef<HTMLDivElement>(null);
  const stateRef = useRef({ viewMode, sampled: { pos: [6, 2, 7] as [number, number, number], target: [0, 1.5, 0] as [number, number, number], focal: 35 }, sceneData, pathPoints: [] as [number, number, number][] });

  useEffect(() => {
    if (shot) { setCam(structuredClone(shot.camera_3d_json)); setT(0); setPlaying(false); }
  }, [shot?.id, shot?.version]);

  useEffect(() => { setSceneData(structuredClone(project.virtual_scene || {})); }, [project.id]);

  useEffect(() => {
    if (!playing || !shot) return;
    let last = performance.now();
    let rafId = 0;
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT((prev) => (prev + dt > shot.duration ? 0 : prev + dt));
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, shot?.duration]);

  const sampled = useMemo(() => sampleKeyframes(cam?.keyframes ?? [], t), [cam, t]);
  const pathPoints = useMemo(() => (cam?.keyframes ?? []).map((k) => k.position), [cam]);
  stateRef.current = { viewMode, sampled, sceneData, pathPoints };

  // Pure Three.js WebGL viewport (zero React version coupling)
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(el.clientWidth || 640, el.clientHeight || 360);
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#06080E");

    const camera = new THREE.PerspectiveCamera(45, (el.clientWidth || 640) / Math.max(1, el.clientHeight || 360), 0.1, 200);
    camera.position.set(12, 8, 14);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.5, 0);
    controls.enableDamping = true;

    scene.add(new THREE.AmbientLight(0xffffff, 0.45));
    const grid = new THREE.GridHelper(40, 40, 0x334155, 0x1e293b);
    scene.add(grid);

    const dynamicGroup = new THREE.Group();
    scene.add(dynamicGroup);

    const rebuildScene = () => {
      while (dynamicGroup.children.length) dynamicGroup.remove(dynamicGroup.children[0]);
      const { sceneData: sd, sampled: smp, viewMode: vm, pathPoints: pts } = stateRef.current;

      (sd?.lights ?? [{ position: [6, 8, 5], color: "#FDE68A", intensity: 2.2 }]).forEach((l: any) => {
        const pl = new THREE.PointLight(l.color || "#FDE68A", (l.intensity || 2) * 18, 40);
        pl.position.set(...(l.position as [number, number, number]));
        dynamicGroup.add(pl);
        const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), new THREE.MeshBasicMaterial({ color: l.color || "#FDE68A" }));
        bulb.position.copy(pl.position);
        dynamicGroup.add(bulb);
      });

      (sd?.props ?? [{ position: [0, -0.5, 0], scale: [8, 1, 8], color: "#1E293B" }]).forEach((pr: any) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: pr.color || "#1E293B", roughness: 0.75, metalness: 0.2 }));
        m.position.set(...(pr.position as [number, number, number]));
        m.scale.set(...(pr.scale as [number, number, number]));
        dynamicGroup.add(m);
      });

      (sd?.characters ?? [{ position: [0, 0, 0], color: "#8B5CF6" }]).forEach((ch: any) => {
        const g = new THREE.Group();
        g.position.set(...(ch.position as [number, number, number]));
        const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.0, 8, 16), new THREE.MeshStandardMaterial({ color: ch.color || "#8B5CF6", roughness: 0.4 }));
        body.position.y = 0.9;
        const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), new THREE.MeshStandardMaterial({ color: "#E2E8F0", roughness: 0.4 }));
        head.position.y = 1.75;
        g.add(body, head);
        dynamicGroup.add(g);
      });

      if (vm !== "camera") {
        const camBox = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.4, 0.8), new THREE.MeshStandardMaterial({ color: "#3B82F6", emissive: "#1D4ED8" }));
        camBox.position.set(...smp.pos);
        camBox.lookAt(...smp.target);
        dynamicGroup.add(camBox);

        const tgt = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), new THREE.MeshBasicMaterial({ color: "#F59E0B" }));
        tgt.position.set(...smp.target);
        dynamicGroup.add(tgt);

        const sightGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(...smp.pos), new THREE.Vector3(...smp.target)]);
        dynamicGroup.add(new THREE.Line(sightGeo, new THREE.LineBasicMaterial({ color: "#38BDF8" })));

        if (pts.length >= 2) {
          const pathGeo = new THREE.BufferGeometry().setFromPoints(pts.map((pt) => new THREE.Vector3(...pt)));
          dynamicGroup.add(new THREE.Line(pathGeo, new THREE.LineBasicMaterial({ color: "#A855F7" })));
        }
      }
    };

    const onResize = () => {
      if (!el) return;
      camera.aspect = (el.clientWidth || 640) / Math.max(1, el.clientHeight || 360);
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth || 640, el.clientHeight || 360);
    };
    const ro = new ResizeObserver(onResize);
    ro.observe(el);

    let rafId = 0;
    const renderLoop = () => {
      rebuildScene();
      const { viewMode: vm, sampled: smp } = stateRef.current;
      controls.enabled = vm === "perspective";
      if (vm === "camera") {
        camera.position.set(...smp.pos);
        camera.lookAt(...smp.target);
        camera.fov = 2 * (180 / Math.PI) * Math.atan(24 / (2 * Math.max(12, smp.focal)));
        camera.updateProjectionMatrix();
      } else if (vm === "top") {
        camera.position.set(0, 22, 0.01);
        camera.lookAt(0, 0, 0);
        camera.fov = 45;
        camera.updateProjectionMatrix();
      } else if (vm === "side") {
        camera.position.set(20, 4, 0);
        camera.lookAt(0, 2, 0);
        camera.fov = 45;
        camera.updateProjectionMatrix();
      } else if (vm === "front") {
        camera.position.set(0, 4, 20);
        camera.lookAt(0, 2, 0);
        camera.fov = 45;
        camera.updateProjectionMatrix();
      } else {
        if (camera.fov !== 45) { camera.fov = 45; camera.updateProjectionMatrix(); }
        controls.update();
      }
      renderer.render(scene, camera);
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      controls.dispose();
      renderer.dispose();
    };
  }, [shot?.id, Boolean(cam)]);

  if (!shot || !cam) return <EmptyState icon={<Camera className="w-6 h-6" />} title="No shot selected" body="Direct a project or select a shot to open the 3D Virtual Camera Studio." />;

  const applyPreset = (preset: string) => {
    const dur = shot.duration;
    const f = cam.focal_length_mm;
    const map: Record<string, CameraKeyframe[]> = {
      dolly: [{ time: 0, position: [0, 1.8, 10], target: [0, 1.5, 0], focal_length_mm: f }, { time: dur, position: [0, 1.8, 3.8], target: [0, 1.5, 0], focal_length_mm: f }],
      orbit: [{ time: 0, position: [7, 2.4, 0], target: [0, 1.5, 0], focal_length_mm: f }, { time: dur / 2, position: [0, 2.8, 7], target: [0, 1.5, 0], focal_length_mm: f }, { time: dur, position: [-7, 2.4, 0], target: [0, 1.5, 0], focal_length_mm: f }],
      tracking: [{ time: 0, position: [-6, 1.7, 5], target: [-2, 1.5, 0], focal_length_mm: f }, { time: dur, position: [6, 1.7, 5], target: [2, 1.5, 0], focal_length_mm: f }],
      crane: [{ time: 0, position: [2, 9.5, 9], target: [0, 1.5, 0], focal_length_mm: 24 }, { time: dur, position: [1, 1.6, 5.5], target: [0, 1.5, 0], focal_length_mm: 24 }],
      "dolly-zoom": [{ time: 0, position: [0, 1.7, 4.2], target: [0, 1.5, 0], focal_length_mm: 24 }, { time: dur, position: [0, 1.7, 11.5], target: [0, 1.5, 0], focal_length_mm: 85 }],
      "push-in": [{ time: 0, position: [0, 1.7, 7], target: [0, 1.5, 0], focal_length_mm: 50 }, { time: dur, position: [0, 1.7, 3], target: [0, 1.5, 0], focal_length_mm: 50 }],
      "pull-out": [{ time: 0, position: [0, 1.7, 3], target: [0, 1.5, 0], focal_length_mm: 35 }, { time: dur, position: [0, 3.5, 12], target: [0, 1.5, 0], focal_length_mm: 35 }],
      reveal: [{ time: 0, position: [-5, 1.6, 4.5], target: [0, 1.5, 0], focal_length_mm: 28 }, { time: dur, position: [4, 2.6, 7.5], target: [0, 1.5, 0], focal_length_mm: 28 }],
      pan: [{ time: 0, position: [0, 1.7, 6], target: [-4, 1.5, 0], focal_length_mm: f }, { time: dur, position: [0, 1.7, 6], target: [4, 1.5, 0], focal_length_mm: f }],
      tilt: [{ time: 0, position: [0, 1.2, 6], target: [0, 0.3, 0], focal_length_mm: f }, { time: dur, position: [0, 1.2, 6], target: [0, 4.2, 0], focal_length_mm: f }],
      follow: [{ time: 0, position: [-4, 1.5, 6], target: [0, 1.5, 0], focal_length_mm: 24 }, { time: dur, position: [3, 1.9, 4.5], target: [0, 1.5, 0], focal_length_mm: 24 }],
    };
    setCam({ ...cam, preset, keyframes: map[preset] ?? cam.keyframes });
    setT(0);
  };

  const addKeyframe = () => {
    const kf: CameraKeyframe = { time: Number(t.toFixed(2)), position: sampled.pos, target: sampled.target, focal_length_mm: Math.round(sampled.focal) };
    setCam({ ...cam, keyframes: [...cam.keyframes.filter((k) => Math.abs(k.time - kf.time) > 0.1), kf].sort((a, b) => a.time - b.time) });
  };

  const saveSetup = async () => {
    await s.mutate("Saving 3D camera setup", () => api.patch<Project>(`/api/shots/${shot.id}`, { camera_3d_json: cam, lens: `${Math.round(cam.focal_length_mm)}mm`, change_note: `3D camera setup (${cam.preset})` }), "Camera setup saved");
    await api.patch(`/api/projects/${project.id}`, { virtual_scene_json: sceneData });
  };

  const char0 = sceneData?.characters?.[0];
  const light0 = sceneData?.lights?.[0];

  return (
    <div className="h-full flex flex-col">
      <ViewHeader title="Virtual Camera Studio (3D Proxy Previs)" subtitle="Interactive Three.js previsualization — proxy geometry for blocking, optics and camera trajectories (not final generated footage)." icon={<Video className="w-5 h-5" />}
        actions={<>
          <Badge tone="cyan">3D PROXY PREVIS</Badge>
          <button className="btn-primary" disabled={shot.is_locked} onClick={saveSetup}><Save className="w-3.5 h-3.5" />Save camera setup</button>
        </>} />
      <div className="flex-1 grid grid-cols-1 xl:grid-cols-[1fr_320px] min-h-0">
        <div className="flex flex-col min-h-0 bg-studio-canvas">
          <div className="flex flex-wrap items-center gap-1.5 px-3 py-2 border-b border-studio-border bg-studio-panel">
            {VIEWS.map((v) => (
              <button key={v} onClick={() => setViewMode(v)} className={cn("btn h-7 capitalize", viewMode === v && "border-violet-500 text-violet-200 bg-violet-950/40")}>{v === "camera" ? "Camera Preview" : `${v} View`}</button>
            ))}
            <div className="flex-1" />
            <span className="text-[11px] font-mono text-slate-400">{Math.round(sampled.focal)}mm · f/{cam.aperture_f} · FOV {Math.round(2 * (180 / Math.PI) * Math.atan(24 / (2 * Math.max(12, sampled.focal))))}°</span>
          </div>
          <div className="flex-1 h-[420px] min-h-[360px] relative">
            <div ref={mountRef} className="w-full h-full min-h-[360px]" />
            <div className="absolute top-3 left-3 chip bg-black/75 border-studio-border text-slate-300 pointer-events-none">
              SHOT {shot.shot_number} · {shot.title} · {viewMode === "camera" ? "THROUGH LENS" : "STAGE VIEW"}
            </div>
          </div>
          <div className="p-3 border-t border-studio-border bg-studio-panel flex items-center gap-3">
            <button className="btn-primary h-7 w-20" onClick={() => setPlaying((p) => !p)}>{playing ? <><Pause className="w-3 h-3" />Pause</> : <><Play className="w-3 h-3" />Play</>}</button>
            <input type="range" className="flex-1" min={0} max={shot.duration} step={0.05} value={t} onChange={(e) => { setPlaying(false); setT(parseFloat(e.target.value)); }} aria-label="Camera timeline scrubber" />
            <span className="font-mono text-xs text-slate-300 w-24 text-right">{t.toFixed(2)}s / {shot.duration}s</span>
            <button className="btn h-7" onClick={addKeyframe}><Plus className="w-3 h-3" />Keyframe</button>
          </div>
        </div>

        <aside className="border-l border-studio-border bg-studio-panel overflow-y-auto p-3 space-y-4">
          <div>
            <div className="section-title mb-2">Shot & preset</div>
            <Field label="Shot">
              <select className="input" value={shot.id} onChange={(e) => s.selectShot(e.target.value)}>
                {project.shots.map((sh) => <option key={sh.id} value={sh.id}>Shot {sh.shot_number} — {sh.title}</option>)}
              </select>
            </Field>
            <div className="mt-2">
              <Field label="Camera movement preset">
                <Select value={cam.preset} options={PRESETS} onChange={applyPreset} />
              </Field>
            </div>
          </div>

          <div className="space-y-2.5 border-t border-studio-border pt-3">
            <div className="section-title">Optics & lens</div>
            <Slider label="Focal length" value={cam.focal_length_mm} min={14} max={135} suffix="mm" onChange={(v) => setCam({ ...cam, focal_length_mm: v, keyframes: cam.keyframes.map((k) => ({ ...k, focal_length_mm: v })) })} />
            <Slider label="Aperture (DOF sim)" value={cam.aperture_f} min={1.4} max={16} step={0.2} suffix=" f" onChange={(v) => setCam({ ...cam, aperture_f: v })} />
            <Slider label="Focus distance" value={cam.focus_distance_m} min={1} max={25} step={0.5} suffix="m" onChange={(v) => setCam({ ...cam, focus_distance_m: v })} />
          </div>

          {char0 && (
            <div className="space-y-2 border-t border-studio-border pt-3">
              <div className="section-title">Character blocking</div>
              <Slider label="Subject X" value={char0.position[0]} min={-8} max={8} step={0.2} onChange={(v) => setSceneData({ ...sceneData, characters: [{ ...char0, position: [v, char0.position[1], char0.position[2]] }] })} />
              <Slider label="Subject Z" value={char0.position[2]} min={-8} max={8} step={0.2} onChange={(v) => setSceneData({ ...sceneData, characters: [{ ...char0, position: [char0.position[0], char0.position[1], v] }] })} />
            </div>
          )}

          {light0 && (
            <div className="space-y-2 border-t border-studio-border pt-3">
              <div className="section-title">Key light</div>
              <div className="flex items-center justify-between text-xs"><span className="text-slate-400">Color</span>
                <input type="color" value={light0.color} onChange={(e) => setSceneData({ ...sceneData, lights: [{ ...light0, color: e.target.value }, ...(sceneData.lights?.slice(1) ?? [])] })} />
              </div>
              <Slider label="Intensity" value={light0.intensity} min={0.2} max={6} step={0.1} onChange={(v) => setSceneData({ ...sceneData, lights: [{ ...light0, intensity: v }, ...(sceneData.lights?.slice(1) ?? [])] })} />
              <Slider label="Light height Y" value={light0.position[1]} min={1} max={15} step={0.5} onChange={(v) => setSceneData({ ...sceneData, lights: [{ ...light0, position: [light0.position[0], v, light0.position[2]] }, ...(sceneData.lights?.slice(1) ?? [])] })} />
            </div>
          )}

          <div className="border-t border-studio-border pt-3">
            <div className="section-title mb-2">Keyframes ({cam.keyframes.length})</div>
            <div className="space-y-1.5">
              {cam.keyframes.map((kf, i) => (
                <div key={i} className="panel p-2 bg-studio-canvas text-[11px] flex items-center justify-between">
                  <button className="text-left" onClick={() => setT(kf.time)}>
                    <span className="font-mono text-violet-300">{kf.time}s</span> · [{kf.position.map((n) => n.toFixed(1)).join(", ")}] · {kf.focal_length_mm}mm
                  </button>
                  {cam.keyframes.length > 1 && <button className="text-rose-400 text-[10px]" onClick={() => setCam({ ...cam, keyframes: cam.keyframes.filter((_, idx) => idx !== i) })}>×</button>}
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
