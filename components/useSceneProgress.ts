"use client";

import { useEffect, useEffectEvent, type RefObject } from "react";

// The sticky stage travels exactly the height of its track minus its own height.
// Smooth the animation only. The browser owns the scroll position and momentum.
export default function useSceneProgress(
  track: RefObject<HTMLElement | null>,
  active: boolean,
  render: (progress: number, reducedMotion: boolean) => void,
) {
  const draw = useEffectEvent(render);

  useEffect(() => {
    const element = track.current;
    const stage = element?.firstElementChild;
    if (!element || !stage || !active) return;

    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    let previous = 0;
    let progress = 0;
    let target = 0;

    function tick(now: number) {
      const dt = previous ? now - previous : 16;
      progress += (target - progress) * (1 - Math.exp(-dt / 65));
      if (Math.abs(target - progress) < 0.001) progress = target;
      draw(progress, motion.matches);
      previous = now;
      frame = progress === target ? 0 : requestAnimationFrame(tick);
    }

    const measure = () => {
      const { top, height } = element.getBoundingClientRect();
      const travel = height - stage.clientHeight;
      return travel > 0 ? Math.min(1, Math.max(0, -top / travel)) : 1;
    };
    const sync = () => {
      target = progress = measure();
      draw(progress, motion.matches);
    };
    const scroll = () => {
      target = measure();
      if (frame || target === progress) return;
      previous = 0;
      frame = requestAnimationFrame(tick);
    };

    sync();
    const resize = new ResizeObserver(sync);
    resize.observe(element);
    resize.observe(stage);
    motion.addEventListener("change", sync);
    window.addEventListener("scroll", scroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      motion.removeEventListener("change", sync);
      window.removeEventListener("scroll", scroll);
    };
  }, [track, active]);
}
