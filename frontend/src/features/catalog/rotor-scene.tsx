import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useLayoutEffect, useRef } from "react";
import { Object3D, Path, Shape, type Group, type InstancedMesh } from "three";

function ring(outer: number, bore: number) {
  const shape = new Shape();
  shape.absarc(0, 0, outer, 0, Math.PI * 2, false);
  const opening = new Path();
  opening.absarc(0, 0, bore, 0, Math.PI * 2, true);
  shape.holes.push(opening);
  return shape;
}

const disc = ring(1.64, 0.79);
const hub = ring(0.79, 0.32);
const backing = ring(0.83, 0.52);

for (let index = 0; index < 5; index++) {
  const angle = (index / 5) * Math.PI * 2 + Math.PI / 2;
  const hole = new Path();
  hole.absarc(
    0.54 * Math.cos(angle),
    0.54 * Math.sin(angle),
    0.08,
    0,
    Math.PI * 2,
    true,
  );
  hub.holes.push(hole);
}

const plateOptions = {
  depth: 0.08,
  bevelEnabled: true,
  bevelThickness: 0.018,
  bevelSize: 0.017,
  bevelSegments: 2,
  curveSegments: 28,
  steps: 1,
};

const ventCount = 28;

function BrakeRotor() {
  const vents = useRef<InstancedMesh>(null);

  useLayoutEffect(() => {
    if (!vents.current) return;
    const vane = new Object3D();
    for (let index = 0; index < ventCount; index++) {
      const angle = (index / ventCount) * Math.PI * 2;
      vane.position.set(1.22 * Math.cos(angle), 1.22 * Math.sin(angle), 0);
      vane.rotation.z = angle + 0.14;
      vane.updateMatrix();
      vents.current.setMatrixAt(index, vane.matrix);
    }
    vents.current.instanceMatrix.needsUpdate = true;
  }, []);

  return (
    <>
      {[-0.21, 0.12].map((depth) => (
        <mesh key={depth} position-z={depth}>
          <extrudeGeometry args={[disc, plateOptions]} />
          <meshStandardMaterial
            color="#a2adb0"
            metalness={0.5}
            roughness={0.34}
          />
        </mesh>
      ))}
      <instancedMesh ref={vents} args={[undefined, undefined, ventCount]}>
        <boxGeometry args={[0.77, 0.075, 0.28]} />
        <meshStandardMaterial
          color="#53636d"
          metalness={0.52}
          roughness={0.46}
        />
      </instancedMesh>
      <mesh position-z={-0.17}>
        <extrudeGeometry args={[backing, { ...plateOptions, depth: 0.43 }]} />
        <meshStandardMaterial
          color="#53636d"
          metalness={0.5}
          roughness={0.45}
        />
      </mesh>
      <mesh position-z={0.22}>
        <extrudeGeometry args={[hub, { ...plateOptions, depth: 0.17 }]} />
        <meshStandardMaterial
          color="#899699"
          metalness={0.52}
          roughness={0.35}
        />
      </mesh>
      {[0.93, 1.03, 1.14, 1.26, 1.38, 1.48, 1.56].map((radius) => (
        <mesh key={radius} position-z={0.221}>
          <ringGeometry args={[radius, radius + 0.005, 96]} />
          <meshStandardMaterial
            color="#53636d"
            metalness={0.55}
            roughness={0.47}
          />
        </mesh>
      ))}
    </>
  );
}

type SceneCallbacks = {
  onReady: () => void;
  onUnavailable: () => void;
};

function ScrollRotor({ onReady, onUnavailable }: SceneCallbacks) {
  const rotor = useRef<Group>(null);
  const firstFrame = useRef(true);
  const { gl, invalidate } = useThree();
  const canvas = gl.domElement;

  useEffect(() => {
    let visible = false;
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) invalidate();
    });
    observer.observe(canvas);
    const scroll = () => {
      if (visible) invalidate();
    };
    const contextLost = (event: Event) => {
      event.preventDefault();
      onUnavailable();
    };
    window.addEventListener("scroll", scroll, { passive: true });
    canvas.addEventListener("webglcontextlost", contextLost);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", scroll);
      canvas.removeEventListener("webglcontextlost", contextLost);
    };
  }, [canvas, invalidate, onUnavailable]);

  useFrame(() => {
    if (!rotor.current) return;
    const { top, height } = canvas.getBoundingClientRect();
    const progress = Math.min(1, Math.max(0, -top / Math.max(1, height)));
    rotor.current.rotation.set(
      0.2 + 0.17 * progress,
      -0.48 + 1.42 * progress,
      -0.13 + 0.57 * progress,
    );
    if (firstFrame.current) {
      firstFrame.current = false;
      onReady();
    }
  });

  return (
    <group ref={rotor} position={[0.1, 0.13, 0]}>
      <BrakeRotor />
    </group>
  );
}

export default function RotorScene({ onReady, onUnavailable }: SceneCallbacks) {
  return (
    <Canvas
      orthographic
      camera={{ position: [0, 0, 6], zoom: 96 }}
      dpr={[1, 1.5]}
      frameloop="demand"
      resize={{ scroll: false }}
      events={() => ({ enabled: false, priority: 0 })}
      style={{ pointerEvents: "none" }}
      gl={{ alpha: false, antialias: true, powerPreference: "low-power" }}
    >
      <color attach="background" args={["#142028"]} />
      <hemisphereLight args={["#e8f1f1", "#53636d", 1.7]} />
      <directionalLight position={[2, 3, 4]} intensity={4} />
      <directionalLight position={[-4, 1, 1]} color="#9bdce0" intensity={2} />
      <directionalLight position={[1, -3, -2]} intensity={1.8} />
      <ScrollRotor onReady={onReady} onUnavailable={onUnavailable} />
    </Canvas>
  );
}
