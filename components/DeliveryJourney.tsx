"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import useSceneProgress from "./useSceneProgress";
import useSectionActive from "./useSectionActive";

const FPS = 24;

export default function DeliveryJourney() {
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const confirmation = useRef<HTMLDivElement>(null);
  const active = useSectionActive(stage);
  const flightProgress = useRef(0);
  const [videoFailed, setVideoFailed] = useState(false);

  // Let an in-flight seek finish, then go straight to the most recent frame.
  function seek() {
    const video = videoRef.current;
    if (!active || !video || video.seeking || !Number.isFinite(video.duration)) return;
    const lastFrame = Math.max(0, Math.round(video.duration * FPS) - 1);
    const sideView = Math.min(2 * FPS, lastFrame);
    const p = flightProgress.current;
    const frame = p < 0.3
      ? (p / 0.3) * sideView
      : sideView + Math.min(1, (p - 0.3) / 0.48) * (lastFrame - sideView);
    const time = Math.round(frame) / FPS;
    if (Math.abs(video.currentTime - time) >= 0.5 / FPS) video.currentTime = time;
  }

  useSceneProgress(track, active, (progress, reduced) => {
    const p = reduced ? 1 : progress;
    // The plane turns side-on at two seconds. Leave the last part for the receipt.
    flightProgress.current = p;
    seek();
    const card = confirmation.current;
    if (!card) return;
    const reveal = Math.min(1, Math.max(0, (p - 0.76) / 0.2));
    card.style.visibility = reveal ? "visible" : "hidden";
    card.style.opacity = String(reveal);
    card.style.transform = `translateY(${(1 - reveal) * 24}px)`;
  });

  return (
    <section ref={track} className="journey-track" aria-label="Your parcel's journey">
      <div ref={stage} className="delivery-journey">
        <video
          ref={videoRef}
          className="journey-video"
          src="/models/delivery-journey.mp4"
          poster="/models/delivery-journey-poster.jpg"
          preload="metadata"
          muted
          playsInline
          aria-hidden="true"
          onLoadedMetadata={seek}
          onSeeked={seek}
          onError={() => setVideoFailed(true)}
        />
        {videoFailed && <p className="journey-video-error" role="status">The journey animation could not be loaded.</p>}
        <div className="journey-confirmation-position">
          <div ref={confirmation} className="journey-confirmation">
            <div className="journey-confirmation-icon" aria-hidden="true">✈️</div>
            <h2>Delivery complete</h2>
            <Link href="/shipping">Deliver your parcel</Link>
          </div>
        </div>
      </div>
      <style jsx>{`
        .journey-track { height: 310svh; }
        @media (prefers-reduced-motion: reduce) {
          .journey-track { height: 100svh; }
        }
        .delivery-journey {
          position: sticky;
          top: 0;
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
