"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Sparkles } from "@react-three/drei";
import { useHeartGeometry } from "./Hearts3D";

const R = 2;
const GRONINGEN = { lat: 53.22, lon: 6.57 };
const KOS = { lat: 36.89, lon: 27.29 };

function toVec(lat: number, lon: number, r = R) {
  const phi = ((90 - lat) * Math.PI) / 180;
  const theta = ((lon + 180) * Math.PI) / 180;
  return new THREE.Vector3(-r * Math.sin(phi) * Math.cos(theta), r * Math.cos(phi), r * Math.sin(phi) * Math.sin(theta));
}

function makeLabel(text: string, active: boolean) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 128;
  const g = c.getContext("2d")!;
  g.font = "700 54px Unbounded, sans-serif";
  const w = Math.min(500, g.measureText(text.toUpperCase()).width + 70);
  g.fillStyle = active ? "#ff2e93" : "rgba(10,6,16,.8)";
  g.beginPath();
  g.roundRect((512 - w) / 2, 14, w, 100, 50);
  g.fill();
  g.fillStyle = active ? "#ffffff" : "#ffb3d9";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text.toUpperCase(), 256, 66);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function Label({ text, active }: { text: string; active: boolean }) {
  const tex = useMemo(() => makeLabel(text, active), [text, active]);
  return (
    <sprite position={[0, 0, 0.32]} scale={[0.9, 0.225, 1]} renderOrder={10}>
      <spriteMaterial map={tex} transparent depthTest={false} toneMapped={false} />
    </sprite>
  );
}

function Pin({ pos, label, active }: { pos: THREE.Vector3; label: string; active: boolean }) {
  const ring = useRef<THREE.Mesh>(null);
  const q = useMemo(() => new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), pos.clone().normalize()), [pos]);
  useFrame((s) => {
    if (!ring.current) return;
    const t = (s.clock.elapsedTime * 0.8) % 1;
    ring.current.scale.setScalar(1 + t * 3);
    (ring.current.material as THREE.MeshBasicMaterial).opacity = (1 - t) * (active ? 0.9 : 0.5);
  });
  return (
    <group position={pos} quaternion={q}>
      <mesh>
        <sphereGeometry args={[0.045, 16, 16]} />
        <meshBasicMaterial color="#ffffff" toneMapped={false} />
      </mesh>
      <mesh ref={ring}>
        <ringGeometry args={[0.06, 0.08, 32]} />
        <meshBasicMaterial color="#ff2e93" transparent side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <Label text={label} active={active} />
    </group>
  );
}

function Globe({ progress }: { progress: { current: number } }) {
  const group = useRef<THREE.Group>(null);
  const plane = useRef<THREE.Group>(null);
  const heart = useHeartGeometry();
  const vw = useThree((s) => s.viewport.width);
  const [arrived, setArrived] = useState(false);

  const { a, b, curve, tube, glowTube, points, baseQ } = useMemo(() => {
    const a = toVec(GRONINGEN.lat, GRONINGEN.lon, R + 0.01);
    const b = toVec(KOS.lat, KOS.lon, R + 0.01);
    const mid = a.clone().add(b).multiplyScalar(0.5).normalize().multiplyScalar(R + 1.0);
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const tube = new THREE.TubeGeometry(curve, 160, 0.016, 8, false);
    const glowTube = new THREE.TubeGeometry(curve, 160, 0.05, 8, false);
    // stippen op een fibonacci-bol
    const n = 2200;
    const pts = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const y = 1 - (i / (n - 1)) * 2;
      const r = Math.sqrt(1 - y * y);
      const th = i * Math.PI * (3 - Math.sqrt(5));
      pts.set([Math.cos(th) * r * R, y * R, Math.sin(th) * r * R], i * 3);
    }
    const points = new THREE.BufferGeometry();
    points.setAttribute("position", new THREE.BufferAttribute(pts, 3));
    const baseQ = new THREE.Quaternion().setFromUnitVectors(mid.clone().normalize(), new THREE.Vector3(0.15, 0.35, 1).normalize());
    return { a, b, curve, tube, glowTube, points, baseQ };
  }, []);

  useFrame((state) => {
    const p = Math.min(1, Math.max(0, progress.current));
    const total = tube.index!.count;
    const cnt = Math.floor((p * total) / 6) * 6;
    tube.setDrawRange(0, cnt);
    glowTube.setDrawRange(0, cnt);
    if (group.current) {
      const spin = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), (0.5 - p) * 0.9 + Math.sin(state.clock.elapsedTime * 0.2) * 0.05);
      group.current.quaternion.copy(spin.multiply(baseQ));
      const mobile = vw < 4.5;
      group.current.scale.setScalar(mobile ? Math.min(1.1, vw / 3.9) : 1.22);
      group.current.position.set(mobile ? 0.35 : 0, mobile ? 0.55 : 0, 0);
    }
    if (plane.current) {
      const t = Math.min(0.999, p);
      const pos = curve.getPoint(t);
      const tan = curve.getTangent(t);
      plane.current.position.copy(pos);
      plane.current.lookAt(pos.clone().add(tan));
      plane.current.visible = p > 0.01;
      const s = p >= 1 ? 1 + Math.sin(state.clock.elapsedTime * 6) * 0.15 : 1;
      plane.current.scale.setScalar(s);
    }
    if (p >= 1 !== arrived) setArrived(p >= 1);
  });

  return (
    <group ref={group}>
      <mesh>
        <sphereGeometry args={[R * 0.985, 64, 64]} />
        <meshStandardMaterial color="#1a0822" emissive="#2a0a2e" emissiveIntensity={0.6} roughness={0.8} />
      </mesh>
      <mesh>
        <sphereGeometry args={[R * 0.995, 36, 18]} />
        <meshBasicMaterial color="#ff2e93" wireframe transparent opacity={0.07} />
      </mesh>
      <points geometry={points}>
        <pointsMaterial size={0.022} color="#ffb3d9" transparent opacity={0.55} sizeAttenuation />
      </points>
      {/* atmosfeer */}
      <mesh scale={1.12}>
        <sphereGeometry args={[R, 48, 48]} />
        <meshBasicMaterial color="#ff2e93" transparent opacity={0.08} side={THREE.BackSide} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      <mesh geometry={glowTube}>
        <meshBasicMaterial color="#ff2e93" transparent opacity={0.25} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh geometry={tube}>
        <meshBasicMaterial color="#ffe3f1" toneMapped={false} />
      </mesh>
      <Pin pos={a} label="Groningen" active={!arrived} />
      <Pin pos={b} label="Kos" active={arrived} />
      <group ref={plane}>
        <mesh geometry={heart} scale={0.06} rotation={[0, Math.PI, 0]}>
          <meshStandardMaterial color="#ff2e93" emissive="#ff2e93" emissiveIntensity={1.4} toneMapped={false} />
        </mesh>
        <pointLight color="#ff2e93" intensity={4} distance={1.5} />
      </group>
    </group>
  );
}

export default function Globe3D({ progress, className = "" }: { progress: { current: number }; className?: string }) {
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
      <Canvas frameloop={visible ? "always" : "never"} dpr={[1, 1.75]} camera={{ position: [0, 0, 6.4], fov: 42 }} gl={{ alpha: true, antialias: true }}>
        <ambientLight intensity={0.6} />
        <pointLight position={[5, 3, 5]} intensity={40} color="#ffd6ea" />
        <Globe progress={progress} />
        <Sparkles count={120} scale={[12, 8, 6]} size={2} speed={0.2} color="#ffffff" />
      </Canvas>
    </div>
  );
}
