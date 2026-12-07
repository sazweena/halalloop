import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { Label3D } from "./Label3D";
import { useMemo, useRef } from "react";
import * as THREE from "three";

export interface RouteStop { name: string; done: boolean }
export interface RouteProps {
  stops: RouteStop[];
  /** idle = lorry waiting at depot, loading = at pickups, transit = on the highway, arrived = at port */
  phase: "idle" | "loading" | "transit" | "arrived";
  stopIndex: number;
  alert?: boolean;
  locked?: boolean;
  compact?: boolean;
}

// Stylised map units: Kedah halal park (north-east) → Butterworth / Penang Port (south-west).
const FACTORY_SLOTS: [number, number][] = [[5.2, -4.4], [4.0, -3.3], [2.9, -4.3], [4.6, -5.4]];
const PORT: [number, number] = [-3.4, 1.6];

function buildCurve(n: number) {
  const pts = FACTORY_SLOTS.slice(0, Math.max(1, n)).map(([x, z]) => new THREE.Vector3(x, 0.06, z));
  pts.push(new THREE.Vector3(1.6, 0.06, -2.2), new THREE.Vector3(0.2, 0.06, -0.6), new THREE.Vector3(-1.6, 0.06, 0.7), new THREE.Vector3(PORT[0] + 0.6, 0.06, PORT[1] - 0.2));
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal", 0.4);
  // parameter (0..1) of each pickup, found by nearest sample
  const samples = curve.getSpacedPoints(400);
  const stopT = pts.slice(0, Math.max(1, n)).map((p) => {
    let best = 0, bd = Infinity;
    samples.forEach((q, i) => { const d = q.distanceTo(p); if (d < bd) { bd = d; best = i; } });
    return best / 400;
  });
  return { curve, stopT };
}

function Land() {
  // Mainland: everything east of a wobbly coastline. Penang island off the west coast.
  const main = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-2.4, -9);
    [[-2.1, -6], [-2.7, -3], [-2.2, -1], [-2.9, 0.8], [-2.5, 3], [-2.8, 6], [-2.4, 9], [12, 9], [12, -9]].forEach(([x, y]) => s.lineTo(x, y));
    return new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false });
  }, []);
  const island = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-6.4, -0.4);
    [[-5.4, -1.4], [-4.4, -0.6], [-4.3, 1.0], [-5.0, 2.2], [-6.2, 1.8], [-6.8, 0.6]].forEach(([x, y]) => s.lineTo(x, y));
    return new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: false });
  }, []);
  const hills = useMemo(() => Array.from({ length: 16 }, (_, i) => {
    const r = Math.sin(i * 12.9898) * 43758.5453;
    const f = r - Math.floor(r);
    return { x: 6.5 + f * 4.5 - (i % 3), z: -7 + i * 0.95, s: 0.5 + f * 0.9 };
  }), []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.05, 0]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <meshStandardMaterial color="#cfe3ef" roughness={1} />
      </mesh>
      <mesh geometry={main} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.0, 0]} scale={[1, -1, 1]} receiveShadow>
        <meshStandardMaterial color="#eef1e6" roughness={1} />
      </mesh>
      <mesh geometry={island} rotation={[Math.PI / 2, 0, 0]} position={[0, 0.0, 0]} scale={[1, -1, 1]} receiveShadow>
        <meshStandardMaterial color="#e6ecdc" roughness={1} />
      </mesh>
      <Label3D text="Penang Island" position={[-5.5, 0.4, 0.4]} opacity={0.85} size={0.5} />
      {hills.map((h, i) => (
        <mesh key={i} position={[h.x, 0.18 + h.s * 0.35, h.z]} castShadow>
          <coneGeometry args={[h.s * 0.9, h.s * 0.9, 6]} />
          <meshStandardMaterial color={i % 2 ? "#c9d8b6" : "#bccfa6"} flatShading roughness={1} />
        </mesh>
      ))}
      {/* halal park ground pad */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[4.1, 0.2, -4.4]} receiveShadow>
        <circleGeometry args={[2.1, 40]} />
        <meshStandardMaterial color="#f6efe2" roughness={1} />
      </mesh>
      <Label3D text="Kedah Halal Park" position={[4.1, 0.4, -6.7]} opacity={0.9} size={0.5} />
    </group>
  );
}

