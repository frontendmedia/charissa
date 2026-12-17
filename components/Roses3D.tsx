"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, Sparkles } from "@react-three/drei";

type Ref = { current: number };
const LAYERS = 6;
const PETAL_COLORS = ["#c40c5a", "#de1f70", "#f23d88", "#ff5f9e", "#ff86b8", "#ffaacd"];
const PER_LAYER = [3, 4, 5, 5, 6, 7];
const H = [0.34, 0.42, 0.5, 0.58, 0.66, 0.74];
const TC = [0.02, 0.05, 0.08, 0.12, 0.17, 0.24];
const TO = [0.08, 0.15, 0.25, 0.4, 0.58, 0.78];

/** Rozenblaadje: een vervormd vlak, met een kom en een omkrullende rand */
function petalGeometry(cup: number, curl: number) {
  const g = new THREE.PlaneGeometry(1, 1, 18, 18);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i); // -0.5 .. 0.5
    const v = p.getY(i) + 0.5; // 0 .. 1
    const w = 0.22 + 0.78 * Math.sin(Math.PI * Math.min(1, v * 0.78 + 0.04));
    const x = u * w * 1.55;
    const y = v * (1 - 0.22 * Math.pow(2 * u, 2) * Math.pow(v, 5));
    const z = cup * x * x * 2.2 - curl * Math.pow(v, 3) + 0.04 * Math.sin(u * 9 + v * 4) * v;
    p.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return g;
}

function useRoseGeometries() {
  return useMemo(
    () => Array.from({ length: LAYERS }, (_, k) => petalGeometry(1.1 - k * 0.14, k < 3 ? 0 : (k - 2) * 0.12)),
    []
  );
}

function Rose({ bloom, geos, delay, position, rotation, scale }: {
  bloom: Ref;
  geos: THREE.BufferGeometry[];
  delay: number;
  position: [number, number, number];
  rotation: [number, number, number];
  scale: number;
}) {
  const tilts = useRef<THREE.Group[]>([]);
  const petals = useMemo(() => {
    const out: { k: number; angle: number; h: number; r: number; tc: number; to: number }[] = [];
    for (let k = 0; k < LAYERS; k++) {
      const n = PER_LAYER[k];
      for (let i = 0; i < n; i++) {
        out.push({
          k,
          angle: (i / n) * Math.PI * 2 + k * 0.9,
          h: H[k],
          r: 0.01 + k * 0.022,
          tc: TC[k],
          to: TO[k],
        });
      }
    }
    return out;
  }, []);
  const stem = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0.05, -0.8, 0.02),
      new THREE.Vector3(-0.04, -1.8, -0.02),
      new THREE.Vector3(0, -2.8, 0),
    ]);
    return new THREE.TubeGeometry(curve, 30, 0.035, 8, false);
  }, []);
  const leaf = useMemo(() => petalGeometry(0.5, 0.05), []);

  useFrame((state) => {
    const b = Math.min(1, Math.max(0, bloom.current * 1.25 - delay));
    petals.forEach((p, i) => {
      const g = tilts.current[i];
      if (!g) return;
      const lb = Math.min(1, Math.max(0, b * 1.3 - p.k * 0.06));
      const e = 1 - Math.pow(1 - lb, 3);
      g.rotation.x = -(p.tc + (p.to - p.tc) * e) - Math.sin(state.clock.elapsedTime * 1.2 + i) * 0.015;
    });
  });

  return (
    <group position={position} rotation={rotation} scale={scale}>
      {petals.map((p, i) => (
        <group key={i} rotation-y={p.angle}>
          <group
            position-z={-p.r}
            ref={(el) => {
              if (el) tilts.current[i] = el;
            }}
          >
            <mesh geometry={geos[p.k]} scale={[p.h * 0.95, p.h, p.h]}>
              <meshPhysicalMaterial
                color={PETAL_COLORS[p.k]}
                roughness={0.55}
                sheen={1}
                sheenColor="#ffe3f1"
                sheenRoughness={0.4}
                side={THREE.DoubleSide}
                clearcoat={0.15}
              />
            </mesh>
          </group>
        </group>
      ))}
      <mesh position={[0, 0.12, 0]}>
        <sphereGeometry args={[0.07, 12, 12]} />
        <meshStandardMaterial color="#b0084f" />
      </mesh>
      {/* kelkblaadjes */}
      {Array.from({ length: 5 }, (_, i) => (
        <mesh key={i} rotation={[0, (i / 5) * Math.PI * 2, 0]} position={[0, -0.02, 0]}>
          <coneGeometry args={[0.05, 0.3, 4]} />
          <meshStandardMaterial color="#3d8a4a" />
        </mesh>
      ))}
      <mesh geometry={stem}>
        <meshStandardMaterial color="#3f8f4a" roughness={0.6} />
      </mesh>
      <mesh geometry={leaf} position={[0.03, -1.2, 0]} rotation={[0.3, 0.8, -1.0]} scale={[0.35, 0.5, 0.35]}>
        <meshStandardMaterial color="#4aa357" side={THREE.DoubleSide} roughness={0.5} />
      </mesh>
    </group>
  );
}

