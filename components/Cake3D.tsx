"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame } from "@react-three/fiber";
import { Environment, Lightformer, OrbitControls, Sparkles } from "@react-three/drei";
import { useHeartGeometry } from "./Hearts3D";

const SPRINKLE = ["#ffffff", "#ff2e93", "#b69cff", "#d9ff3d", "#7ad7ff", "#ffd27a"];

function Candle({ angle, radius, y, i, blown, color, wind }: { angle: number; radius: number; y: number; i: number; blown: boolean; color: string; wind: { current: number } }) {
  const flame = useRef<THREE.Group>(null);
  const smoke = useRef<THREE.Mesh>(null);
  const t0 = useRef<number | null>(null);
  const x = Math.cos(angle) * radius;
  const z = Math.sin(angle) * radius;
  const h = 0.55;

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    if (blown && t0.current === null) t0.current = t;
    if (!blown) t0.current = null;
    const w = wind.current;
    const since = t0.current === null ? -1 : t - t0.current;
    const f = flame.current;
    if (f) {
      if (since < 0) {
        // flakkert harder en buigt weg als ze blaast
        const amp = 1 + w * 4;
        const n = (Math.sin(t * 13 + i) * 0.08 + Math.sin(t * 23 + i * 2) * 0.05) * amp;
        f.scale.set(1 + n * 0.5, Math.max(0.3, 1 + n - w * 0.45), 1 + n * 0.5);
        f.rotation.z = Math.sin(t * 7 + i) * 0.12 * amp - w * 1.1;
        f.rotation.x = w * 0.4 * Math.sin(t * 19 + i);
      } else {
        const s = Math.max(0, 1 - since * 6);
        f.scale.set(s, s * 0.6, s);
        f.rotation.z = -0.5;
      }
    }
    const sm = smoke.current;
    if (sm) {
      if (since > 0 && since < 3) {
        sm.visible = true;
        sm.position.y = h + 0.15 + since * 0.6;
        sm.position.x = Math.sin(since * 3 + i) * 0.06;
        const sc = 0.04 + since * 0.08;
        sm.scale.setScalar(sc);
        (sm.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.45 - since * 0.15);
      } else sm.visible = false;
    }
  });

  return (
    <group position={[x, y, z]}>
      <mesh position={[0, h / 2, 0]}>
        <cylinderGeometry args={[0.045, 0.045, h, 12]} />
        <meshPhysicalMaterial color={color} roughness={0.35} clearcoat={0.6} />
      </mesh>
      {/* streepjes */}
      {[0.12, 0.27, 0.42].map((sy) => (
        <mesh key={sy} position={[0, sy, 0]}>
          <cylinderGeometry args={[0.047, 0.047, 0.035, 12]} />
          <meshStandardMaterial color="#ffffff" />
        </mesh>
      ))}
      <mesh position={[0, h + 0.03, 0]}>
        <cylinderGeometry args={[0.008, 0.008, 0.06, 6]} />
        <meshBasicMaterial color="#222" />
      </mesh>
      <group ref={flame} position={[0, h + 0.13, 0]}>
        <mesh scale={[0.055, 0.12, 0.055]}>
          <sphereGeometry args={[1, 16, 16]} />
          <meshBasicMaterial color="#fff3c4" toneMapped={false} />
        </mesh>
        <mesh scale={[0.1, 0.18, 0.1]} position={[0, 0.02, 0]}>
          <sphereGeometry args={[1, 16, 16]} />
          <meshBasicMaterial color="#ffae42" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
      <mesh ref={smoke} visible={false}>
        <sphereGeometry args={[1, 10, 10]} />
        <meshBasicMaterial color="#d9d0dc" transparent opacity={0.4} depthWrite={false} />
      </mesh>
    </group>
  );
}

function Drips({ radius, y, color, count, seed }: { radius: number; y: number; color: string; count: number; seed: number }) {
  const drips = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const a = (i / count) * Math.PI * 2 + seed;
        const len = 0.08 + ((Math.sin(i * 12.9898 + seed) + 1) / 2) * 0.28;
        return { a, len };
      }),
    [count, seed]
  );
  return (
    <>
      <mesh position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[radius, 0.09, 16, 80]} />
        <meshPhysicalMaterial color={color} roughness={0.25} clearcoat={1} />
      </mesh>
      {drips.map((d, i) => (
        <mesh key={i} position={[Math.cos(d.a) * (radius + 0.02), y - d.len / 2 - 0.04, Math.sin(d.a) * (radius + 0.02)]}>
          <capsuleGeometry args={[0.06, d.len, 4, 8]} />
          <meshPhysicalMaterial color={color} roughness={0.25} clearcoat={1} />
        </mesh>
      ))}
    </>
  );
}