function Factory({ x, z, name, state, compact }: { x: number; z: number; name: string; state: "todo" | "now" | "done"; compact?: boolean }) {
  const ring = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    if (!ring.current) return;
    const k = (clock.elapsedTime % 1.6) / 1.6;
    ring.current.scale.setScalar(0.6 + k * 1.6);
    (ring.current.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k);
  });
  const roof = state === "done" ? "#12805c" : state === "now" ? "#f2541b" : "#7a0e0e";
  return (
    <group position={[x, 0.2, z]}>
      <mesh position={[0, 0.22, 0]} castShadow receiveShadow>
        <boxGeometry args={[0.8, 0.44, 0.6]} />
        <meshStandardMaterial color="#ffffff" roughness={0.7} />
      </mesh>
      {[-0.27, 0, 0.27].map((dx) => (
        <mesh key={dx} position={[dx, 0.5, 0]} rotation={[0, 0, Math.PI / 4]} castShadow>
          <boxGeometry args={[0.19, 0.19, 0.62]} />
          <meshStandardMaterial color={roof} roughness={0.6} />
        </mesh>
      ))}
      {state === "now" && (
        <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.02, 0]}>
          <ringGeometry args={[0.5, 0.6, 48]} />
          <meshBasicMaterial color="#f2541b" transparent opacity={0.5} />
        </mesh>
      )}
      {!compact && (
        <Label3D text={`${state === "done" ? "✓ " : ""}${name}`} position={[0, 1.0, 0]} tone={state === "done" ? "ok" : state === "now" ? "now" : "plain"} size={state === "now" ? 0.55 : 0.45} />
      )}
    </group>
  );
}

function Port() {
  const boxes = useMemo(() => {
    const cols = ["#7a0e0e", "#f2541b", "#2e5aac", "#12805c", "#a85a00", "#5b6170"];
    const out: { p: [number, number, number]; c: string }[] = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 1 + ((i + j) % 2); k++)
      out.push({ p: [PORT[0] - 0.7 + i * 0.34, 0.33 + k * 0.22, PORT[1] + 0.3 + j * 0.24], c: cols[(i * 3 + j + k) % cols.length] });
    return out;
  }, []);
  return (
    <group>
      <mesh position={[PORT[0], 0.2, PORT[1] + 0.5]} receiveShadow>
        <boxGeometry args={[2.2, 0.06, 1.6]} />
        <meshStandardMaterial color="#d7dadf" />
      </mesh>
      {boxes.map((b, i) => (
        <mesh key={i} position={b.p} castShadow>
          <boxGeometry args={[0.32, 0.2, 0.22]} />
          <meshStandardMaterial color={b.c} roughness={0.6} />
        </mesh>
      ))}
      {[0, 0.8].map((dz) => (
        <group key={dz} position={[PORT[0] - 1.05, 0.2, PORT[1] + dz]}>
          <mesh position={[0, 0.6, 0]} castShadow><boxGeometry args={[0.08, 1.2, 0.08]} /><meshStandardMaterial color="#f2b84b" /></mesh>
          <mesh position={[-0.35, 1.2, 0]} castShadow><boxGeometry args={[1.0, 0.07, 0.08]} /><meshStandardMaterial color="#f2b84b" /></mesh>
        </group>
      ))}
      <Label3D text="Penang Port" position={[PORT[0], 1.3, PORT[1] + 0.5]} tone="port" size={0.6} />
    </group>
  );
}

function Lorry({ curve, target, phase, locked, alert }: { curve: THREE.CatmullRomCurve3; target: number; phase: RouteProps["phase"]; locked?: boolean; alert?: boolean }) {
  const ref = useRef<THREE.Group>(null);
  const t = useRef(target);
  const loop = useRef(0);
  useFrame((_, dt) => {
    if (!ref.current) return;
    let goal = target;
    if (phase === "transit") {
      // drive steadily down the highway and hold just before the port
      loop.current = Math.min(1, loop.current + dt * 0.05);
      goal = target + (0.94 - target) * loop.current;
    } else loop.current = 0;
    t.current += (goal - t.current) * Math.min(1, dt * 2.2);
    const u = Math.min(0.999, Math.max(0, t.current));
    const p = curve.getPointAt(u);
    const tan = curve.getTangentAt(u);
    ref.current.position.set(p.x, 0.2, p.z);
    ref.current.rotation.y = Math.atan2(tan.x, tan.z);
  });
  return (
    <group ref={ref}>
      <group scale={1.7}>
        <mesh position={[0, 0.27, -0.12]} castShadow>
          <boxGeometry args={[0.36, 0.36, 0.62]} />
          <meshStandardMaterial color="#ffffff" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.27, -0.12]}>
          <boxGeometry args={[0.365, 0.07, 0.625]} />
          <meshStandardMaterial color="#7a0e0e" />
        </mesh>
        <mesh position={[0, 0.22, 0.31]} castShadow>
          <boxGeometry args={[0.34, 0.28, 0.22]} />
          <meshStandardMaterial color="#f2541b" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.28, 0.42]}>
          <boxGeometry args={[0.28, 0.1, 0.01]} />
          <meshStandardMaterial color="#1b2333" metalness={0.3} roughness={0.2} />
        </mesh>
        {[[-0.17, -0.3], [0.17, -0.3], [-0.17, 0.0], [0.17, 0.0], [-0.17, 0.3], [0.17, 0.3]].map(([x, z], i) => (
          <mesh key={i} position={[x, 0.07, z]} rotation={[0, 0, Math.PI / 2]} castShadow>
            <cylinderGeometry args={[0.065, 0.065, 0.06, 14]} />
            <meshStandardMaterial color="#1b1b1f" />
          </mesh>
        ))}
      </group>
      {(locked || alert) && (
        <Label3D text={alert ? "Exception raised" : "Door locked · GPS on"} position={[0, 1.35, 0]} tone={alert ? "bad" : "ok"} size={0.48} />
      )}
    </group>
  );
}

