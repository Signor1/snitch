import type { Body } from "../game/data";
import { useGLTF } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { clone as cloneSkinned } from "three/examples/jsm/utils/SkeletonUtils.js";
import { toon } from "./kit";

// Quaternius CC0 base bodies on the shared 65-bone rig (tools/build-models.mjs). No textures: each vertex
// carries a region (skin, top, forearm, legs, shoes, eyes, brows) and one toon material paints the outfit
// from a handful of colours. A character costs two or three draw calls: body, hair, hat.

export type Model = Body;
const BODY = { m: "/m/body_m.glb", f: "/m/body_f.glb" } as const;
const HAIR = "/m/hair.glb";
const ANIMS = ["/m/anims1.glb", "/m/anims2.glb"];

type Hair = "long" | "simpleparted" | "buns" | "buzzed" | "buzzedfemale" | "beard";
type Hat = "cap" | "fedora" | "beanie" | "helmet";

interface Look {
  sex: "m" | "f";
  skin: string;
  hair: Hair[];
  hairColour: string;
  top: string;
  legs: string;
  shoes: string;
  /** Rolled-up sleeves show the forearm. */
  sleeves?: boolean;
  hat?: Hat;
  hatColour?: string;
}

// Every body the game asks for, as a base look. Chapter wardrobes recolour the top and legs.
const LOOKS: Record<Model, Look> = {
  gang_m1: { sex: "m", skin: "#c68a5e", hair: ["buzzed"], hairColour: "#1a1410", top: "#3b2a22", legs: "#23262e", shoes: "#111" }, // Vex
  gang_f1: { sex: "f", skin: "#e2b493", hair: ["buns"], hairColour: "#2a1a14", top: "#2d3a4a", legs: "#1c1f26", shoes: "#1a1a1a" }, // Mara
  gang_m2: { sex: "m", skin: "#e8c2a0", hair: ["buzzed", "beard"], hairColour: "#5a3a22", top: "#4a4f58", legs: "#2c3038", shoes: "#2a1c12", sleeves: true }, // Dutch
  gang_f2: { sex: "f", skin: "#8d5a3b", hair: ["buzzedfemale"], hairColour: "#8a4dff", top: "#1c1c26", legs: "#26304a", shoes: "#e8e8e8" }, // Pixel
  gang_f3: { sex: "f", skin: "#f1cdb0", hair: ["long"], hairColour: "#b8432a", top: "#3a4a3a", legs: "#202020", shoes: "#2a1a10" }, // Sable
  gang_m3: { sex: "m", skin: "#5a3a28", hair: ["simpleparted"], hairColour: "#0e0b09", top: "#2a2630", legs: "#1a1a1e", shoes: "#0c0c0c", hat: "fedora", hatColour: "#1c1a1e" }, // Rook
  boss: { sex: "m", skin: "#d9a582", hair: ["simpleparted"], hairColour: "#141010", top: "#18181c", legs: "#18181c", shoes: "#0a0a0a", hat: "fedora", hatColour: "#121214" },
  boss_widow: { sex: "f", skin: "#c99272", hair: ["long"], hairColour: "#0c0a0a", top: "#120f14", legs: "#120f14", shoes: "#0a0a0a" },
  boss_kid: { sex: "m", skin: "#a8724e", hair: ["buzzed"], hairColour: "#120e0c", top: "#d23a5a", legs: "#262a36", shoes: "#f2f2f2", hat: "cap", hatColour: "#1a1a22" },
  boss_ghost: { sex: "m", skin: "#e9d2c2", hair: ["buzzed"], hairColour: "#d8d8d8", top: "#2b2f36", legs: "#2b2f36", shoes: "#111", hat: "beanie", hatColour: "#2b2f36" },
  cop_m: { sex: "m", skin: "#c68a5e", hair: ["buzzed"], hairColour: "#1a1410", top: "#1d2f5c", legs: "#141a2c", shoes: "#0a0a0a", hat: "cap", hatColour: "#141a2c" },
  cop_f: { sex: "f", skin: "#e2b493", hair: ["buns"], hairColour: "#3a2418", top: "#1d2f5c", legs: "#141a2c", shoes: "#0a0a0a", hat: "cap", hatColour: "#141a2c" },
  swat_m: { sex: "m", skin: "#8d5a3b", hair: ["buzzed"], hairColour: "#111", top: "#16181c", legs: "#22262c", shoes: "#0a0a0a", hat: "helmet", hatColour: "#101114" },
  swat_f: { sex: "f", skin: "#d9a582", hair: ["buzzedfemale"], hairColour: "#111", top: "#16181c", legs: "#22262c", shoes: "#0a0a0a", hat: "helmet", hatColour: "#101114" },
  det_m: { sex: "m", skin: "#e8c2a0", hair: ["simpleparted"], hairColour: "#4a3424", top: "#8a7556", legs: "#2c2a28", shoes: "#2a1c12", hat: "fedora", hatColour: "#3a3128" },
  det_f: { sex: "f", skin: "#5a3a28", hair: ["long"], hairColour: "#0e0b09", top: "#6b5a46", legs: "#24262a", shoes: "#1a1210" },
};

