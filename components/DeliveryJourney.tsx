"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export default function DeliveryJourney() {
  const sectionRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoFailed, setVideoFailed] = useState(false);

  useEffect(() => {
    const section = sectionRef.current;
    const video = videoRef.current;
    if (!section || !video) return;

    let progress = 0;
    const seek = () => {
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;
      const lastFrame = Math.max(0, video.duration - 1 / 24);
      const planeSideView = Math.min(2, lastFrame);
      video.currentTime = progress < 0.25
        ? (progress / 0.25) * planeSideView
        : planeSideView + Math.min((progress - 0.25) / 0.53, 1) * (lastFrame - planeSideView);
    };
    video.addEventListener("loadedmetadata", seek);
    seek();

    const media = gsap.matchMedia();
    media.add("(prefers-reduced-motion: no-preference)", () => {
      const timeline = gsap.timeline({ paused: true });
      timeline.fromTo(
        ".journey-confirmation",
        { autoAlpha: 0, y: 30, scale: 0.95 },
        { autoAlpha: 1, y: 0, scale: 1, duration: 0.12 },
        0.78,
      );
      timeline.fromTo(
        ".journey-confirmation-plane",
        { x: -110, y: 90, rotation: -20 },
        { x: 0, y: 0, rotation: 0, duration: 0.14, ease: "power2.out" },
        0.86,
      );
      // Keep timeline progress aligned with the entire scroll distance.
      timeline.to({}, { duration: 0.001 }, 0.999);

      const trigger = ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "+=600%",
        pin: true,
        onUpdate: (self) => {
          progress = self.progress;
          seek();
          timeline.progress(progress);
        },
        onRefresh: (self) => {
          progress = self.progress;
          seek();
          timeline.progress(progress);
        },
      });

      return () => {
        trigger.kill();
        timeline.kill();
      };
    }, section);
    media.add("(prefers-reduced-motion: reduce)", () => {
      progress = 1;
      seek();
      gsap.set(".journey-confirmation", { autoAlpha: 1, y: 0, scale: 1 });
      gsap.set(".journey-confirmation-plane", { x: 0, y: 0, rotation: 0 });
    }, section);

    return () => {
      video.removeEventListener("loadedmetadata", seek);
      media.revert();
    };
  }, []);

  return (
    <section ref={sectionRef} className="delivery-journey" aria-label="Your parcel's journey">
      <video
        ref={videoRef}
        className="journey-video"
        src="/models/delivery-journey.mp4"
        poster="/models/delivery-journey-poster.jpg"
        preload="auto"
        muted
        playsInline
        aria-hidden="true"
        onError={() => setVideoFailed(true)}
      />
      {videoFailed && <p className="journey-video-error" role="status">The journey animation could not be loaded.</p>}
      <div className="journey-confirmation-position">
        <div className="journey-confirmation">
          <div className="journey-confirmation-icon" aria-hidden="true">
            <span className="journey-confirmation-plane">✈️</span>
          </div>
          <h2>Delivery complete</h2>
          <Link href="/shipping">Deliver your parcel</Link>
        </div>
      </div>
      <style jsx>{`
        .delivery-journey {
          position: relative;
          height: 100vh;
          height: 100svh;
          overflow: hidden;
          background: #d7cbce;
          isolation: isolate;
        }
        .journey-video {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .journey-video-error {
          position: absolute;
          top: 16px;
          left: 16px;
          padding: 8px 12px;
          border-radius: 8px;
          background: #fff;
          color: #292923;
          font-size: 13px;
        }
        .journey-confirmation-position {
          position: absolute;
          inset: 0;
          display: grid;
          place-items: center;
          pointer-events: none;
        }
        .journey-confirmation {
          visibility: hidden;
          width: min(360px, calc(100vw - 40px));
          padding: 30px 24px;
          border: 1px solid #e7dfd3;
          border-radius: 24px;
          background: #fff;
          box-shadow: 0 16px 48px #29292326;
          text-align: center;
          pointer-events: auto;
        }
        .journey-confirmation-icon {
          position: relative;
          display: grid;
          width: 112px;
          height: 112px;
          margin: 0 auto;
          overflow: hidden;
          place-items: center;
          border-radius: 50%;
          background: #1c1c19;
        }
        .journey-confirmation-plane {
          display: block;
          font-size: 58px;
          line-height: 1;
        }
        .journey-confirmation h2 {
          margin: 24px 0 20px;
          color: #292923;
          font-size: 25px;
          font-weight: 600;
          line-height: 1.2;
        }
        .journey-confirmation :global(a) {
          display: inline-block;
          padding: 12px 20px;
          border-radius: 12px;
          background: #292923;
          color: white;
          font-size: 14px;
          font-weight: 600;
        }
        .journey-confirmation :global(a:hover) {
          background: #45443c;
        }
      `}</style>
    </section>
  );
}