function RouteLine({ curve, progress, alert }: { curve: THREE.CatmullRomCurve3; progress: number; alert?: boolean }) {
  const SEG = 240, RAD = 8;
  const base = useMemo(() => new THREE.TubeGeometry(curve, SEG, 0.05, RAD, false), [curve]);
  const done = useMemo(() => new THREE.TubeGeometry(curve, SEG, 0.065, RAD, false), [curve]);
  const fence = useMemo(() => new THREE.TubeGeometry(curve, SEG, 0.32, 10, false), [curve]);
  const shown = useRef(0);
  useFrame((_, dt) => {
    shown.current += (progress - shown.current) * Math.min(1, dt * 2.2);
    done.setDrawRange(0, Math.floor(Math.max(0, Math.min(1, shown.current)) * SEG) * RAD * 6);
  });
  return (
    <group position={[0, 0.17, 0]}>
      <mesh geometry={base}><meshStandardMaterial color="#9aa0ad" /></mesh>
      <mesh geometry={done}><meshStandardMaterial color="#f2541b" emissive="#f2541b" emissiveIntensity={0.25} /></mesh>
      <mesh geometry={fence}><meshBasicMaterial color={alert ? "#d92d20" : "#12805c"} transparent opacity={alert ? 0.18 : 0.07} depthWrite={false} /></mesh>
    </group>
  );
}

export default function RouteScene({ stops, phase, stopIndex, alert, locked, compact }: RouteProps) {
  const n = Math.min(4, Math.max(1, stops.length));
  const { curve, stopT } = useMemo(() => buildCurve(n), [n]);
  const target =
    phase === "idle" ? 0 :
    phase === "loading" ? stopT[Math.min(stopIndex, n - 1)] :
    phase === "transit" ? stopT[n - 1] : 1;
  const progress = phase === "transit" ? 0.94 : phase === "arrived" ? 1 : target;
  return (
    <Canvas shadows="percentage" dpr={[1, 2]} camera={{ position: typeof window !== "undefined" && window.innerWidth < 640 ? [0.6, 17, 12] : compact ? [1.2, 10, 8] : [1.8, 8.2, 7.6], fov: typeof window !== "undefined" && window.innerWidth < 640 ? 50 : 42 }} gl={{ antialias: true }}>
      <color attach="background" args={["#e9f1f7"]} />
      <fog attach="fog" args={["#e9f1f7", 18, 34]} />
      <ambientLight intensity={0.75} />
      <directionalLight position={[6, 10, 4]} intensity={1.25} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} />
      <group position={[-0.4, 0, 1.2]}>
        <Land />
        <RouteLine curve={curve} progress={progress} alert={alert} />
        {stops.slice(0, 4).map((s, i) => (
          <Factory key={s.name + i} x={FACTORY_SLOTS[i][0]} z={FACTORY_SLOTS[i][1]} name={s.name} compact={compact}
            state={s.done ? "done" : phase === "loading" && i === stopIndex ? "now" : "todo"} />
        ))}
        <Port />
        <Lorry curve={curve} target={target} phase={phase} locked={locked && phase === "transit"} alert={alert} />
      </group>
      <OrbitControls enablePan={false} minDistance={7} maxDistance={20} minPolarAngle={0.35} maxPolarAngle={1.2} target={[0.2, 0, -0.6]} />
    </Canvas>
  );
}
