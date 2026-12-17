"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { Environment, Float, Lightformer, Sparkles } from "@react-three/drei";
import { sfx } from "@/lib/sfx";

export function useHeartGeometry() {
  return useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(5, 5);
    s.bezierCurveTo(5, 5, 4, 0, 0, 0);
    s.bezierCurveTo(-6, 0, -6, 7, -6, 7);
    s.bezierCurveTo(-6, 11, -3, 15.4, 5, 19);
    s.bezierCurveTo(12, 15.4, 16, 11, 16, 7);
    s.bezierCurveTo(16, 7, 16, 0, 10, 0);
    s.bezierCurveTo(7, 0, 5, 5, 5, 5);
    const g = new THREE.ExtrudeGeometry(s, {
      depth: 3.2,
      bevelEnabled: true,
      bevelSegments: 10,
      steps: 1,
      bevelSize: 2.2,
      bevelThickness: 2.2,
      curveSegments: 48,
    });
    g.center();
    g.rotateZ(Math.PI);
    g.scale(0.1, 0.1, 0.1);
    g.computeVertexNormals();
    return g;
  }, []);
}

function BigHeart({ geometry }: { geometry: THREE.BufferGeometry }) {
  const ref = useRef<THREE.Mesh>(null);
  const pulse = useRef(0);
  const [hover, setHover] = useState(false);
  const vw = useThree((s) => s.viewport.width);
  const fit = Math.min(1, vw / 6.5);

  useFrame((state, dt) => {
    const m = ref.current;
    if (!m) return;
    const t = state.clock.elapsedTime;
    pulse.current = Math.max(0, pulse.current - dt * 2.2);
    // hartslag
    const beat = 1 + Math.pow(Math.max(0, Math.sin(t * 2.4)), 12) * 0.06 + pulse.current * 0.35;
    m.scale.setScalar(beat * fit * (hover ? 1.06 : 1));
    // volgt de muis
    m.rotation.y = THREE.MathUtils.lerp(m.rotation.y, state.pointer.x * 0.7 + Math.sin(t * 0.4) * 0.3, 0.05);
    m.rotation.x = THREE.MathUtils.lerp(m.rotation.x, -state.pointer.y * 0.4, 0.05);
  });

  return (
    <mesh
      ref={ref}
      geometry={geometry}
      onPointerOver={() => {
        setHover(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHover(false);
        document.body.style.cursor = "";
      }}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        pulse.current = 1;
        sfx.heart();
        window.dispatchEvent(new CustomEvent("heart-burst", { detail: { x: e.nativeEvent.clientX, y: e.nativeEvent.clientY } }));
      }}
    >
      <meshPhysicalMaterial
        color="#ff2e93"
        roughness={0.12}
        metalness={0.15}
        clearcoat={1}
        clearcoatRoughness={0.05}
        sheen={0.4}
        sheenColor="#ffd6ea"
        iridescence={0.6}
        iridescenceIOR={1.4}
        emissive="#ff0a78"
        emissiveIntensity={0.08}
      />
    </mesh>
  );
}

const PALETTE = ["#ff2e93", "#ffb3d9", "#ffffff", "#b69cff", "#ff5aa8", "#ffd6ea"];

function SmallHearts({ geometry, count = 18 }: { geometry: THREE.BufferGeometry; count?: number }) {
  const items = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2;
        const r = 2.6 + Math.random() * 2.6;
        return {
          pos: [Math.cos(a) * r * 1.4, Math.sin(a) * r * 0.75, -1.5 - Math.random() * 4] as [number, number, number],
          scale: 0.18 + Math.random() * 0.32,
          color: PALETTE[i % PALETTE.length],
          rot: [Math.random(), Math.random() * Math.PI, Math.random() * 0.5] as [number, number, number],
          speed: 0.8 + Math.random() * 1.6,
        };
      }),
    [count]
  );
  return (
    <>
      {items.map((h, i) => (
        <Float key={i} speed={h.speed} rotationIntensity={1.6} floatIntensity={2}>
          <mesh geometry={geometry} position={h.pos} scale={h.scale} rotation={h.rot}>
            <meshPhysicalMaterial
              color={h.color}
              roughness={0.18}
              metalness={h.color === "#ffffff" ? 0.9 : 0.1}
              clearcoat={1}
              transmission={i % 4 === 0 ? 0.6 : 0}
              thickness={1}
            />
          </mesh>
        </Float>
      ))}
    </>
  );
}

function Rig() {
  useFrame((state) => {
    state.camera.position.x = THREE.MathUtils.lerp(state.camera.position.x, state.pointer.x * 0.6, 0.03);
    state.camera.position.y = THREE.MathUtils.lerp(state.camera.position.y, state.pointer.y * 0.4, 0.03);
    state.camera.lookAt(0, 0, 0);
  });
  return null;
}

function Scene({ small = 18, big = true }: { small?: number; big?: boolean }) {
  const geo = useHeartGeometry();
  return (
    <>
      <ambientLight intensity={0.4} />
      <pointLight position={[4, 3, 5]} intensity={22} color="#ffd6ea" />
      <pointLight position={[-5, -2, 3]} intensity={30} color="#b69cff" />
      <spotLight position={[0, 6, 4]} angle={0.5} penumbra={1} intensity={30} color="#ff2e93" />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={2} position={[0, 4, -6]} scale={[12, 2, 1]} color="#ffffff" />
        <Lightformer form="rect" intensity={6} position={[-5, 0, 1]} rotation-y={Math.PI / 2} scale={[8, 1, 1]} color="#ff2e93" />
        <Lightformer form="rect" intensity={5} position={[5, 1, 1]} rotation-y={-Math.PI / 2} scale={[8, 1.5, 1]} color="#b69cff" />
        <Lightformer form="ring" intensity={1.2} position={[0, 0, 6]} scale={3} color="#ffd6ea" />
      </Environment>
      {big && (
        <Float speed={1.4} rotationIntensity={0.2} floatIntensity={0.8} position={[0, 0.55, 0]}>
          <BigHeart geometry={geo} />
        </Float>
      )}
      <SmallHearts geometry={geo} count={small} />
      <Sparkles count={80} scale={[12, 7, 6]} size={2.5} speed={0.4} color="#ffb3d9" />
      <Rig />
    </>
  );
}

export default function Hearts3D({ small, big, className = "" }: { small?: number; big?: boolean; className?: string }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (!wrap.current) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "100px" });
    io.observe(wrap.current);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={wrap} className={className}>
      <Canvas
        frameloop={visible ? "always" : "never"}
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 6.5], fov: 45 }}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping }}
        eventSource={typeof document !== "undefined" ? (document.body as HTMLElement) : undefined}
        eventPrefix="client"
      >
        <Scene small={small} big={big} />
      </Canvas>
    </div>
  );
}