export type Emote =
  | "idle"
  | "talk"
  | "arms"
  | "phone"
  | "no"
  | "dance"
  | "interact"
  | "pickup"
  | "yes"
  | "point"
  | "facepalm"
  | "open"
  | "sip"
  | "hop"
  | "gunIdle"
  | "aim"
  | "shoot"
  | "sprint"
  | "crouch"
  | "fix"
  | "fall"
  | "walk"
  | "carry"
  | "jog"
  | "sit"
  | "drive"
  | "surrender";

const CLIP: Record<Emote, string> = {
  idle: "Idle_Loop",
  talk: "Idle_Talking_Loop",
  arms: "Idle_FoldArms_Loop",
  phone: "Idle_TalkingPhone_Loop",
  no: "Idle_No_Loop",
  dance: "Dance_Loop",
  interact: "Interact",
  pickup: "PickUp_Table",
  yes: "Yes",
  point: "Spell_Simple_Shoot",
  facepalm: "Hit_Head",
  open: "Chest_Open",
  sip: "Consume",
  hop: "Jump_Land",
  gunIdle: "Pistol_Idle_Loop",
  aim: "Pistol_Aim_Neutral",
  shoot: "Pistol_Shoot",
  sprint: "Sprint_Loop",
  crouch: "Crouch_Idle_Loop",
  fix: "Fixing_Kneeling",
  fall: "Death01",
  walk: "Walk_Formal_Loop",
  carry: "Walk_Carry_Loop",
  jog: "Jog_Fwd_Loop",
  sit: "Sitting_Idle_Loop",
  drive: "Driving_Loop",
  surrender: "Fixing_Kneeling",
};
const LOOPING = new Set<Emote>(["idle", "talk", "arms", "phone", "no", "dance", "gunIdle", "aim", "shoot", "sprint", "crouch", "fix", "walk", "carry", "jog", "sit", "drive", "surrender"]);

// No clip has hands on the head, so "surrender" kneels with Fixing_Kneeling and then aims the arm
// bones after each mixer update. Directions are in the body's own space: x to its left, y up, z forward.
const SURRENDER: [string, THREE.Vector3][] = [
  ["upperarm_l", new THREE.Vector3(0.8, 0.55, -0.15)],
  ["lowerarm_l", new THREE.Vector3(-0.55, 0.5, -0.35)],
  ["upperarm_r", new THREE.Vector3(-0.8, 0.55, -0.15)],
  ["lowerarm_r", new THREE.Vector3(0.55, 0.5, -0.35)],
];
const tmp = { a: new THREE.Vector3(), b: new THREE.Vector3(), q: new THREE.Quaternion(), p: new THREE.Quaternion(), w: new THREE.Quaternion() };

/** Turns `bone` so the segment to its first child points along `dir` (body space). */
function aimBone(bone: THREE.Object3D, dir: THREE.Vector3, body: THREE.Quaternion) {
  const child = bone.children.find((c) => (c as THREE.Bone).isBone);
  if (!child || !bone.parent) return;
  bone.updateWorldMatrix(true, true);
  const from = tmp.a.setFromMatrixPosition(child.matrixWorld).sub(tmp.b.setFromMatrixPosition(bone.matrixWorld)).normalize();
  const to = tmp.b.copy(dir).normalize().applyQuaternion(body);
  const turn = tmp.q.setFromUnitVectors(from, to);
  bone.getWorldQuaternion(tmp.w);
  bone.parent.getWorldQuaternion(tmp.p);
  bone.quaternion.copy(tmp.p.invert().multiply(turn.multiply(tmp.w)));
}

