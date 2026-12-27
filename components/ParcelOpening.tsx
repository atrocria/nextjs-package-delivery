"use client";

import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { OrbitControls, useCursor, useGLTF } from "@react-three/drei";
import { Component, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimationMixer, BackSide, Box3, LoopOnce, MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera, Quaternion, Raycaster, Vector2, Vector3 } from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import useSectionActive from "./useSectionActive";

const FPS = 24;
const REST_TIME = 36 / FPS;
// The first tape deformation in the exported clip is at frame 44.
const TEASE_START_TIME = 43 / FPS;
const TEASE_END_TIME = 49 / FPS;
const OPEN_SCROLL_FRACTION = 0.30;
const END_TIME = 136 / FPS;
const HERO_SNAP_FRACTION = 0.10;
const RETURN_SNAP_FRACTION = 0.15;
type Phase = "waiting" | "dropping" | "resting" | "aligning" | "playing" | "finished";

class SceneErrorBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error) {
    console.error("Could not load the parcel animation:", error);
    this.props.onError();
  }

  render() {
    return this.state.failed
      ? <p className="opening-error" role="alert">The parcel animation could not be loaded. Scroll down to continue.</p>
      : this.props.children;
  }
}

function OpeningScene({
  active,
  reducedMotion,
  onPhaseChange,
  startRef,
  bubbleRef,
  teaseProgress,
  teaseCommitted,
}: {
  active: boolean;
  reducedMotion: React.RefObject<boolean>;
  onPhaseChange: (phase: Phase) => void;
  startRef: React.RefObject<(() => void) | null>;
  bubbleRef: React.RefObject<HTMLButtonElement | null>;
  teaseProgress: React.RefObject<number>;
  teaseCommitted: React.RefObject<boolean>;
}) {
  const gltf = useGLTF("/models/Plop-Orange.glb");
  const get = useThree((state) => state.get);
  const canvas = useThree((state) => state.gl.domElement);
  const [hovered, setHovered] = useState(false);
  useCursor(hovered);
  const pointer = useRef<{ x: number; y: number } | null>(null);
  const hoverRef = useRef(false);
  const controls = useRef<OrbitControlsImpl>(null);
  const phase = useRef<Phase>("waiting");
  const elapsed = useRef(0);
  const alignment = useRef(0);
  const fromPosition = useRef(new Vector3());
  const fromQuaternion = useRef(new Quaternion());
  const fromFov = useRef(0);
  const { scene, animatedCamera, mixer, target, parcel, parcelBody, outlineMaterial, focalLengths } = useMemo(() => {
    const scene = gltf.scene.clone(true);
    const animatedCamera = scene.getObjectByName("Camera");
    const parcel = scene.getObjectByName("Parcel_|_impact");
    const parcelBody = parcel?.getObjectByName("outline");
    const target = scene.getObjectByName("OrbitTarget");
    if (!(animatedCamera instanceof PerspectiveCamera) || !parcel || !parcelBody || !target || !gltf.animations[0]) {
      throw new Error("The parcel scene is missing its camera, target, parcel, or animation.");
    }

    const outlineMaterial = new MeshBasicMaterial({
      color: "#22120b",
      side: BackSide,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
    });
    parcel.traverse((object) => {
      if (!(object instanceof Mesh) || !["outline", "Hinge 1", "Hinge -1"].includes(object.userData.name)) return;
      const hull = new Mesh(object.geometry, outlineMaterial);
      hull.name = "toon-outline";
      hull.scale.setScalar(1.025);
      hull.raycast = () => {};
      object.add(hull);
    });
    const mixer = new AnimationMixer(scene);
    const focalLengths = animatedCamera.userData.focalLengthMm as number[] | undefined;
    return { scene, animatedCamera, mixer, target, parcel, parcelBody, outlineMaterial, focalLengths };
  }, [gltf]);
  const targetPosition = useMemo(() => new Vector3(), []);
  const focus = useMemo(() => new Vector3(), []);
  const targetQuaternion = useMemo(() => new Quaternion(), []);
  const raycaster = useMemo(() => new Raycaster(), []);
  const pointerPosition = useMemo(() => new Vector2(), []);
  const parcelBounds = useMemo(() => new Box3(), []);
  const projectedCorner = useMemo(() => new Vector3(), []);

  const setPhase = (next: Phase) => {
    phase.current = next;
    onPhaseChange(next);
  };

  const highlight = (next: boolean) => {
    if (hoverRef.current === next) return;
    hoverRef.current = next;
    outlineMaterial.color.set(next ? "#ff924d" : "#22120b");
    setHovered(next);
  };

  useEffect(() => {
    const move = (event: PointerEvent) => { pointer.current = { x: event.clientX, y: event.clientY }; };
    const leave = () => { pointer.current = null; };
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerleave", leave);
    return () => {
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
    };
  }, [canvas]);

  useEffect(() => {
    const action = mixer.clipAction(gltf.animations[0]);
    action.setLoop(LoopOnce, 1);
    action.clampWhenFinished = true;
    action.play();
    return () => {
      outlineMaterial.dispose();
      mixer.stopAllAction();
      mixer.uncacheRoot(scene);
    };
  }, [gltf.animations, mixer, outlineMaterial, scene]);

  useEffect(() => {
    startRef.current = () => {
      if (phase.current !== "resting") return;
      const renderCamera = get().camera as PerspectiveCamera;
      highlight(false);
      fromPosition.current.copy(renderCamera.position);
      fromQuaternion.current.copy(renderCamera.quaternion);
      fromFov.current = renderCamera.fov;
      alignment.current = 0;
      setPhase("aligning");
    };
    return () => { startRef.current = null; };
  });

  useFrame(({ camera, size }, frameDelta) => {
    // Don't skip the drop on a resumed tab, or the camera dive on a slow frame.
    const delta = Math.min(frameDelta, 0.05);
    const renderCamera = camera as PerspectiveCamera;
    if (active && phase.current === "waiting") {
      elapsed.current = reducedMotion.current ? REST_TIME : 1 / FPS;
      setPhase(reducedMotion.current ? "resting" : "dropping");
    }
    if (active && (phase.current === "dropping" || phase.current === "playing")) {
      elapsed.current = Math.min(elapsed.current + delta, phase.current === "dropping" ? REST_TIME : END_TIME);
      if (phase.current === "dropping" && elapsed.current >= REST_TIME) setPhase("resting");
    }
    if (active && phase.current === "resting") {
      const teaseTime = teaseProgress.current === 0
        ? REST_TIME
        : MathUtils.lerp(TEASE_START_TIME, TEASE_END_TIME, Math.sqrt(teaseProgress.current));
      elapsed.current = reducedMotion.current ? teaseTime : MathUtils.damp(elapsed.current, teaseTime, 12, delta);
      if (teaseCommitted.current && Math.abs(elapsed.current - teaseTime) < 0.75 / FPS) {
        elapsed.current = teaseTime;
        startRef.current?.();
      }
    }

    mixer.setTime(elapsed.current);
    scene.updateMatrixWorld(true);
    animatedCamera.getWorldPosition(targetPosition);
    animatedCamera.getWorldQuaternion(targetQuaternion);
    const frame = Math.max(0, Math.min((focalLengths?.length ?? 1) - 1, elapsed.current * FPS - 1));
    const low = Math.floor(frame);
    const high = Math.ceil(frame);
    const focalLength = focalLengths
      ? MathUtils.lerp(focalLengths[low], focalLengths[high], frame - low)
      : 45;
    const aspect = size.width / size.height;
    const fov = MathUtils.radToDeg(
      2 * Math.atan((20.25 / (2 * focalLength)) * Math.max(1, (16 / 9) / aspect)),
    );

    if (phase.current === "aligning") {
      if (active) alignment.current = reducedMotion.current ? 1 : Math.min(1, alignment.current + delta / 0.65);
      const progress = MathUtils.smoothstep(alignment.current, 0, 1);
      renderCamera.quaternion.slerpQuaternions(fromQuaternion.current, targetQuaternion, progress);
      // Follow an arc around the parcel, even when the user orbited to the back.
      const endRadius = targetPosition.distanceTo(target.position);
      const radius = MathUtils.lerp(fromPosition.current.distanceTo(target.position), endRadius, progress);
      focus.set(0, 0, -endRadius).applyQuaternion(targetQuaternion).add(targetPosition);
      focus.lerpVectors(target.position, focus, progress);
      renderCamera.position.set(0, 0, radius).applyQuaternion(renderCamera.quaternion).add(focus);

      renderCamera.fov = MathUtils.lerp(fromFov.current, fov, progress);
      if (alignment.current === 1) {
        if (reducedMotion.current) elapsed.current = END_TIME;
        setPhase("playing");
      }
    } else if (phase.current !== "resting") {
      renderCamera.position.copy(targetPosition);
      renderCamera.quaternion.copy(targetQuaternion);
      renderCamera.fov = fov;
    }
    renderCamera.aspect = aspect;
    renderCamera.updateProjectionMatrix();

    if (phase.current === "resting" && controls.current && !controls.current.enabled) {
      renderCamera.position.copy(targetPosition);
      renderCamera.quaternion.copy(targetQuaternion);
      renderCamera.fov = fov;
      renderCamera.updateProjectionMatrix();
      target.getWorldPosition(controls.current.target);
      controls.current.enabled = true;
      controls.current.update();
    } else if (phase.current !== "resting" && controls.current) {
      controls.current.enabled = false;
    }
    if (phase.current === "resting" && controls.current?.enabled) {
      renderCamera.updateMatrixWorld();
      const currentPointer = pointer.current;
      if (active && currentPointer) {
        const bounds = canvas.getBoundingClientRect();
        pointerPosition.set(
          ((currentPointer.x - bounds.left) / bounds.width) * 2 - 1,
          -((currentPointer.y - bounds.top) / bounds.height) * 2 + 1,
        );
        raycaster.setFromCamera(pointerPosition, renderCamera);
        const hit = raycaster.intersectObject(scene, true)[0]?.object;
        highlight(!!hit && (hit === parcel || !!parcel.getObjectById(hit.id)));
      } else {
        highlight(false);
      }

      const bubble = bubbleRef.current;
      if (bubble) {
        parcelBounds.setFromObject(parcelBody);
        let right = -Infinity;
        let top = -Infinity;
        for (const x of [parcelBounds.min.x, parcelBounds.max.x]) {
          for (const y of [parcelBounds.min.y, parcelBounds.max.y]) {
            for (const z of [parcelBounds.min.z, parcelBounds.max.z]) {
              projectedCorner.set(x, y, z).project(renderCamera);
              right = Math.max(right, projectedCorner.x);
              top = Math.max(top, projectedCorner.y);
            }
          }
        }
        bubble.style.visibility = "visible";
        bubble.style.left = `${MathUtils.clamp((right + 1) * size.width / 2 + 10, 8, Math.max(8, size.width - bubble.offsetWidth - 8))}px`;
        bubble.style.top = `${MathUtils.clamp((1 - top) * size.height / 2 - bubble.offsetHeight * 0.6, 8, Math.max(8, size.height - bubble.offsetHeight - 8))}px`;
      }
    } else {
      highlight(false);
    }
    if (active && phase.current === "playing" && elapsed.current >= END_TIME) {
      setPhase("finished");
    }
  });

  const handleClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation();
    if (event.delta <= 5) startRef.current?.();
  };

  return (
    <>
      <ambientLight intensity={1.5} />
      <directionalLight position={[4, 5, 2]} intensity={3} />
      <primitive
        object={scene}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          if (phase.current === "resting" && (event.object === parcel || parcel.getObjectById(event.object.id))) handleClick(event);
        }}
      />
      <OrbitControls ref={controls} enabled={false} enableDamping dampingFactor={0.08} enablePan={false} enableRotate enableZoom={false} maxPolarAngle={Math.PI / 2 - 0.02} />
    </>
  );
}

