"use client";
/* eslint-disable react-hooks/immutability -- React Three Fiber animates by mutating Three.js objects inside useFrame; that is its intended model, and the React Compiler is not enabled. */

/**
 * "The Director's constellation": an iridescent Director orb inside a helix of film frames
 * (real template art and app screenshots). Scrolling past the hero unspools the helix into
 * a straight timeline strip: scattered ideas become an ordered edit.
 */
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import { Bloom, EffectComposer } from "@react-three/postprocessing";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { TEMPLATES } from "@/lib/templates";
import { templateArt } from "@/lib/template-art";

const BRAND = ["#8b7cff", "#ec6bc9", "#ff9e5e"].map((c) => new THREE.Color(c));
const BG = "#08080b";
const FRAME_W = 1.6;
const FRAME_H = 1.0;
const SCREENS = ["story", "canvas", "edit", "director-approval", "home", "template"];

/* ───────────── shaders ───────────── */

const orbVertex = /* glsl */ `
  uniform float uTime;
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vPos;
  void main() {
    vec3 p = position;
    float n = sin(p.x * 2.1 + uTime * 0.9) * sin(p.y * 2.4 + uTime * 0.7) * sin(p.z * 1.9 + uTime * 0.8);
    p += normal * n * 0.07;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    vNormal = normalize(normalMatrix * normal);
    vView = -mv.xyz;
    vPos = p;
    gl_Position = projectionMatrix * mv;
  }
`;

const orbFragment = /* glsl */ `
  uniform float uTime;
  uniform vec3 uA;
  uniform vec3 uB;
  uniform vec3 uC;
  varying vec3 vNormal;
  varying vec3 vView;
  varying vec3 vPos;
  void main() {
    float f = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 2.0);
    float g = 0.5 + 0.5 * sin(vPos.y * 1.7 + uTime * 0.55 + atan(vPos.z, vPos.x) * 1.0);
    vec3 col = mix(mix(uA, uB, smoothstep(0.0, 0.6, g)), uC, smoothstep(0.55, 1.0, g));
    col = col * (0.32 + 0.9 * f) + vec3(1.0, 0.92, 1.0) * pow(f, 3.0) * 0.8;
    gl_FragColor = vec4(col * 1.15, 1.0);
  }
`;

const frameVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const frameFragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uCover;
  uniform vec3 uTint;
  uniform float uOpacity;
  varying vec2 vUv;
  float sdBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  void main() {
    vec2 p = vUv - 0.5;
    vec2 ps = vec2(p.x * ${(FRAME_W / FRAME_H).toFixed(2)}, p.y);
    float d = sdBox(ps, vec2(${(FRAME_W / FRAME_H / 2).toFixed(2)}, 0.5), 0.05);
    if (d > 0.0) discard;
    float band = step(0.385, abs(p.y));
    vec2 iuv = vec2(vUv.x, (vUv.y - 0.115) / 0.77);
    iuv = (iuv - 0.5) * uCover + 0.5;
    vec3 img = texture2D(uMap, iuv).rgb;
    vec3 col = mix(img, vec3(0.035, 0.035, 0.05), band);
    float hx = fract(vUv.x * 16.0);
    float hole = step(0.32, hx) * step(hx, 0.68) * step(0.412, abs(p.y)) * step(abs(p.y), 0.468);
    col = mix(col, vec3(0.22, 0.2, 0.26), hole);
    col += uTint * (1.0 - smoothstep(0.0, 0.03, -d)) * 1.2;
    gl_FragColor = vec4(col, uOpacity);
  }
`;

const pointsVertex = /* glsl */ `
  uniform float uTime;
  uniform float uPixelRatio;
  attribute float aSeed;
  attribute vec3 aColor;
  varying vec3 vColor;
  void main() {
    vec3 p = position;
    p.y += sin(uTime * 0.25 + aSeed * 6.28) * 0.35;
    p.x += cos(uTime * 0.18 + aSeed * 4.0) * 0.25;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (2.0 + aSeed * 3.5) * uPixelRatio * (8.0 / -mv.z);
    vColor = aColor;
    gl_Position = projectionMatrix * mv;
  }
`;

const pointsFragment = /* glsl */ `
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vColor, a * 0.7);
  }