function Bouquet({ bloom, count }: { bloom: Ref; count: number }) {
  const geos = useRoseGeometries();
  const g = useRef<THREE.Group>(null);
  const vw = useThree((s) => s.viewport.width);
  const roses = useMemo(() => {
    const n = Math.max(1, count);
    return Array.from({ length: n }, (_, i) => {
      const t = n === 1 ? 0 : i / (n - 1) - 0.5; // -0.5..0.5
      const row = i % 2;
      return {
        position: [t * 1.7, 0.3 - Math.abs(t) * 0.55 + row * 0.22, row ? -0.25 : 0.15] as [number, number, number],
        rotation: [0.35 + row * 0.1, t * 0.6, -t * 0.65] as [number, number, number],
        scale: 0.78 + ((i * 37) % 10) / 60,
        delay: Math.abs(t) * 0.35 + row * 0.08,
      };
    });
  }, [count]);

  useFrame((state) => {
    if (!g.current) return;
    g.current.rotation.y = THREE.MathUtils.lerp(g.current.rotation.y, state.pointer.x * 0.35 + Math.sin(state.clock.elapsedTime * 0.3) * 0.1, 0.04);
    g.current.rotation.x = THREE.MathUtils.lerp(g.current.rotation.x, -state.pointer.y * 0.1 + 0.08, 0.04);
    g.current.scale.setScalar(Math.min(1, vw / 3.8));
  });

  return (
    <group ref={g} position={[0, -0.45, 0]}>
      {roses.map((r, i) => (
        <Rose key={i} bloom={bloom} geos={geos} {...r} />
      ))}
      {/* inpakpapier */}
      <mesh position={[0, -1.55, 0]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[0.95, 2.1, 32, 1, true]} />
        <meshPhysicalMaterial color="#ffe3f1" roughness={0.7} sheen={1} sheenColor="#ffffff" side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -1.95, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.3, 0.06, 12, 40]} />
        <meshPhysicalMaterial color="#ff2e93" roughness={0.3} clearcoat={1} />
      </mesh>
    </group>
  );
}

export default function Roses3D({ bloom, count, className = "" }: { bloom: Ref; count: number; className?: string }) {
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
      <Canvas frameloop={visible ? "always" : "never"} dpr={[1, 1.75]} camera={{ position: [0, 0.2, 5.6], fov: 40 }} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={0.5} />
        <directionalLight position={[2, 4, 4]} intensity={1.6} color="#fff0f6" />
        <pointLight position={[-3, 1, 2]} intensity={18} color="#ff2e93" />
        <pointLight position={[3, -1, 2]} intensity={14} color="#b69cff" />
        <Environment resolution={128}>
          <Lightformer form="rect" intensity={2} position={[0, 4, 3]} scale={[8, 2, 1]} color="#ffffff" />
          <Lightformer form="rect" intensity={2} position={[-4, 0, 2]} rotation-y={Math.PI / 2} scale={[5, 2, 1]} color="#ff7db4" />
        </Environment>
        <Bouquet bloom={bloom} count={count} />
        <Sparkles count={70} scale={[7, 6, 4]} size={3} speed={0.3} color="#ffd6ea" />
      </Canvas>
    </div>
  );
}
