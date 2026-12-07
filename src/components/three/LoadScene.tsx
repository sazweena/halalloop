import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, RoundedBox } from "@react-three/drei";
import { Label3D } from "./Label3D";
import { useRef } from "react";
import * as THREE from "three";

export interface LoadSlot { color: string; label?: string; mine?: boolean; sealed?: boolean }

const COLS = 2, ROWS = 7, CELL = 0.62;

function Pallet({ slot, x, z, delay, tag }: { slot: LoadSlot; x: number; z: number; delay: number; tag: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const born = useRef<number | null>(null);
  useFrame(({ clock }) => {
    if (!ref.current) return;
    if (born.current === null) born.current = clock.elapsedTime + delay;
    const k = Math.min(1, Math.max(0, (clock.elapsedTime - born.current) / 0.55));
    const ease = 1 - Math.pow(1 - k, 3);
    ref.current.position.y = 0.06 + (1 - ease) * 1.6;
    ref.current.visible = clock.elapsedTime >= born.current;
  });
  return (
    <group ref={ref} position={[x, 1.6, z]}>
      {/* wooden base */}
      <mesh position={[0, 0.03, 0]} castShadow receiveShadow>
        <boxGeometry args={[CELL * 0.9, 0.06, CELL * 0.9]} />
        <meshStandardMaterial color="#c49a6c" roughness={0.9} />
      </mesh>
      {/* goods, shrink-wrapped */}
      <RoundedBox args={[CELL * 0.84, 0.5, CELL * 0.84]} radius={0.03} smoothness={3} position={[0, 0.31, 0]} castShadow>
        <meshStandardMaterial color={slot.color} roughness={0.45} transparent opacity={0.94} />
      </RoundedBox>
      {/* numbered seal */}
      {slot.sealed !== false && (
        <mesh position={[0, 0.3, CELL * 0.425]}>
          <planeGeometry args={[0.16, 0.1]} />
          <meshBasicMaterial color="#ffffff" />
        </mesh>
      )}
      {tag && <Label3D text="Your pallets" position={[0, 0.95, 0]} tone="now" size={0.3} />}
    </group>
  );
}

function Lorry({ slots, spin }: { slots: LoadSlot[]; spin: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => { if (spin && g.current) g.current.rotation.y += dt * 0.25; });
  const W = COLS * CELL + 0.16, L = ROWS * CELL + 0.16;
  return (
    <group ref={g}>
      {/* chassis + deck */}
      <mesh position={[0, -0.05, 0]} receiveShadow castShadow>
        <boxGeometry args={[W, 0.1, L]} />
        <meshStandardMaterial color="#e9eaee" roughness={0.8} />
      </mesh>
      {/* walls: back & far side solid, near side glass so you can see inside */}
      <mesh position={[-W / 2, 0.5, 0]} castShadow>
        <boxGeometry args={[0.04, 1.1, L]} />
        <meshStandardMaterial color="#ffffff" roughness={0.6} />
      </mesh>
      <mesh position={[W / 2, 0.5, 0]}>
        <boxGeometry args={[0.03, 1.1, L]} />
        <meshPhysicalMaterial color="#dfe6ee" transparent opacity={0.16} roughness={0.1} />
      </mesh>
      <mesh position={[-W / 2 + 0.025, 0.72, 0]}>
        <boxGeometry args={[0.012, 0.16, L]} />
        <meshStandardMaterial color="#7a0e0e" />
      </mesh>
      <mesh position={[0, 0.5, -L / 2]} castShadow>
        <boxGeometry args={[W, 1.1, 0.04]} />
        <meshStandardMaterial color="#ffffff" roughness={0.6} />
      </mesh>
      {/* cab */}
      <group position={[0, 0, L / 2 + 0.55]}>
        <mesh position={[0, 0.42, 0]} castShadow>
          <boxGeometry args={[W, 0.85, 0.9]} />
          <meshStandardMaterial color="#f2541b" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0.6, 0.451]}>
          <boxGeometry args={[W * 0.86, 0.32, 0.01]} />
          <meshStandardMaterial color="#1b2333" metalness={0.4} roughness={0.15} />
        </mesh>
      </group>
      {/* wheels */}
      {[-L / 2 + 0.45, -L / 2 + 1.05, L / 2 + 0.55].flatMap((z) => [-W / 2, W / 2].map((x) => (
        <mesh key={`${x}${z}`} position={[x, -0.12, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <cylinderGeometry args={[0.22, 0.22, 0.16, 20]} />
          <meshStandardMaterial color="#1b1b1f" roughness={0.9} />
        </mesh>
      )))}
      {/* slots */}
      {Array.from({ length: COLS * ROWS }, (_, i) => {
        const c = i % COLS, r = Math.floor(i / COLS);
        const x = (c - (COLS - 1) / 2) * CELL, z = (r - (ROWS - 1) / 2) * CELL;
        const s = slots[i];
        return s ? (
          <Pallet key={`${i}-${s.color}-${s.mine ? 1 : 0}`} slot={s} x={x} z={z} delay={i * 0.06} tag={!!s.mine && slots.findIndex((q) => q.mine) === i} />
        ) : (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.005, z]}>
            <planeGeometry args={[CELL * 0.86, CELL * 0.86]} />
            <meshBasicMaterial color="#c3c7cf" transparent opacity={0.45} />
          </mesh>
        );
      })}
    </group>
  );
}

export default function LoadScene({ slots, spin = false }: { slots: LoadSlot[]; spin?: boolean }) {
  return (
    <Canvas shadows="percentage" dpr={[1, 2]} camera={{ position: typeof window !== "undefined" && window.innerWidth < 640 ? [8.6, 6, 3] : [6.4, 4.4, 2.2], fov: 34 }} gl={{ antialias: true }}>
      <color attach="background" args={["#f2f4f7"]} />
      <ambientLight intensity={0.8} />
      <directionalLight position={[5, 8, 4]} intensity={1.2} castShadow shadow-mapSize={[1024, 1024]} />
      <group position={[0, 0, -0.3]}>
        <Lorry slots={slots} spin={spin} />
      </group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.34, 0]} receiveShadow>
        <circleGeometry args={[6, 48]} />
        <meshStandardMaterial color="#e8ebf0" />
      </mesh>
      <OrbitControls enablePan={false} minDistance={4} maxDistance={10} minPolarAngle={0.3} maxPolarAngle={1.35} target={[0, 0.3, 0]} />
    </Canvas>
  );
}
