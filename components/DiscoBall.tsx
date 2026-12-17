"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, Sparkles } from "@react-three/drei";

type LevelRef = { current: number };

function Ball({ level }: { level: LevelRef }) {
  const g = useRef<THREE.Group>(null);
  const root = useRef<THREE.Group>(null);
  const vw = useThree((s) => s.viewport.width);
  const beamGeo = useMemo(() => new THREE.ConeGeometry(1.1, 14, 24, 1, true).translate(0, -7, 0), []);
  const beamDirs = useMemo(
    () => Array.from({ length: 12 }, (_, i) => ({ rx: Math.PI / 2 + (i % 3 - 1) * 0.35, ry: (i / 12) * Math.PI * 2, color: ["#ff2e93", "#b69cff", "#ffffff", "#ff7db4"][i % 4] })),
    []
  );
  const beams = useRef<THREE.Group>(null);
  const geo = useMemo(() => {
    const geom = new THREE.IcosahedronGeometry(1.35, 5).toNonIndexed();
    // elk spiegeltje een iets andere kleur/glans
    const colors: number[] = [];
    const c = new THREE.Color();
    for (let i = 0; i < geom.attributes.position.count; i += 3) {
      const v = 0.75 + Math.random() * 0.25;
      c.setRGB(v, v * (0.85 + Math.random() * 0.15), v);
      for (let k = 0; k < 3; k++) colors.push(c.r, c.g, c.b);
    }
    geom.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    return geom;
  }, []);

  useFrame((state, dt) => {
    const l = level.current;
    if (root.current) {
      const desk = vw > 7;
      root.current.position.x = desk ? -vw * 0.2 : 0;
      root.current.position.y = desk ? -0.2 : 0.9;
      root.current.scale.setScalar(desk ? 1 : Math.min(1, vw / 4.2));
    }
    if (g.current) {
      g.current.rotation.y += dt * (0.35 + l * 2.5);
      const s = 1 + l * 0.09;
      g.current.scale.setScalar(THREE.MathUtils.lerp(g.current.scale.x, s, 0.3));
    }
    if (beams.current) {
      beams.current.rotation.y -= dt * (0.2 + l * 1.5);
      beams.current.children.forEach((b, i) => {
        const m = ((b as THREE.Group).children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial;
        m.opacity = l * 0.22 * (0.6 + 0.4 * Math.sin(state.clock.elapsedTime * 3 + i));
      });
    }
  });

  return (
    <group ref={root}>
      {/* touwtje */}
      <mesh position={[0, 2.6, 0]}>
        <cylinderGeometry args={[0.015, 0.015, 2.4, 6]} />
        <meshStandardMaterial color="#888" metalness={1} roughness={0.3} />
      </mesh>
      <group ref={g}>
        <mesh geometry={geo}>
          <meshStandardMaterial vertexColors metalness={1} roughness={0.12} flatShading envMapIntensity={2.2} />
        </mesh>
      </group>
      <group ref={beams}>
        {beamDirs.map((d, i) => (
          <group key={i} rotation={[0, d.ry, 0]}>
            <mesh geometry={beamGeo} rotation={[d.rx, 0, 0]}>
              <meshBasicMaterial color={d.color} transparent opacity={0} blending={THREE.AdditiveBlending} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

export default function DiscoBall({ level, className = "" }: { level: LevelRef; className?: string }) {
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
      <Canvas frameloop={visible ? "always" : "never"} dpr={[1, 1.75]} camera={{ position: [0, 0.3, 7], fov: 48 }} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={0.2} />
        <pointLight position={[3, 2, 4]} intensity={30} color="#ff2e93" />
        <pointLight position={[-3, -1, 3]} intensity={25} color="#b69cff" />
        <Environment resolution={256}>
          <color attach="background" args={["#3b1745"]} />
          {Array.from({ length: 14 }, (_, i) => {
            const a = (i / 14) * Math.PI * 2;
            return (
              <Lightformer
                key={i}
                form="circle"
                intensity={6}
                position={[Math.cos(a) * 5, ((i % 4) - 1.5) * 2, Math.sin(a) * 5]}
                scale={0.9}
                color={["#ff2e93", "#ffffff", "#b69cff", "#ffb3d9"][i % 4]}
                target={[0, 0, 0]}
              />
            );
          })}
          <Lightformer form="rect" intensity={5} position={[0, 4, -4]} scale={[8, 1, 1]} color="#ffffff" />
          <Lightformer form="rect" intensity={8} position={[-4, 0, 2]} rotation-y={Math.PI / 2} scale={[5, 1, 1]} color="#ff2e93" />
          <Lightformer form="rect" intensity={6} position={[4, 0, 2]} rotation-y={-Math.PI / 2} scale={[5, 1, 1]} color="#b69cff" />
          <Lightformer form="circle" intensity={4} position={[0, -3, 3]} scale={2} color="#d9ff3d" />
          <Lightformer form="ring" intensity={3} position={[2, 2, 4]} scale={1.5} color="#ffffff" />
        </Environment>
        <Ball level={level} />
        <Sparkles count={90} scale={[9, 6, 5]} size={3} speed={0.6} color="#ffffff" />
      </Canvas>
    </div>
  );
}