export default function ParcelOpening() {
  const section = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const startRef = useRef<(() => void) | null>(null);
  const bubbleRef = useRef<HTMLButtonElement>(null);
  const teaseProgress = useRef(0);
  const teaseCommitted = useRef(false);
  const reducedMotion = useRef(false);
  const phaseRef = useRef<Phase>("waiting");
  const [phase, setPhase] = useState<Phase>("waiting");
  const [landed, setLanded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [needsControls, setNeedsControls] = useState(false);
  const active = useSectionActive(section);
  const finished = phase === "finished";

  function changePhase(next: Phase) {
    phaseRef.current = next;
    setPhase(next);
  }

  useEffect(() => {
    const box = section.current;
    const hero = box?.previousElementSibling;
    if (!box || !(hero instanceof HTMLElement) || failed) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateMotion = () => { reducedMotion.current = motion.matches; };
    updateMotion();
    const boxTop = () => box.getBoundingClientRect().top + window.scrollY;
    const heroTop = () => hero.getBoundingClientRect().top + window.scrollY;
    const distance = () => Math.min(window.innerHeight, box.offsetHeight);
    let atBox = Math.abs(window.scrollY - boxTop()) <= 2;
    let spring = 0;
    let lastInput = -Infinity;
    let settle: ReturnType<typeof setTimeout> | undefined;
    let touchX = 0;
    let touchY = 0;
    let axis: "x" | "y" | null = null;

    const arrive = (nextBox: boolean) => {
      atBox = nextBox;
      setLanded(nextBox);
      if (!nextBox) {
        teaseProgress.current = 0;
        teaseCommitted.current = false;
        changePhase("waiting");
      }
    };
    const cancel = () => {
      clearTimeout(settle);
      cancelAnimationFrame(spring);
      spring = 0;
    };
    const snap = (nextBox: boolean) => {
      cancel();
      const from = window.scrollY;
      const duration = nextBox === atBox ? 310 : 640;
      const start = performance.now();
      const step = (now: number) => {
        const t = reducedMotion.current ? 1 : Math.min(1, Math.max(0, (now - start) / duration));
        // Ease into the pull, then settle with a small overshoot.
        const eased = MathUtils.smootherstep(t / 0.88, 0, 1)
          + 0.012 * Math.sin(Math.PI * MathUtils.clamp((t - 0.68) / 0.32, 0, 1));
        const to = nextBox ? boxTop() : heroTop();
        window.scrollTo({ top: MathUtils.lerp(from, to, eased), behavior: "instant" });
        if (t < 1) spring = requestAnimationFrame(step);
        else {
          spring = 0;
          arrive(nextBox);
        }
      };
      spring = requestAnimationFrame(step);
    };

    // Native scroll also covers the scrollbar. Outside the hero/box boundary,
    // leave the van and the rest of the page alone.
    const onScroll = () => {
      if (spring) return;
      const gap = boxTop() - window.scrollY;
      clearTimeout(settle);
      // Focus changes and history restoration can move the viewport without a gesture.
      // Settle those on the current scene instead of starting a new one.
      if (performance.now() - lastInput > 400 && gap > 2 && gap < distance() - 2) {
        settle = setTimeout(() => snap(atBox), 100);
        return;
      }
      if (gap <= 2) {
        if (!atBox && gap >= -2) arrive(true);
        else if (!atBox && gap > -distance() * 0.5) snap(true);
        return;
      }
      if (window.scrollY <= heroTop() + 2) {
        if (atBox) arrive(false);
        return;
      }
      const span = distance();
      if (atBox && gap >= span * RETURN_SNAP_FRACTION) snap(false);
      else if (!atBox && gap <= span * (1 - HERO_SNAP_FRACTION)) snap(true);
      else if (gap < span - 2) settle = setTimeout(() => snap(atBox), 155);
    };

    const move = (delta: number) => {
      if (spring) return true;
      lastInput = performance.now();
      const gap = boxTop() - window.scrollY;
      const span = distance();
      if (!atBox && delta > 0 && gap > 0 && gap - delta <= span * (1 - HERO_SNAP_FRACTION)) {
        snap(true);
        return true;
      }
      if (!atBox || gap < -2) return false;
      const current = phaseRef.current;
      if (current === "aligning" || current === "playing") return true;
      if (delta < 0) {
        if (current === "resting" && teaseProgress.current > 0) {
          teaseProgress.current = Math.max(0, teaseProgress.current + delta / (span * OPEN_SCROLL_FRACTION));
          teaseCommitted.current = false;
          return true;
        }
        if (gap - delta >= span * RETURN_SNAP_FRACTION) {
          snap(false);
          return true;
        }
        return false;
      }
      if (gap > 2) {
        if (delta >= gap) { snap(true); return true; }
        return false;
      }
      if (current === "finished") return !!videoRef.current?.getAnimations().length;
      if (current === "resting" && delta > 0) {
        teaseProgress.current = Math.min(1, teaseProgress.current + delta / (span * OPEN_SCROLL_FRACTION));
        teaseCommitted.current = teaseProgress.current >= 1;
      }
      return true;
    };

    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || !event.cancelable || event.defaultPrevented) return;
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? window.innerHeight : 1;
      if (move(event.deltaY * unit)) event.preventDefault();
    };
    const keyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.target instanceof HTMLElement && event.target.closest("input, textarea, select, [contenteditable]")) return;
      if (event.key === " " && event.target instanceof HTMLButtonElement) return;
      if (["Home", "End", "Escape"].includes(event.key)) {
        lastInput = -Infinity;
        cancel();
        return;
      }
      const page = window.innerHeight;
      const steps: Record<string, number> = {
        ArrowUp: -40, ArrowDown: 40, PageDown: page, PageUp: -page, " ": event.shiftKey ? -page : page,
      };
      if (steps[event.key] && move(steps[event.key])) event.preventDefault();
    };
    const touchStart = (event: TouchEvent) => {
      touchX = event.touches[0].clientX;
      touchY = event.touches[0].clientY;
      axis = null;
    };
    const orbitGesture = (event: PointerEvent) => {
      if (event.buttons && event.target === document.documentElement) lastInput = performance.now();
      if (event.pointerType !== "touch" || !event.isPrimary || phaseRef.current !== "resting") return;
      if (!(event.target instanceof Node) || !box.contains(event.target)) return;
      // Reserve vertical swipes for the tape. Horizontal drags orbit the parcel.
      if (!axis) axis = Math.abs(event.clientX - touchX) > Math.abs(event.clientY - touchY) ? "x" : "y";
      if (axis === "y") event.stopPropagation();
    };
    const touchMove = (event: TouchEvent) => {
      if (event.touches.length !== 1 || !event.cancelable) return;
      const touch = event.touches[0];
      const dy = touchY - touch.clientY;
      if (!axis) axis = Math.abs(touchX - touch.clientX) > Math.abs(dy) ? "x" : "y";
      if (axis === "x") return;
      touchY = touch.clientY;
      if (move(dy)) event.preventDefault();
      else if (atBox && phaseRef.current !== "finished" && event.target instanceof Node && box.contains(event.target)) {
        // OrbitControls owns the canvas touch surface. Vertical swipes still pull the page.
        event.preventDefault();
        window.scrollBy({ top: dy, behavior: "instant" });
      }
    };

    const navigation = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("a")) {
        lastInput = -Infinity;
        cancel();
      }
    };
    const resize = () => {
      if (!spring && atBox && phaseRef.current !== "finished" && Math.abs(box.getBoundingClientRect().top) < distance() * 0.5) snap(true);
    };
    if (atBox) arrive(true);
    else if (boxTop() - window.scrollY > 2 && boxTop() - window.scrollY < distance() - 2) onScroll();
    motion.addEventListener("change", updateMotion);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("wheel", wheel, { passive: false });
    window.addEventListener("keydown", keyDown);
    window.addEventListener("touchstart", touchStart, { passive: true });
    window.addEventListener("pointermove", orbitGesture, true);
    window.addEventListener("touchmove", touchMove, { passive: false });
    window.addEventListener("click", navigation, true);
    window.addEventListener("resize", resize);
    return () => {
      cancel();
      motion.removeEventListener("change", updateMotion);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("wheel", wheel);
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("touchstart", touchStart);
      window.removeEventListener("pointermove", orbitGesture, true);
      window.removeEventListener("touchmove", touchMove);
      window.removeEventListener("click", navigation, true);
      window.removeEventListener("resize", resize);
    };
  }, [failed]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !active || !finished || reducedMotion.current) return;
    let cancelled = false;
    void video.play().catch(() => {
      if (!cancelled) setNeedsControls(true);
    });
    return () => {
      cancelled = true;
      video.pause();
    };
  }, [active, finished]);

  return (
    <section ref={section} className="parcel-opening" aria-label="Open your parcel">
      <SceneErrorBoundary onError={() => setFailed(true)}>
        <Canvas
          frameloop={active && !finished ? "always" : "never"}
          camera={{ position: [7, 3, -5], fov: 25 }}
          dpr={[1, 1.5]}
        >
          <Suspense fallback={null}>
            <OpeningScene
              key={landed ? "landed" : "waiting"}
              active={active && landed}
              reducedMotion={reducedMotion}
              onPhaseChange={changePhase}
              startRef={startRef}
              bubbleRef={bubbleRef}
              teaseProgress={teaseProgress}
              teaseCommitted={teaseCommitted}
            />
          </Suspense>
        </Canvas>
      </SceneErrorBoundary>
      {phase === "resting" && (
        <button ref={bubbleRef} className="opening-bubble" type="button" onClick={() => startRef.current?.()}>
          Open me!
        </button>
      )}
      <video
        ref={videoRef}
        className={finished ? "opening-video visible" : "opening-video"}
        src="/models/delivery-van.mp4"
        poster="/models/delivery-van-poster.jpg"
        preload="auto"
        muted
        loop
        playsInline
        controls={needsControls && finished}
        aria-hidden={!finished}
        aria-label="Delivery van on the way"
        onError={() => setNeedsControls(true)}
      />
      <style jsx>{`
        .parcel-opening {
          position: relative;
          height: 100svh;
          overflow: hidden;
          background: #edecea;
        }
        .opening-video {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          object-fit: cover;
          background: #c7e7b8;
          visibility: hidden;
          pointer-events: none;
          clip-path: ellipse(0% 0% at 50% 50%);
        }
        /* Start the iris only after the camera has reached the inside of the box. */
        .opening-video.visible {
          visibility: visible;
          pointer-events: auto;
          clip-path: ellipse(71% 71% at 50% 50%);
          transition: clip-path 850ms cubic-bezier(.4, 0, .18, 1);
        }
        @media (max-aspect-ratio: 3/2) {
          .opening-video { object-fit: contain; }
        }
        @media (prefers-reduced-motion: reduce) {
          .opening-video.visible { transition: none; }
        }
        .opening-bubble {
          position: absolute;
          visibility: hidden;
          z-index: 2;
          width: max-content;
          padding: 12px 20px;
          border: 2px solid #292923;
          border-radius: 22px;
          background: #fffaf2;
          color: #292923;
          font-size: clamp(17px, 1.3vw, 21px);
          font-weight: 700;
          cursor: pointer;
          box-shadow: 0 4px 12px #2929231a;
        }
        .opening-bubble::after { content: ""; position: absolute; left: 14px; bottom: -9px; width: 14px; height: 14px; transform: rotate(45deg); border-right: 2px solid #292923; border-bottom: 2px solid #292923; background: #fffaf2; }
        .opening-bubble:focus-visible { outline: 3px solid #ff924d; outline-offset: 4px; }
        :global(.opening-error) { padding: 24px; text-align: center; }
      `}</style>
    </section>
  );
}