// ---- one material for every body ----------------------------------------------------------------
// Colours by region: 0 skin, 1 top, 2 forearm (sleeve or skin), 3 legs, 4 shoes, 5 eyes, 6 brows.
// The outfit is cut in the fragment shader along straight lines through the bind-pose skeleton (neck,
// waist, ankles; elbows and wrists along each arm), so hems stay clean however low-poly the body is.
interface Cuts {
  neck: number;
  waist: number;
  ankle: number;
  arms: THREE.Vector3[]; // shoulder, elbow, wrist: left then right
}
function cutsOf(mesh: THREE.SkinnedMesh): Cuts {
  const at = (name: string) => {
    const i = mesh.skeleton.bones.findIndex((b) => b.name === name);
    return new THREE.Vector3().setFromMatrixPosition(mesh.skeleton.boneInverses[i].clone().invert());
  };
  return {
    neck: at("neck_01").y + 0.05,
    waist: at("pelvis").y + 0.07,
    ankle: at("foot_l").y + 0.04,
    arms: ["l", "r"].flatMap((s) => [at(`upperarm_${s}`), at(`lowerarm_${s}`), at(`hand_${s}`)]),
  };
}
const REGION_GLSL = `
uniform vec3 uCut;
uniform vec3 uArm[6];
int outfitRegion(vec3 p, int r) {
  if (r >= 5) return r;
  if (r == 1 || r == 2) {
    int k = r == 1 ? 0 : 3;
    vec3 axis = uArm[k + 2] - uArm[k];
    float len = dot(axis, axis);
    float t = dot(p - uArm[k], axis) / len;
    float elbow = dot(uArm[k + 1] - uArm[k], axis) / len;
    return t > 0.97 ? 0 : t > elbow + 0.04 ? 2 : 1;
  }
  return p.y > uCut.x ? 0 : p.y > uCut.y ? 1 : p.y > uCut.z ? 3 : 4;
}`;