function Cake({ age, out, wind }: { age: number; out: number; wind: { current: number } }) {
  const heart = useHeartGeometry();
  const light = useRef<THREE.PointLight>(null);
  const n = Math.max(1, Math.min(age, 30));
  const blown = out >= n;
  // willekeurige volgorde waarin kaarsjes uitgaan
  const order = useMemo(() => {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    const rank: number[] = [];
    a.forEach((c, r) => (rank[c] = r));
    return rank;
  }, [n]);
  const sprinkles = useMemo(
    () =>
      Array.from({ length: 70 }, (_, i) => {
        const r = Math.sqrt(Math.random()) * 0.6;
        const a = Math.random() * Math.PI * 2;
        return {
          pos: [Math.cos(a) * r, 1.86, Math.sin(a) * r] as [number, number, number],
          rot: [Math.PI / 2, 0, Math.random() * Math.PI] as [number, number, number],
          color: SPRINKLE[i % SPRINKLE.length],
        };
      }),
    []
  );
  useFrame((state) => {
    if (!light.current) return;
    const t = state.clock.elapsedTime;
    const target = (blown ? 0 : 6 * (1 - out / n)) * (1 - wind.current * 0.5) + (blown ? 0 : Math.sin(t * 17) * 0.8 + Math.sin(t * 31) * 0.5);
    light.current.intensity = THREE.MathUtils.lerp(light.current.intensity, target, 0.15);
  });

  return (
    <group>
      <pointLight ref={light} position={[0, 2.8, 0]} color="#ffb35c" distance={6} intensity={6} />
      {/* bord */}
      <mesh position={[0, 0, 0]}>
        <cylinderGeometry args={[2.3, 2.2, 0.08, 64]} />
        <meshPhysicalMaterial color="#ffffff" roughness={0.1} clearcoat={1} metalness={0.1} />
      </mesh>
      {/* onderste laag */}
      <mesh position={[0, 0.54, 0]}>
        <cylinderGeometry args={[1.7, 1.7, 1, 64]} />
        <meshPhysicalMaterial color="#ff4fa0" roughness={0.55} sheen={1} sheenColor="#ffd6ea" />
      </mesh>
      <Drips radius={1.7} y={1.04} color="#ffe3f1" count={26} seed={0.3} />
      {/* parels onderaan */}
      {Array.from({ length: 48 }, (_, i) => {
        const a = (i / 48) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 1.74, 0.12, Math.sin(a) * 1.74]}>
            <sphereGeometry args={[0.07, 12, 12]} />
            <meshPhysicalMaterial color="#ffffff" roughness={0.1} metalness={0.3} clearcoat={1} />
          </mesh>
        );
      })}
      {/* hartjes rondom op de onderste laag */}
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <mesh
            key={i}
            geometry={heart}
            position={[Math.cos(a) * 1.45, 1.17, Math.sin(a) * 1.45]}
            rotation={[0, -a + Math.PI / 2, 0]}
            scale={0.12}
          >
            <meshPhysicalMaterial color="#ff2e93" roughness={0.15} clearcoat={1} />
          </mesh>
        );
      })}
      {/* bovenste laag */}
      <mesh position={[0, 1.44, 0]}>
        <cylinderGeometry args={[1.12, 1.12, 0.8, 64]} />
        <meshPhysicalMaterial color="#ffe3f1" roughness={0.5} sheen={1} sheenColor="#ffffff" />
      </mesh>
      <Drips radius={1.12} y={1.84} color="#ff2e93" count={18} seed={1.7} />
      {sprinkles.map((s, i) => (
        <mesh key={i} position={s.pos} rotation={s.rot}>
          <capsuleGeometry args={[0.012, 0.05, 2, 6]} />
          <meshStandardMaterial color={s.color} />
        </mesh>
      ))}
      {Array.from({ length: n }, (_, i) => (
        <Candle
          key={i}
          i={i}
          angle={(i / n) * Math.PI * 2}
          radius={n > 12 ? 0.85 : 0.6}
          y={1.84}
          blown={order[i] < out}
          wind={wind}
          color={["#ff2e93", "#ffffff", "#b69cff", "#ffb3d9"][i % 4]}
        />
      ))}
    </group>
  );
}

export default function Cake3D({ age, out, wind, className = "" }: { age: number; out: number; wind: { current: number }; className?: string }) {
  const blown = out >= Math.max(1, Math.min(age, 30));
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  const [touch, setTouch] = useState(false);
  useEffect(() => setTouch(window.matchMedia("(pointer: coarse)").matches), []);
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
        camera={{ position: [0, 3.6, 7.2], fov: 38 }}
        gl={{ antialias: true, alpha: true, toneMapping: THREE.ACESFilmicToneMapping }}
        onCreated={({ camera }) => camera.lookAt(0, 0.9, 0)}
      >
        <ambientLight intensity={0.35} />
        <directionalLight position={[3, 5, 4]} intensity={1.2} color="#ffe3f1" />
        <pointLight position={[-4, 2, 2]} intensity={20} color="#b69cff" />
        <Environment resolution={128}>
          <Lightformer form="rect" intensity={2} position={[0, 5, -5]} scale={[10, 3, 1]} color="#ffffff" />
          <Lightformer form="rect" intensity={3} position={[-5, 1, 2]} rotation-y={Math.PI / 2} scale={[6, 2, 1]} color="#ff2e93" />
          <Lightformer form="rect" intensity={2} position={[5, 1, 2]} rotation-y={-Math.PI / 2} scale={[6, 2, 1]} color="#b69cff" />
        </Environment>
        <Cake age={age} out={out} wind={wind} />
        {blown && <Sparkles count={60} scale={[5, 4, 5]} position={[0, 2, 0]} size={4} speed={0.8} color="#ffd6ea" />}
        <OrbitControls
          target={[0, 0.9, 0]}
          enableZoom={false}
          enablePan={false}
          enableRotate={!touch}
          autoRotate
          autoRotateSpeed={blown ? 3 : 1}
          minPolarAngle={Math.PI / 4}
          maxPolarAngle={Math.PI / 2.2}
        />
      </Canvas>
    </div>
  );
}
