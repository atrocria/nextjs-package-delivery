"use client";

import {
  ArrowRight,
  ArrowUpRight,
  Clock3,
  MapPin,
  Menu,
  Package,
  PackageCheck,
  Plane,
  ShieldCheck,
  Truck,
} from "lucide-react";
import HeroParcel, { FloatingParcelField } from "@/components/HeroParcel";
import AccountControls from "@/components/AccountControls";
import DeliveryJourney from "@/components/DeliveryJourney";
import ParcelOpening from "@/components/ParcelOpening";
import useSectionActive from "@/components/useSectionActive";
import Link from "next/link";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();
  const heroRef = useRef<HTMLDivElement>(null);
  const heroActive = useSectionActive(heroRef);
  const [tracking, setTracking] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  function handleTracking(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const trackingNumber = tracking.trim().toUpperCase();
    if (trackingNumber) {
      router.push(`/Tracking?tn=${encodeURIComponent(trackingNumber)}`);
    }
  }

  return (
    <div className="homepage">
      <div ref={heroRef} className="hero-viewport">
        {/* NAVIGATION */}
        <nav className="navbar [height:82px] [padding:0_7%] [display:flex] [align-items:center] [justify-content:space-between] [background:var(--cream)] [position:relative] [z-index:50]">
          <a
            href="#"
            className="logo [font-family:Fredoka,sans-serif] [font-size:37px] [font-weight:700] [letter-spacing:-2px]"
          >
            plop<span>.</span>
          </a>

          <div
            id="primary-navigation"
            className={`nav-links ${menuOpen ? "open" : ""}`}
          >
            <Link href="/shipping" onClick={() => setMenuOpen(false)}>
              Send a package
            </Link>
            <a href="#tracking" onClick={() => setMenuOpen(false)}>
              Track parcel
            </a>
            <a href="#about" onClick={() => setMenuOpen(false)}>
              About us
            </a>
          </div>

          <AccountControls variant="home" />

          <button
            className="mobile-menu [display:none]"
            onClick={() => setMenuOpen(!menuOpen)}
            aria-label="Toggle navigation"
            aria-expanded={menuOpen}
            aria-controls="primary-navigation"
          >
            <Menu />
          </button>
        </nav>

        {/* HERO */}
        <section
          className="hero-section [position:relative] [overflow:hidden] [background:var(--cream)] [isolation:isolate]"
        >
          <div
            className="journey-background [position:absolute] [inset:0] [z-index:-1]"
            style={{
              background:
                "radial-gradient(ellipse at 50% 45%, #fff 0%, transparent 65%), radial-gradient(ellipse at 85% 15%, #fce5cf 0%, transparent 35%)",
            }}
          />

          <div className="hero-copy [position:absolute] [left:10%] [top:50%] [transform:translateY(-50%)] [z-index:5] [width:42%]">
            <span className="eyebrow [display:inline-flex] [align-items:center] [gap:9px] [font-size:10px] [font-weight:800] [letter-spacing:2px] [color:#8c8679] [margin-bottom:23px]">
              <span className="live-dot [width:7px] [height:7px] [background:#77b77c] [border-radius:50%] [box-shadow:0_0_0_5px_#77b77c22]" />{" "}
              Plop your parcel, ANYWHERE!
            </span>

            <h1>
              Your parcels
              <br />
              have places <span>to be.</span>
            </h1>

            <p>
              Send it. Track it. Plop it.
              <br />
              Deliveries made a little more delightful.
            </p>

            <div className="hero-actions [display:flex] [gap:12px] [flex-wrap:wrap]">
              <Link
                href="/shipping"
                className="button-primary [background:var(--orange)] [color:white] [box-shadow:0_8px_22px_#ff914d33]"
              >
                Send a parcel <ArrowRight size={18} />
              </Link>
              <a
                href="#services"
                className="button-secondary [border:1px_solid_#e4dfd5] [background:#fffdf8]"
              >
                Explore services
              </a>
            </div>
          </div>

          <FloatingParcelField active={heroActive} />

          {/* MAIN PARCEL */}
          <div
            className="hero-box-container [position:absolute] [width:min(620px,_48vw,_82svh)] [height:min(620px,_58vw,_82svh)] [min-width:240px] [min-height:240px] [pointer-events:auto] [z-index:10] [user-select:none]"
          >
            <div
              className="hero-box-layout [width:100%] [height:100%] [display:flex] [flex-direction:column] [align-items:center] [justify-content:center]"
              style={{ transform: "scale(1.05)" }}
            >
              <div className="hero-box-canvas-wrapper [width:100%] [height:90%] [pointer-events:auto] [user-select:none] [cursor:grab]">
                <HeroParcel active={heroActive} />
              </div>
              <div className="hero-box-shadow [width:58%] [height:20px] [border-radius:50%] [background:radial-gradient(ellipse_at_center,_rgba(60,_25,_5,_0.28)_0%,_rgba(60,_25,_5,_0)_72%)] [margin-top:-12px] [opacity:0.35]" />
            </div>
          </div>

          <div className="scroll-indicator [position:absolute] [bottom:14px] [left:50%] [transform:translateX(-50%)] [z-index:20] [display:flex] [flex-direction:column] [align-items:center] [gap:3px] [font-size:11px] [letter-spacing:2px] [color:#71695e] [pointer-events:none]">
            <span>SCROLL TO FOLLOW THE JOURNEY</span>
            <span className="scroll-chevron" aria-hidden="true">
              ⮟
            </span>
          </div>
        </section>
      </div>

      <ParcelOpening />

      <DeliveryJourney />

      {/* SERVICES */}
      <section
        className="services section-pad [background:#fffdf8] [padding:120px_9%]"
        id="services"
      >
        <div className="section-heading [margin-bottom:55px]">
          <span className="eyebrow [display:inline-flex] [align-items:center] [gap:9px] [font-size:10px] [font-weight:800] [letter-spacing:2px] [color:#8c8679] [margin-bottom:23px]">
            A LITTLE SOMETHING FOR EVERYONE
          </span>
          <h2>
            Wherever it goes,
            <br />
            we&apos;ve got it.
          </h2>
          <p>From just-around-the-corner to across-the-world.</p>
        </div>

        <div className="service-grid [display:grid] [grid-template-columns:repeat(3,_1fr)] [gap:22px]">
          <article className="service-card orange-card [padding:32px] [min-height:330px] [border-radius:24px] [position:relative] [overflow:hidden] [display:flex] [flex-direction:column] [background:#ffeadb]">
            <div className="service-icon [width:55px] [height:55px] [display:grid] [place-items:center] [background:#ffffff9c] [border-radius:17px] [margin-bottom:24px]">
              <Truck size={33} />
            </div>
            <span className="service-tag [font-size:9px] [font-weight:800] [letter-spacing:1.5px] [color:#817b70]">
              QUICK & EASY
            </span>
            <h3>Local delivery</h3>
            <p>For parcels that don&apos;t have to travel too far.</p>
            <div className="card-decoration [position:absolute] [right:15px] [top:90px] [font-size:65px] [opacity:0.7] [transform:rotate(-15deg)]">
              📦
            </div>
            <a href="#tracking">
              Learn more <ArrowUpRight size={17} />
            </a>
          </article>

          <article className="service-card blue-card [padding:32px] [min-height:330px] [border-radius:24px] [position:relative] [overflow:hidden] [display:flex] [flex-direction:column] [background:#e0f1fa]">
            <div className="service-icon [width:55px] [height:55px] [display:grid] [place-items:center] [background:#ffffff9c] [border-radius:17px] [margin-bottom:24px]">
              <Package size={33} />
            </div>
            <span className="service-tag [font-size:9px] [font-weight:800] [letter-spacing:1.5px] [color:#817b70]">
              THE EVERYDAY HERO
            </span>
            <h3>Standard delivery</h3>
            <p>Reliable delivery for your everyday parcels.</p>
            <div className="card-decoration [position:absolute] [right:15px] [top:90px] [font-size:65px] [opacity:0.7] [transform:rotate(-15deg)]">
              🎁
            </div>
            <a href="#tracking">
              Learn more <ArrowUpRight size={17} />
            </a>
          </article>

          <article className="service-card green-card [padding:32px] [min-height:330px] [border-radius:24px] [position:relative] [overflow:hidden] [display:flex] [flex-direction:column] [background:#e8efd9]">
            <div className="service-icon [width:55px] [height:55px] [display:grid] [place-items:center] [background:#ffffff9c] [border-radius:17px] [margin-bottom:24px]">
              <Plane size={33} />
            </div>
            <span className="service-tag [font-size:9px] [font-weight:800] [letter-spacing:1.5px] [color:#817b70]">
              FAR & WIDE
            </span>
            <h3>International</h3>
            <p>Sending something a little further? No problem.</p>
            <div className="card-decoration [position:absolute] [right:15px] [top:90px] [font-size:65px] [opacity:0.7] [transform:rotate(-15deg)]">
              🌎
            </div>
            <a href="#tracking">
              Learn more <ArrowUpRight size={17} />
            </a>
          </article>
        </div>
      </section>

      {/* TRACKING */}
      <section
        className="tracking-section section-pad [background:#292923] [color:white] [position:relative] [overflow:hidden] [display:flex] [justify-content:center] [text-align:center] [padding:120px_9%]"
        id="tracking"
      >
        <div className="tracking-decoration [position:absolute] [font-size:190px] [opacity:0.08] [left:5%] [top:20%] [transform:rotate(-15deg)]">
          📦
        </div>
        <div className="tracking-content [width:100%] [max-width:700px] [position:relative] [z-index:2]">
          <span className="eyebrow [display:inline-flex] [align-items:center] [gap:9px] [font-size:10px] [font-weight:800] [letter-spacing:2px] [color:#8c8679] [margin-bottom:23px]">
            WHERE&apos;S MY PLOP?
          </span>
          <h2>
            Your parcel called.
            <br />
            It&apos;s on an adventure.
          </h2>
          <p>Pop in your tracking number and see where it&apos;s up to.</p>

          <form
            className="tracking-form [display:flex] [align-items:center] [background:white] [padding:8px_8px_8px_18px] [border-radius:50px] [margin-top:35px] [color:#77746c] [gap:12px]"
            onSubmit={handleTracking}
          >
            <MapPin size={20} />
            <input
              value={tracking}
              onChange={(e) => setTracking(e.target.value)}
              placeholder="Enter your tracking number"
              aria-label="Tracking number"
              required
            />
            <button type="submit">
              Track parcel <ArrowRight size={18} />
            </button>
          </form>

        </div>
      </section>

      {/* WHY PLOP */}
      <section
        className="why-section section-pad [background:var(--cream)] [padding:120px_9%]"
        id="about"
      >
        <div className="section-heading [margin-bottom:55px]">
          <span className="eyebrow [display:inline-flex] [align-items:center] [gap:9px] [font-size:10px] [font-weight:800] [letter-spacing:2px] [color:#8c8679] [margin-bottom:23px]">
            WHY THE PLOP?
          </span>
          <h2>
            Good things
            <br />
            shouldn&apos;t be complicated.
          </h2>
        </div>

        <div className="benefit-grid [display:grid] [grid-template-columns:repeat(3,_1fr)] [gap:40px]">
          <div className="benefit">
            <div className="benefit-icon [width:58px] [height:58px] [border-radius:18px] [background:#ffe5d2] [color:#dc8048] [display:grid] [place-items:center] [margin-bottom:20px]">
              <Clock3 />
            </div>
            <h3>Right on time</h3>
            <p>We believe your parcels deserve punctuality.</p>
          </div>
          <div className="benefit">
            <div className="benefit-icon [width:58px] [height:58px] [border-radius:18px] [background:#ffe5d2] [color:#dc8048] [display:grid] [place-items:center] [margin-bottom:20px]">
              <ShieldCheck />
            </div>
            <h3>Safe & sound</h3>
            <p>Every parcel deserves a little extra care.</p>
          </div>
          <div className="benefit">
            <div className="benefit-icon [width:58px] [height:58px] [border-radius:18px] [background:#ffe5d2] [color:#dc8048] [display:grid] [place-items:center] [margin-bottom:20px]">
              <PackageCheck />
            </div>
            <h3>Easy peasy</h3>
            <p>Simple sending and tracking, minus the fuss.</p>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="footer [background:#f0e9dd] [padding:65px_9%_25px]">
        <div className="footer-main [display:flex] [justify-content:space-between] [gap:50px] [padding-bottom:55px]">
          <div>
            <a
              href="#"
              className="logo footer-logo [font-family:Fredoka,sans-serif] [font-size:37px] [font-weight:700] [letter-spacing:-2px]"
            >
              plop<span>.</span>
            </a>
            <p>Little boxes. Big adventures.</p>
          </div>

          <div className="footer-links [display:flex] [gap:90px]">
            <div>
              <strong>Explore</strong>
              <a href="#services">Services</a>
              <a href="#tracking">Track parcel</a>
              <a href="#about">About us</a>
            </div>
            <div>
              <strong>Say hello</strong>
              <a href="mailto:hello@plop.example">Email us</a>
              <a href="#about">Contact</a>
            </div>
          </div>
        </div>
        <div className="footer-bottom [padding-top:22px] [border-top:1px_solid_#ded6c9] [display:flex] [justify-content:space-between] [font-size:11px] [color:#898477]">
          <span>© 2026 PLOP. Made for the journey.</span>
          <span>Handle with care ♡</span>
        </div>
      </footer>

      <style jsx global>{`
        /* Residual CSS: global rules, responsive overrides, pseudo-selectors and animation keyframes.
           Component layout/appearance declarations have been moved to Tailwind arbitrary utilities in JSX. */
        @import url("https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&family=Fredoka:wght@400;500;600;700&display=swap");
        :root {
          --cream: #fff9ef;
          --orange: #ff914d;
          --dark: #292923;
          --muted: #77746c;
          --blue: #b7e1f5;
          --green: #dce9ce;
        }
        * {
          box-sizing: border-box;
        }
        body {
          margin: 0;
          background: var(--cream);
          color: var(--dark);
          font-family: "DM Sans", sans-serif;
          overflow-x: clip;
        }
        .homepage {
          background: var(--dark);
        }
        a {
          text-decoration: none;
          color: inherit;
        }
        a.nav-dashboard,
        a.profile-settings-link {
          color: white;
        }
        button,
        input {
          font: inherit;
        }
        button {
          cursor: pointer;
        }
        .logo span {
          color: var(--orange);
        }
        .hero-viewport {
          height: 100vh;
          height: 100svh;
        }
        .hero-section {
          height: calc(100vh - 82px);
          height: calc(100svh - 82px);
        }
        .hero-box-canvas-wrapper > div,
        .hero-box-canvas-wrapper canvas {
          touch-action: pan-y pinch-zoom !important;
        }
        .hero-box-container {
          top: 8%;
          right: 5%;
        }
        .nav-links {
          display: flex;
          align-items: center;
          gap: 32px;
          color: var(--muted);
          font-size: 15px;
          font-weight: 600;
        }
        .nav-links a:hover {
          color: var(--orange);
        }
        @media (min-width: 1000px) {
          .nav-links {
            position: absolute;
            left: 50%;
            transform: translateX(-50%);
          }
        }
        .nav-actions {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .nav-cta {
          display: inline-flex;
          align-items: center;
          gap: 10px;
          padding: 13px 20px;
          border: 1.5px solid transparent;
          border-radius: 30px;
          font-size: 15px;
          font-weight: 700;
          white-space: nowrap;
          transition:
            background 0.2s,
            color 0.2s,
            border-color 0.2s;
        }
        .nav-sign-in {
          border-color: #e4dfd5;
        }
        .nav-get-started {
          background: var(--dark);
          color: white;
        }
        .nav-get-started:hover {
          background: #171717;
        }
        .hero-copy h1,
        .section-heading h2,
        .tracking-content h2 {
          font-family: "Fredoka", sans-serif;
          font-weight: 600;
          letter-spacing: -2px;
          line-height: 1.08;
          font-size: clamp(46px, 6vw, 82px);
          margin: 0 0 22px;
        }
        .hero-copy h1 span {
          color: var(--orange);
        }
        .hero-copy p {
          color: var(--muted);
          line-height: 1.8;
          font-size: 15px;
          margin-bottom: 30px;
        }
        .button-primary,
        .button-secondary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 12px;
          padding: 16px 23px;
          border-radius: 30px;
          font-size: 15px;
          font-weight: 700;
          transition: 0.2s;
        }
        .button-primary:hover {
          transform: translateY(-3px);
        }
        .hero-box-canvas-wrapper:active {
          cursor: grabbing;
        }
        .scroll-chevron {
          color: var(--orange);
          font-size: 24px;
          line-height: 1;
        }
        .section-heading h2 {
          font-size: clamp(42px, 5vw, 65px);
        }
        .section-heading p {
          color: var(--muted);
          font-size: 14px;
        }
        .service-card h3 {
          font-family: "Fredoka";
          font-size: 27px;
          margin: 12px 0 8px;
        }
        .service-card p {
          color: #77746c;
          font-size: 13px;
          line-height: 1.7;
          max-width: 220px;
        }
        .service-card a {
          display: flex;
          align-items: center;
          gap: 7px;
          font-size: 15px;
          font-weight: 800;
          margin-top: auto;
        }
        .tracking-content .eyebrow {
          color: #c9bfb1;
        }
        .tracking-content h2 {
          font-size: clamp(40px, 5vw, 65px);
        }
        .tracking-content p {
          color: #c6c2b9;
          font-size: 14px;
        }
        .tracking-form input {
          flex: 1;
          min-width: 0;
          border: none;
          outline: none;
          color: var(--dark);
          font-size: 15px;
          background: transparent;
        }
        .tracking-form button {
          border: none;
          border-radius: 40px;
          background: var(--orange);
          color: white;
          padding: 15px 21px;
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 15px;
          font-weight: 700;
          white-space: nowrap;
        }
        .benefit h3 {
          font-family: "Fredoka";
          font-size: 23px;
          margin: 0 0 10px;
        }
        .benefit p {
          color: var(--muted);
          font-size: 13px;
          line-height: 1.8;
          max-width: 250px;
        }
        .footer-main p {
          color: var(--muted);
          font-size: 13px;
        }
        .footer-links div {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        .footer-links strong {
          font-size: 12px;
          margin-bottom: 7px;
        }
        .footer-links a {
          font-size: 12px;
          color: var(--muted);
        }
        @media (max-width: 768px) {
          .navbar {
            height: 70px;
            padding: 0 6%;
          }
          .logo {
            font-size: 32px;
          }
          .nav-cta {
            padding: 11px 15px;
          }
          .nav-actions {
            margin-left: auto;
            margin-right: 12px;
          }
          .nav-sign-in {
            display: none;
          }
          .mobile-menu {
            display: block;
            border: none;
            background: transparent;
            padding: 6px;
          }
          .nav-links {
            display: none;
            position: absolute;
            top: 70px;
            left: 0;
            right: 0;
            padding: 25px;
            background: white;
            flex-direction: column;
            align-items: flex-start;
            gap: 22px;
            box-shadow: 0 12px 20px #29292312;
            z-index: 20;
          }
          .nav-links.open {
            display: flex;
          }
          .hero-viewport {
            height: auto;
          }
          .hero-section {
            display: grid;
            grid-template-rows: auto 1fr;
            height: auto;
            min-height: calc(100svh - 70px);
            padding: clamp(58px, 9svh, 94px) 7% 60px;
          }
          .hero-copy, .hero-box-container {
            position: relative;
            inset: auto;
            transform: none;
            width: 100%;
          }
          .hero-copy .eyebrow {
            margin-bottom: 16px;
          }
          .hero-copy h1 {
            font-size: clamp(36px, min(11.5vw, 8svh), 62px);
          }
          .hero-copy p {
            margin-bottom: 20px;
            font-size: 13px;
          }
          .hero-actions {
            gap: 8px;
          }
          .button-primary,
          .button-secondary {
            padding: 14px clamp(10px, 3.2vw, 17px);
            gap: 6px;
            font-size: 14px;
          }
          .hero-box-container {
            place-self: center end;
            width: min(250px, 58vw, 30svh);
            height: min(250px, 58vw, 30svh);
            min-width: 0;
            min-height: 0;
          }
          .section-pad {
            padding: 80px 6%;
          }
          .service-grid {
            grid-template-columns: 1fr;
          }
          .service-card {
            min-height: 280px;
          }
          .benefit-grid {
            grid-template-columns: 1fr;
            gap: 28px;
          }
          .tracking-form {
            border-radius: 20px;
            flex-wrap: wrap;
            padding: 14px;
          }
          .tracking-form input {
            flex: 1;
          }
          .tracking-form button {
            width: 100%;
            justify-content: center;
          }
          .footer-main {
            flex-direction: column;
          }
          .footer-links {
            gap: 50px;
          }
          .footer-bottom {
            gap: 15px;
            flex-wrap: wrap;
          }
          .scroll-indicator {
            font-size: 10px;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          *,
          *::before,
          *::after {
            animation-duration: 0.01ms !important;
            scroll-behavior: auto !important;
          }
        }
      `}</style>
    </div>
  );
}