function bodyMaterial(colours: string[], cuts: Cuts, sleeves: boolean) {
  const m = toon("#ffffff").clone();
  const value = colours.map((c) => new THREE.Color(c));
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uRegion = { value };
    sh.uniforms.uCut = { value: new THREE.Vector3(cuts.neck, cuts.waist, cuts.ankle) };
    sh.uniforms.uArm = { value: cuts.arms };
    sh.uniforms.uSleeves = { value: sleeves ? 1 : 0 };
    // Clothes stand off the body a little, so a painted region reads as a jacket or trousers.
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>\nattribute float _region;\nflat varying int vRegion;\nvarying vec3 vBind;\nuniform int uSleeves;\n${REGION_GLSL}`)
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vRegion = int(_region + 0.5);
vBind = position;
int cloth = outfitRegion(position, vRegion);
float puff = cloth == 1 ? (vRegion == 0 ? 0.022 : 0.012) : cloth == 2 ? (uSleeves == 1 ? 0.0 : 0.01) : cloth == 3 ? 0.012 : cloth == 4 ? 0.016 : 0.0;
transformed += normal * puff;`,
      );
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\nuniform vec3 uRegion[7];\nflat varying int vRegion;\nvarying vec3 vBind;\n${REGION_GLSL}`)
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.rgb = uRegion[outfitRegion(vBind, vRegion)];");
  };
  m.customProgramCacheKey = () => "snitch-body-3";
  return m;
}

// ---- small things built in code ----------------------------------------------------------------
const hatGeometry = (() => {
  const merge = (parts: THREE.BufferGeometry[]) => {
    const g = mergeGeometries(parts);
    parts.forEach((p) => p.dispose());
    return g;
  };
  const cap = merge([
    new THREE.SphereGeometry(0.105, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.CylinderGeometry(0.08, 0.08, 0.01, 10, 1, false, -Math.PI / 2, Math.PI).translate(0, 0.005, 0.09).scale(1, 1, 1.2),
  ]);
  const fedora = merge([new THREE.CylinderGeometry(0.085, 0.1, 0.1, 12).translate(0, 0.05, 0), new THREE.CylinderGeometry(0.17, 0.17, 0.012, 16)]);
  const beanie = new THREE.SphereGeometry(0.11, 12, 6, 0, Math.PI * 2, 0, Math.PI / 1.8).scale(1, 1.15, 1);
  const helmet = new THREE.SphereGeometry(0.125, 12, 6, 0, Math.PI * 2, 0, Math.PI / 1.9).scale(1, 1, 1.08);
  return { cap, fedora, beanie, helmet } satisfies Record<Hat, THREE.BufferGeometry>;
})();
const HAT_LIFT: Record<Hat, number> = { cap: -0.06, fedora: -0.04, beanie: -0.07, helmet: -0.08 };

const gunGeometry = mergeGeometries([new THREE.BoxGeometry(0.03, 0.1, 0.035).translate(0, -0.03, 0), new THREE.BoxGeometry(0.03, 0.035, 0.17).translate(0, 0.03, 0.06)]);
const gunMaterial = toon("#1b1c20");
const GUN_POS: [number, number, number] = [0, 0.1, 0.03];
const GUN_ROT: [number, number, number] = [Math.PI / 2, 0, 0];

// Soft round shadow under the feet: cheaper than any real shadow map.
const blobGeometry = new THREE.CircleGeometry(0.42, 20).rotateX(-Math.PI / 2);
const blobMaterial = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(0,0,0,0.55)");
  r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false });
})();
export function Blob({ scale = 1 }: { scale?: number }) {
  return <mesh geometry={blobGeometry} material={blobMaterial} position-y={0.012} scale={scale} renderOrder={-1} />;
}

export function Character({
  model,
  emote = "idle",
  oneShot,
  pistol = false,
  phase = 0,
  outfit,
  uniform,
  shadow = true,
}: {
  model: Model;
  emote?: Emote;
  oneShot?: { emote: Emote; at: number };
  pistol?: boolean;
  /** Offsets looping clips so a group doesn't move in lockstep. */
  phase?: number;
  /** Clothing colours: top, then legs. */
  outfit?: string[];
  /** Colour for police gear (top and cap). */
  uniform?: string;
  shadow?: boolean;
}) {
  const look = LOOKS[model];
  const body = useGLTF(BODY[look.sex]);
  const hairs = useGLTF(HAIR);
  const a1 = useGLTF(ANIMS[0]);
  const a2 = useGLTF(ANIMS[1]);

  const key = `${model}|${outfit?.join(",") ?? ""}|${uniform ?? ""}`;
  const root = useMemo(() => {
    const top = uniform ?? outfit?.[0] ?? look.top;
    const legs = outfit?.[1] ?? look.legs;
    const colours = [look.skin, top, look.sleeves ? look.skin : top, legs, look.shoes, "#0b0b0d", look.hairColour];
    const r = cloneSkinned(body.scene) as THREE.Group;
    // hats and guns ride bones: never fold them into a static batch
    r.userData.dynamic = true;
    const bones = new Map<string, THREE.Bone>();
    let skinned: THREE.SkinnedMesh | undefined;
    r.traverse((o) => {
      if ((o as THREE.Bone).isBone) bones.set(o.name, o as THREE.Bone);
      const m = o as THREE.SkinnedMesh;
      if (m.isSkinnedMesh) {
        skinned = m;
        m.material = bodyMaterial(colours, cutsOf(m), !!look.sleeves);
        m.frustumCulled = false;
      }
    });
    r.updateMatrixWorld(true);

    // Hair is skinned to the head bone: rebind each style to this skeleton.
    // Short styles are close-fitting caps that sink into the skull at this detail: lift them off it.
    const hairMat = toon(look.hairColour).clone();
    hairMat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\ntransformed += normal * 0.004;");
    };
    hairMat.customProgramCacheKey = () => "snitch-hair";
    hairs.scene.updateMatrixWorld(true);
    for (const style of look.hair) {
      const src = hairs.scene.getObjectByName(`hair_${style}`) as THREE.SkinnedMesh | undefined;
      if (!src || !skinned?.parent) continue;
      const sm = src.clone() as THREE.SkinnedMesh;
      // Each style was sculpted on its own body's head (male or female), but the file carries one rig. Bind
      // it with the wearer's own bind pose, or a female head is 5 cm lower than the hair expects.
      const own = skinned.skeleton;
      const mapped = src.skeleton.bones.map((b) => bones.get(b.name));
      const inverses = src.skeleton.bones.map((b) => own.boneInverses[own.bones.findIndex((x) => x.name === b.name)]);
      if (mapped.some((b) => !b) || inverses.some((m) => !m)) continue;
      sm.bind(new THREE.Skeleton(mapped as THREE.Bone[], inverses), src.bindMatrix);
      sm.material = hairMat;
      sm.frustumCulled = false;
      sm.position.copy(skinned.position);
      sm.quaternion.copy(skinned.quaternion);
      sm.scale.copy(skinned.scale);
      skinned.parent.add(sm);
    }

    // Hats sit on the crown, upright in the bind pose, and ride the head bone from then on.
    const head = bones.get("Head");
    if (look.hat && head && skinned) {
      skinned.geometry.computeBoundingBox();
      const crownY = skinned.geometry.boundingBox!.max.y;
      const crown = new THREE.Vector3(0, crownY + HAT_LIFT[look.hat], 0.01).applyMatrix4(skinned.matrixWorld);
      const hat = new THREE.Mesh(hatGeometry[look.hat], toon(uniform ? look.hatColour! : (look.hatColour ?? top)));
      hat.position.copy(head.worldToLocal(crown.clone()));
      hat.position.z += look.hat === "fedora" ? 0 : 0.01;
      hat.quaternion.copy(head.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(r.getWorldQuaternion(new THREE.Quaternion())));
      head.add(hat);
    }

    const hand = bones.get("hand_r");
    if (hand) {
      const gun = new THREE.Mesh(gunGeometry, gunMaterial);
      gun.name = "pistol";
      gun.visible = false;
      gun.position.set(...GUN_POS);
      gun.rotation.set(...GUN_ROT);
      hand.add(gun);
    }
    return r;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [body.scene, hairs.scene, key]);

  useEffect(
    () => () => {
      root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh && m.material !== gunMaterial) (m.material as THREE.Material).dispose();
      });
    },
    [root],
  );

  const mixer = useMemo(() => new THREE.AnimationMixer(root), [root]);
  const clips = useMemo(() => new Map([...a1.animations, ...a2.animations].map((c) => [c.name, c])), [a1.animations, a2.animations]);
  const current = useRef<THREE.AnimationAction | null>(null);
  const baseEmote = useRef<Emote>(emote);

  const play = (e: Emote, fade = 0.35) => {
    const clip = clips.get(CLIP[e]);
    if (!clip) return;
    const next = mixer.clipAction(clip);
    const loop = LOOPING.has(e);
    next.reset();
    next.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    next.clampWhenFinished = !loop;
    if (loop) next.time = (phase * 0.731) % clip.duration;
    next.timeScale = loop ? 0.9 + ((phase * 13) % 20) / 100 : 1;
    next.play();
    if (current.current && current.current !== next) current.current.crossFadeTo(next, fade, false);
    current.current = next;
    return clip.duration / next.timeScale;
  };

  useEffect(() => {
    baseEmote.current = emote;
    play(emote);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emote, mixer]);

  useEffect(() => {
    if (!oneShot) return;
    const d = play(oneShot.emote, 0.2) ?? 1;
    if (LOOPING.has(oneShot.emote)) return;
    const t = setTimeout(() => play(baseEmote.current, 0.4), Math.max(300, d * 1000 - 350));
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oneShot?.at]);

  useEffect(() => {
    const gun = root.getObjectByName("pistol");
    if (gun) gun.visible = pistol;
  }, [root, pistol]);
  useEffect(() => () => void mixer.stopAllAction(), [mixer]);
  const posing = useRef(false);
  posing.current = (oneShot?.emote ?? emote) === "surrender" || emote === "surrender";
  const bodyQuat = useMemo(() => new THREE.Quaternion(), []);
  useFrame((_, dt) => {
    mixer.update(Math.min(dt, 0.05));
    if (!posing.current) return;
    root.getWorldQuaternion(bodyQuat);
    for (const [name, dir] of SURRENDER) {
      const b = root.getObjectByName(name);
      if (b) aimBone(b, dir, bodyQuat);
    }
  });

  return (
    <>
      <primitive object={root} />
      {shadow && <Blob />}
    </>
  );
}

[BODY.m, BODY.f, HAIR, ...ANIMS].forEach((u) => useGLTF.preload(u));