`;

/* ───────────── textures ───────────── */

function rasterize(src: string, width = 640): Promise<THREE.Texture> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      const h = Math.round((width * (img.naturalHeight || 9)) / (img.naturalWidth || 16));
      const c = document.createElement("canvas");
      c.width = width;
      c.height = h;
      c.getContext("2d")!.drawImage(img, 0, 0, width, h);
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      resolve(t);
    };
    img.onerror = reject;
    img.src = src;
  });
}

/* ───────────── scene parts ───────────── */

interface FrameSlot {
  src: string;
  tint: THREE.Color;
}

function useFrameSlots(count: number): FrameSlot[] {
  return useMemo(() => {
    const art = TEMPLATES.filter((t) => t.format !== "kids" || t.featured).slice(0, count - SCREENS.length);
    const slots: FrameSlot[] = [];
    let a = 0;
    for (let i = 0; i < count; i++) {
      const useScreen = i % 3 === 1 && slots.filter((s) => s.src.startsWith("/landing")).length < SCREENS.length;
      const src = useScreen ? `/landing/frames/${SCREENS[slots.filter((s) => s.src.startsWith("/landing")).length]}.webp` : templateArt(art[a++ % art.length], "16:9");
      slots.push({ src, tint: BRAND[i % 3].clone().multiplyScalar(0.9) });
    }
    return slots;
  }, [count]);
}

function Frames({ count, progress }: { count: number; progress: React.RefObject<number> }) {
  const slots = useFrameSlots(count);
  const group = useRef<THREE.Group>(null);
  const meshes = useRef<(THREE.Mesh | null)[]>([]);
  const geo = useMemo(() => new THREE.PlaneGeometry(FRAME_W, FRAME_H, 1, 1), []);
  const placeholder = useMemo(() => {
    const t = new THREE.DataTexture(new Uint8Array([20, 20, 28, 255]), 1, 1);
    t.needsUpdate = true;
    return t;
  }, []);
  const materials = useMemo(
    () =>
      slots.map(
        (s) =>
          new THREE.ShaderMaterial({
            vertexShader: frameVertex,
            fragmentShader: frameFragment,
            transparent: true,
            side: THREE.DoubleSide,
            depthWrite: false,
            uniforms: { uMap: { value: placeholder }, uCover: { value: new THREE.Vector2(1, 1) }, uTint: { value: s.tint }, uOpacity: { value: 0 } },
          }),
      ),
    [slots, placeholder],
  );

  useEffect(() => {
    let cancelled = false;
    slots.forEach((s, i) => {
      void rasterize(s.src).then((tex) => {
        if (cancelled) return tex.dispose();
        const img = tex.image as HTMLCanvasElement;
        const texAspect = img.width / img.height;
        const boxAspect = FRAME_W / (FRAME_H * 0.77);
        materials[i].uniforms.uCover.value.set(texAspect > boxAspect ? boxAspect / texAspect : 1, texAspect > boxAspect ? 1 : texAspect / boxAspect);
        materials[i].uniforms.uMap.value = tex;
      });
    });
    return () => {
      cancelled = true;
      materials.forEach((m) => {
        (m.uniforms.uMap.value as THREE.Texture).dispose();
        m.dispose();
      });
      geo.dispose();
    };
  }, [slots, materials, geo]);

  // Two layouts: a helix (ideas) and a straight timeline strip (the edit).
  const layouts = useMemo(() => {
    const helix: { pos: THREE.Vector3; quat: THREE.Quaternion }[] = [];
    const line: { pos: THREE.Vector3; quat: THREE.Quaternion }[] = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 * 1.6;
      const r = 2.75;
      const pos = new THREE.Vector3(Math.cos(a) * r, (i - count / 2) * 0.17, Math.sin(a) * r);
      const quat = new THREE.Quaternion().setFromAxisAngle(up, -a + Math.PI / 2);
      helix.push({ pos, quat });
      line.push({ pos: new THREE.Vector3((i - (count - 1) / 2) * (FRAME_W + 0.12), -0.1, 0.6), quat: new THREE.Quaternion() });
    }
    return { helix, line };
  }, [count]);

  const tmpPos = useMemo(() => new THREE.Vector3(), []);
  const tmpQuat = useMemo(() => new THREE.Quaternion(), []);
  const spin = useRef(0);
  const slide = useRef(0);

  useFrame((state, dt) => {
    const p = progress.current ?? 0;
    const e = p * p * (3 - 2 * p);
    spin.current += dt * 0.09 * (1 - e);
    slide.current += dt * 0.35 * e;
    const g = group.current;
    if (!g) return;
    g.rotation.y = spin.current * (1 - e);
    g.rotation.x = 0.18 * (1 - e);
    const stripW = count * (FRAME_W + 0.12);
    meshes.current.forEach((m, i) => {
      if (!m) return;
      const h = layouts.helix[i];
      const l = layouts.line[i];
      tmpPos.copy(l.pos);
      tmpPos.x = ((((l.pos.x - slide.current + stripW / 2) % stripW) + stripW) % stripW) - stripW / 2;
      m.position.lerpVectors(h.pos, tmpPos, e);
      tmpQuat.copy(h.quat).slerp(l.quat, e);
      m.quaternion.copy(tmpQuat);
      const mat = materials[i];
      mat.uniforms.uOpacity.value = Math.min(1, mat.uniforms.uOpacity.value + dt * 1.2);
    });
    void state;
  });

  return (
    <group ref={group} scale={0.86}>
      {slots.map((_, i) => (
        <mesh key={i} ref={(m) => void (meshes.current[i] = m)} geometry={geo} material={materials[i]} />
      ))}
    </group>
  );
}

function Orb({ progress }: { progress: React.RefObject<number> }) {
  const mesh = useRef<THREE.Mesh>(null);
  const halo = useRef<THREE.Mesh>(null);
  const material = useMemo(
    () => new THREE.ShaderMaterial({ vertexShader: orbVertex, fragmentShader: orbFragment, uniforms: { uTime: { value: 0 }, uA: { value: BRAND[0] }, uB: { value: BRAND[1] }, uC: { value: BRAND[2] } } }),
    [],
  );
  const haloTex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const grd = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, "rgba(236,107,201,0.55)");
    grd.addColorStop(0.35, "rgba(139,124,255,0.22)");
    grd.addColorStop(1, "rgba(8,8,11,0)");
    g.fillStyle = grd;
    g.fillRect(0, 0, 256, 256);
    return new THREE.CanvasTexture(c);
  }, []);
  useEffect(() => () => (material.dispose(), haloTex.dispose()), [material, haloTex]);
  useFrame((state) => {
    const p = progress.current ?? 0;
    const e = p * p * (3 - 2 * p);
    material.uniforms.uTime.value = state.clock.elapsedTime;
    if (mesh.current) {
      const s = 1.25 * (1 - e * 0.55);
      mesh.current.scale.setScalar(s);
      mesh.current.position.y = Math.sin(state.clock.elapsedTime * 0.8) * 0.08 + e * 1.6;
      mesh.current.rotation.y = state.clock.elapsedTime * 0.15;
    }
    if (halo.current) {
      halo.current.quaternion.copy(state.camera.quaternion);
      halo.current.position.copy(mesh.current?.position ?? halo.current.position);
      halo.current.scale.setScalar(5.2 * (1 - e * 0.5));
    }
  });
  return (
    <>
      <mesh ref={halo}>
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial map={haloTex} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <mesh ref={mesh} material={material}>
        <icosahedronGeometry args={[1, 48]} />
      </mesh>
    </>
  );
}

function Dust({ count }: { count: number }) {
  const { gl } = useThree();
  const { geometry, material } = useMemo(() => {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    let s = 7;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < count; i++) {
      const r = 4 + rnd() * 9;
      const th = rnd() * Math.PI * 2;
      const ph = Math.acos(2 * rnd() - 1);
      pos.set([r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) * 0.6, r * Math.sin(ph) * Math.sin(th) - 2], i * 3);
      const c = BRAND[i % 3];
      col.set([c.r, c.g, c.b], i * 3);
      seed[i] = rnd();
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geometry.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    geometry.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    const material = new THREE.ShaderMaterial({
      vertexShader: pointsVertex,
      fragmentShader: pointsFragment,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: Math.min(gl.getPixelRatio(), 2) } },
    });
    return { geometry, material };
  }, [count, gl]);
  useEffect(() => () => (geometry.dispose(), material.dispose()), [geometry, material]);
  useFrame((state) => void (material.uniforms.uTime.value = state.clock.elapsedTime));
  return <points geometry={geometry} material={material} />;
}

function Rig({ progress, offsetX }: { progress: React.RefObject<number>; offsetX: number }) {
  const { camera, pointer } = useThree();
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame(() => {
    const p = progress.current ?? 0;
    const e = p * p * (3 - 2 * p);
    camera.position.x += (pointer.x * 0.7 - offsetX * (1 - e) - camera.position.x) * 0.05;
    camera.position.y += (pointer.y * 0.45 + e * 0.4 - camera.position.y) * 0.05;
    camera.position.z += (10.4 - e * 2.4 - camera.position.z) * 0.05;
    target.set(-offsetX * (1 - e), e * 0.3, 0);
    camera.lookAt(target);
  });
  return null;
}

/* ───────────── canvas ───────────── */

export default function HeroScene({ onReady }: { onReady?: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const [visible, setVisible] = useState(true);
  const [high, setHigh] = useState(true);
  const [wide, setWide] = useState(false);
  const [small, setSmall] = useState(false);

  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    const onScroll = () => {
      const h = el.parentElement?.offsetHeight ?? window.innerHeight;
      progress.current = Math.min(1, Math.max(0, window.scrollY / (h * 0.7)));
    };
    const onResize = () => {
      setWide(window.innerWidth >= 1024);
      setSmall(window.innerWidth < 640);
    };
    onScroll();
    onResize();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
    };
  }, []);

  return (
    <div ref={wrap} className="absolute inset-0" aria-hidden>
      <Canvas
        dpr={[1, high ? 1.75 : 1.25]}
        frameloop={visible ? "always" : "never"}
        camera={{ position: [0, 0, 10.4], fov: 40, near: 0.1, far: 60 }}
        gl={{ antialias: true, powerPreference: "high-performance", alpha: false }}
        onCreated={({ scene }) => {
          scene.background = new THREE.Color(BG);
          scene.fog = new THREE.Fog(BG, 9, 20);
          onReady?.();
        }}
      >
        <PerformanceMonitor onDecline={() => setHigh(false)} />
        <Rig progress={progress} offsetX={wide ? 3.1 : 0} />
        <Orb progress={progress} />
        <Frames count={small ? 14 : 20} progress={progress} />
        <Dust count={small ? 500 : 1200} />
        {high && !small && (
          <EffectComposer multisampling={0}>
            <Bloom intensity={0.85} luminanceThreshold={0.55} luminanceSmoothing={0.3} mipmapBlur />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}
