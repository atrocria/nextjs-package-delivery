"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Center, OrbitControls, useGLTF } from "@react-three/drei";
import { Suspense, useEffect, useMemo, useRef } from "react";
import { BackSide, Box3, Euler, Group, MathUtils, Mesh, MeshBasicMaterial, Vector3 } from "three";

type Rotation = [number, number, number];

const heroRotation: Rotation = [61, -79, 16];
const heroUp = new Vector3(0, 1, 0).applyEuler(
  new Euler(...(heroRotation.map(MathUtils.degToRad) as Rotation), "YXZ"),
);

function Parcel({ rotation, sway = false }: { rotation: Rotation; sway?: boolean }) {
  const { scene } = useGLTF("/models/plop-parcel.glb");
  const model = useMemo(() => {
    const clonedScene = scene.clone(true);
    clonedScene.rotation.set(0, 0, 0);
    const parcelBody = clonedScene.getObjectByName("outline");

    if (parcelBody instanceof Mesh && parcelBody.parent) {
      const toonHull = new Mesh(
        parcelBody.geometry,
        new MeshBasicMaterial({
          color: "#22120b",
          depthWrite: true,
          side: BackSide,
          toneMapped: false,
          polygonOffset: true,
          polygonOffsetFactor: 1,
          polygonOffsetUnits: 1,
        }),
      );

      toonHull.name = "toon-outline";
      toonHull.position.copy(parcelBody.position);
      toonHull.quaternion.copy(parcelBody.quaternion);
      toonHull.scale.copy(parcelBody.scale).multiplyScalar(1.025);
      toonHull.renderOrder = -1;
      parcelBody.parent.add(toonHull);
    }

    return clonedScene;
  }, [scene]);

  const pivot = useRef<Group>(null);
  const elapsed = useRef(0);
  const [x, y, z] = rotation.map(MathUtils.degToRad);
  useEffect(() => {
    const outline = model.getObjectByName("toon-outline");
    return () => {
      if (outline instanceof Mesh) outline.material.dispose();
    };
  }, [model]);

  useFrame((_, delta) => {
    if (!pivot.current || !sway) return;
    elapsed.current += Math.min(delta, 0.05);
    const t = elapsed.current;
    pivot.current.rotation.set(
      x - 0.04 + Math.sin(t * 0.35) * 0.025,
      y + Math.sin(t * 0.72) * (Math.PI / 2.65),
      z + Math.sin(t * 0.48) * 0.045,
      "YXZ",
    );
  });

  return (
    <group ref={pivot} rotation={[x, y, z, "YXZ"]}>
      <primitive object={model} />
    </group>
  );
}

function ParcelLights() {
  return (
    <>
      <ambientLight intensity={1.8} />
      <directionalLight color="#fff0dc" intensity={2.5} position={[3, 4, 5]} />
      <directionalLight color="#ffad7a" intensity={0.7} position={[-4, 1, 3]} />
    </>
  );
}

// Center coordinates are percentages of the hero. Sizes are in CSS pixels.
type Decoration = {
  desktop: [number, number, number];
  mobile: [number, number, number];
  rotation: Rotation;
  sway?: boolean;
};

const decorations: Decoration[] = [
  { desktop: [9, 10, 70], mobile: [12, 5, 33], rotation: [0, -90, 0], sway: true },
  { desktop: [49, 14, 82], mobile: [82, 6, 44], rotation: [-141, -53, -70] },
  { desktop: [7, 70, 51], mobile: [12, 75, 38], rotation: [-63, 35, -173] },
  { desktop: [61, 78, 48], mobile: [30, 85, 32], rotation: [26, -68, 4] },
  { desktop: [92, 17, 35], mobile: [0, 0, 0], rotation: [29, -180, -14] },
];

function DecorationParcel({ config }: { config: Decoration }) {
  const { width, height } = useThree((state) => state.size);
  const [x, y, pixels] = width <= 768 ? config.mobile : config.desktop;
  const root = useRef<Group>(null);
  const elapsed = useRef(0);

  useEffect(() => {
    if (!root.current) return;
    root.current.scale.setScalar(1);
    const size = new Box3().setFromObject(root.current).getSize(new Vector3());
    root.current.scale.setScalar(pixels / Math.max(size.x, size.y, 0.01));
  }, [pixels]);

  useFrame((_, delta) => {
    if (!root.current) return;
    elapsed.current += Math.min(delta, 0.05);
    root.current.position.set(
      (x / 100 - 0.5) * width,
      (0.5 - y / 100) * height + Math.sin(elapsed.current) * 3,
      0,
    );
  });

  return (
    <group ref={root} visible={pixels > 0}>
      <Center>
        <Parcel rotation={config.rotation} sway={config.sway} />
      </Center>
    </group>
  );
}

export function FloatingParcelField({ active }: { active: boolean }) {
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      orthographic
      camera={{ position: [0, 0, 1000], zoom: 1, far: 2000 }}
      dpr={[1, 1.5]}
      style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      aria-hidden="true"
    >
      <ParcelLights />
      <Suspense fallback={null}>
        {decorations.map((config, index) => <DecorationParcel key={index} config={config} />)}
      </Suspense>
    </Canvas>
  );
}

function BobbingParcel() {
  const root = useRef<Group>(null);
  const elapsed = useRef(0);
  useFrame(({ camera }, delta) => {
    if (!root.current) return;
    elapsed.current += Math.min(delta, 0.05);
    root.current.position.set(0, Math.sin(elapsed.current * 1.7) * 0.075, 0).applyQuaternion(camera.quaternion);
  });
  return (
    <group ref={root}>
      <Center>
        <Parcel rotation={heroRotation} />
      </Center>
    </group>
  );
}

export default function HeroParcel({ active }: { active: boolean }) {
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      camera={{ position: [3.8, 3, 5.4], fov: 34, up: heroUp }}
      dpr={[1, 1.5]}
    >
      <ParcelLights />
      <Suspense fallback={null}>
        <BobbingParcel />
      </Suspense>
      <OrbitControls enableZoom={false} enablePan={false} rotateSpeed={0.65} />
    </Canvas>
  );
}
