"use client";

import { Center, Environment, OrthographicCamera, Resize, useGLTF } from "@react-three/drei";
import { Canvas, useThree } from "@react-three/fiber";
import { Suspense, useMemo } from "react";
import {
  AlwaysStencilFunc,
  BackSide,
  DoubleSide,
  Mesh,
  MeshBasicMaterial,
  NotEqualStencilFunc,
  ReplaceStencilOp,
} from "three";

function PlaneModel() {
  const { scene } = useGLTF("/models/plane.glb");
  const model = useMemo(() => {
    const clonedScene = scene.clone(true);
    // Keep the hull from showing through the plane's transmissive body.
    const maskMaterial = new MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
      side: DoubleSide,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: AlwaysStencilFunc,
      stencilZPass: ReplaceStencilOp,
    });
    const hullMaterial = new MeshBasicMaterial({
      color: "#22120b",
      depthWrite: true,
      side: BackSide,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: NotEqualStencilFunc,
    });
    const bodyMeshes: Mesh[] = [];

    clonedScene.traverse((object) => {
      if (
        object instanceof Mesh &&
        !Array.isArray(object.material) &&
        object.material.name === "Material.002"
      ) {
        bodyMeshes.push(object);
      }
    });

    for (const body of bodyMeshes) {
      const mask = new Mesh(body.geometry, maskMaterial);
      mask.position.copy(body.position);
      mask.quaternion.copy(body.quaternion);
      mask.scale.copy(body.scale);
      mask.renderOrder = -2;
      body.parent?.add(mask);

      const hull = new Mesh(body.geometry, hullMaterial);
      hull.name = "toon-outline";
      hull.position.copy(body.position);
      hull.quaternion.copy(body.quaternion);
      hull.scale.copy(body.scale).multiplyScalar(1.025);
      hull.renderOrder = -1;
      body.parent?.add(hull);
    }

    return clonedScene;
  }, [scene]);

  return (
    <Resize scale={1.6}>
      <Center>
        <primitive object={model} rotation={[0, Math.PI, 0]} />
      </Center>
    </Resize>
  );
}

function PlaneCamera() {
  const { width, height } = useThree((state) => state.size);

  return (
    <OrthographicCamera
      makeDefault
      position={[2, 8, 12]}
      zoom={Math.min(width / 420, height / 330) * 195}
      onUpdate={(camera) => camera.lookAt(0, 0, 0)}
    />
  );
}

export default function StoryPlane() {
  return (
    <Canvas
      orthographic
      dpr={[1, 1.5]}
      frameloop="demand"
      gl={{ alpha: true, antialias: true, stencil: true }}
      style={{ background: "transparent", height: "100%", width: "100%" }}
    >
      <PlaneCamera />
      <ambientLight intensity={0.8} />
      <directionalLight position={[3, 5, 5]} intensity={1.4} />
      <Environment resolution={128}>
        <color attach="background" args={["#ffffff"]} />
      </Environment>
      <Suspense fallback={null}>
        <PlaneModel />
      </Suspense>
    </Canvas>
  );
}
