import { AdaptiveDpr, PerformanceMonitor } from "@react-three/drei";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import * as THREE from "three";
import { Crew } from "./Crew";
import { Director, type Scene } from "./Director";
import { Hideout } from "./Hideout";
import { INSIDE_X, Interior } from "./Interior";
import { Region } from "./Region";
import { STREET_X, Street } from "./Street";
import { useProfile } from "../settings/store";
import { useFilm } from "../shell/film";
import { useSnitch } from "../game/store";
import { useTheme } from "./themes";

function sceneFor(path: string): Scene {
  if (path === "/") return "title";
  if (path.startsWith("/run/")) return "run";
  if (path === "/identity") return "identity";
  return "city";
}

// Phones get the lighter pipeline from the first frame instead of after they've already stuttered.
const PHONE = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;

// Desktop only, and fetched only there: phones never download the post-processing library.
const Effects = lazy(() => import("./Effects"));

/**
 * Phones draw at a steady 30fps. A phone GPU that can't hold 60 makes every frame late, and the taps that
 * queue behind those frames are what felt unresponsive.
 */
function Steady30() {
  const invalidate = useThree((s) => s.invalidate);
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const tick = (t: number) => {
      if (t - last >= 1000 / 30 - 4) {
        last = t;
        invalidate();
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [invalidate]);
  return null;
}

const HEAT = new THREE.Color("#ff2d6f");
const BLUE = new THREE.Color("#1f6bff");

/**
 * Five lights for the whole game, always the same five so no shader ever recompiles: sky fill, key, rim,
 * the practical in whichever set the camera is in, and one siren. The chapter's theme colours them.
 */
function Rig() {
  const theme = useTheme();
  const cut = useSnitch((s) => s.cut);
  const raid = useSnitch((s) => !!s.ending?.raided || (s.busy === "end" && s.heat >= 3));
  const scene = useThree((s) => s.scene);
  const lamp = useRef<THREE.PointLight>(null);
  const siren = useRef<THREE.PointLight>(null);
  const set = !cut ? 0 : cut.beat === "inside" || cut.beat === "payoff" ? INSIDE_X : STREET_X;
  const at: [number, number, number] = set === 0 ? [0, 2.6, 0.2] : set === STREET_X ? [STREET_X + 5, 3.2, 1.5] : [INSIDE_X, 3.0, 0.4];
  const alarm = raid || (!!cut && cut.state === "tipped" && cut.beat !== "arrive" && cut.beat !== "inside");
  useEffect(() => {
    scene.background = new THREE.Color(theme.sky);
    scene.fog = new THREE.Fog(theme.fog[0], theme.fog[1], theme.fog[2]);
  }, [scene, theme]);
  useFrame((st, dt) => {
    const s = siren.current;
    if (!s) return;
    const on = Math.floor(st.clock.elapsedTime * 4) % 2 === 0;
    s.color.copy(on ? HEAT : BLUE);
    s.intensity = THREE.MathUtils.damp(s.intensity, alarm ? 45 : 0, 10, dt);
  });
  return (
    <>
      <hemisphereLight args={[theme.hemi[0], theme.hemi[1], theme.hemi[2]]} />
      <directionalLight position={[3, 6, 5]} intensity={2.0} color={theme.key} />
      <directionalLight position={[-4, 4, -6]} intensity={1.4} color={theme.rim} />
      <pointLight ref={lamp} position={at} intensity={18} distance={11} decay={1.6} color={theme.lamp} />
      <pointLight ref={siren} position={[at[0] + 2, 2.2, at[2] + 2]} intensity={0} distance={18} decay={1.4} />
    </>
  );
}

/** Dev only: the scene and renderer, for inspecting draw calls from a test browser. */
function DevHandle() {
  const { scene, gl, camera } = useThree();
  useEffect(() => void Object.assign(window, { __three: { scene, gl, camera } }), [scene, gl, camera]);
  return null;
}

/** One persistent world behind every screen. */
export default function World() {
  const [auto, setQuality] = useState(1);
  const pref = useProfile((s) => s.settings.quality);
  const quality = pref === "low" ? 0.3 : pref === "medium" || PHONE ? Math.min(auto, 0.6) : auto;
  const fx = !PHONE && quality > 0.6;
  const film = useFilm((s) => s.playing);
  const path = sceneFor(useLocation().pathname);
  // the intro film plays through the job sets, so the camera follows it like a run
  const scene = film ? "run" : path;
  return (
    <div className="fixed inset-0 -z-0">
      <Canvas frameloop={PHONE ? "demand" : "always"} dpr={pref === "low" ? 1 : PHONE ? [1, 1.5] : [1, 1.75]} camera={{ position: [1.4, 2.2, 5.2], fov: 40, near: 0.1, far: 110 }} gl={{ antialias: !fx, powerPreference: "high-performance", toneMapping: THREE.ACESFilmicToneMapping }}>
        <PerformanceMonitor onDecline={() => setQuality(0.4)} onIncline={() => setQuality(1)} />
        <AdaptiveDpr pixelated={false} />
        {PHONE && <Steady30 />}
        <Rig />
        {import.meta.env.DEV && <DevHandle />}

        {/* one Suspense per set so a slow model never blanks the others */}
        <Region x={0}>
          <Suspense fallback={null}>
            <Hideout />
            {/* while you pick your look, the boss has the room to themselves */}
            {scene !== "identity" && <Crew />}
          </Suspense>
        </Region>
        {/* the job sets are built in code: nothing to download, so they mount with the hideout */}
        <Region x={STREET_X}>
          <Suspense fallback={null}>
            <Street />
          </Suspense>
        </Region>
        <Region x={INSIDE_X}>
          <Suspense fallback={null}>
            <Interior />
          </Suspense>
        </Region>

        <Director scene={scene} />
        {/* the effect passes repaint the whole screen; on a phone they cost more than they add */}
        {fx && (
          <Suspense fallback={null}>
            <Effects />
          </Suspense>
        )}
      </Canvas>
    </div>
  );
}
