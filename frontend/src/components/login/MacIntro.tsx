"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { BatteryFull, Image as ImageIcon, Mail, MessageCircle, Music, Search, Settings, StickyNote, Trash2, Wifi } from "lucide-react";

import { LogoMark } from "../brand/Logo";

type DockItem = { key: string; bg?: string; icon?: ReactNode; planner?: boolean; gap?: boolean };

const glyph = (el: ReactNode) => el;
const DOCK: DockItem[] = [
  { key: "mail", bg: "linear-gradient(160deg,#6cc2ff,#2f7cf6)", icon: glyph(<Mail size="52%" color="#fff" strokeWidth={2} />) },
  { key: "chat", bg: "linear-gradient(160deg,#7be495,#27b24a)", icon: glyph(<MessageCircle size="52%" color="#fff" strokeWidth={2} />) },
  { key: "notes", bg: "linear-gradient(160deg,#ffe68a,#f6bf2b)", icon: glyph(<StickyNote size="52%" color="#fff" strokeWidth={2} />) },
  { key: "music", bg: "linear-gradient(160deg,#ff8aa1,#f0364f)", icon: glyph(<Music size="52%" color="#fff" strokeWidth={2} />) },
  { key: "photos", bg: "linear-gradient(160deg,#d9b8ff,#8d6bf2)", icon: glyph(<ImageIcon size="52%" color="#fff" strokeWidth={2} />) },
  { key: "planner", planner: true },
  { key: "settings", bg: "linear-gradient(160deg,#c9ccd4,#8a8f9c)", icon: glyph(<Settings size="52%" color="#fff" strokeWidth={2} />) },
  { key: "trash", bg: "linear-gradient(160deg,#e3e5ea,#b4b8c2)", icon: glyph(<Trash2 size="52%" color="#fff" strokeWidth={2} />), gap: true },
];
const PLANNER = DOCK.findIndex((d) => d.planner);

const BASE = 0.046; // icon size as a fraction of the screen width
const START_DELAY = 1100; // ms before the cursor appears
const TRAVEL = 2300; // ms the cursor takes to reach the logo
const HOLD = 450; // ms it rests on the logo before clicking

const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * A MacBook on a white page. A cursor glides to the dock, magnifying icons as it passes,
 * and clicks our logo. `onOpen` fires with the logo's viewport position once it has been clicked.
 * A real pointer moving over the screen takes control from the scripted one.
 */
export default function MacIntro({ onOpen }: { onOpen: (x: number, y: number) => void }) {
  const screenRef = useRef<HTMLDivElement>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const iconRefs = useRef<(HTMLElement | null)[]>([]);
  const openedRef = useRef(false);
  const onOpenRef = useRef(onOpen);
  onOpenRef.current = onOpen;

  const [bounce, setBounce] = useState(false);
  const [ripple, setRipple] = useState(false);
  const [running, setRunning] = useState(false);
  const [clock, setClock] = useState("");

  useEffect(() => {
    const fmt = () => {
      const d = new Date();
      const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" }).replace(",", "");
      const time = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
      setClock(`${day}  ${time}`);
    };
    fmt();
    const id = setInterval(fmt, 30000);
    return () => clearInterval(id);
  }, []);

  const trigger = () => {
    if (openedRef.current) return;
    openedRef.current = true;
    setBounce(true);
    setRipple(true);
    setRunning(true);
    window.setTimeout(() => {
      const el = iconRefs.current[PLANNER];
      if (!el) return;
      const r = el.getBoundingClientRect();
      onOpenRef.current(r.left + r.width / 2, r.top + r.height / 2);
    }, 650);
  };

  useEffect(() => {
    const screen = screenRef.current;
    if (!screen) return;
    let raf = 0;
    let user = false;
    let mx: number | null = null;
    let clickAt = 0;
    let pressed = false;
    const t0 = performance.now();
    const scales = DOCK.map(() => 1);

    const onMove = (e: PointerEvent) => {
      const r = screen.getBoundingClientRect();
      user = true;
      mx = e.clientY - r.top > r.height * 0.7 ? e.clientX - r.left : null;
      if (cursorRef.current) cursorRef.current.style.opacity = "0";
    };
    const onLeave = () => {
      mx = null;
    };
    screen.addEventListener("pointermove", onMove);
    screen.addEventListener("pointerleave", onLeave);

    const tick = (now: number) => {
      const r = screen.getBoundingClientRect();
      const logo = iconRefs.current[PLANNER];
      const cur = cursorRef.current;

      if (!user && cur && logo) {
        const lr = logo.getBoundingClientRect();
        const tx = lr.left + lr.width / 2 - r.left;
        const ty = lr.top + lr.height * 0.42 - r.top;
        const sx = r.width * 0.88;
        const sy = r.height * 0.3;
        const p = clamp((now - t0 - START_DELAY) / TRAVEL);
        const e = ease(p);
        const cx = tx + (sx - tx) * 0.3;
        const cy = sy + (ty - sy) * 0.08;
        const x = (1 - e) * (1 - e) * sx + 2 * (1 - e) * e * cx + e * e * tx;
        const y = (1 - e) * (1 - e) * sy + 2 * (1 - e) * e * cy + e * e * ty;
        cur.style.opacity = now - t0 < START_DELAY ? "0" : "1";
        cur.style.transform = `translate(${x}px, ${y}px) scale(${pressed ? 0.82 : 1})`;
        mx = y > r.height * 0.7 ? x : null;

        if (p >= 1 && !clickAt) clickAt = now + HOLD;
        if (clickAt && !pressed && now >= clickAt && !openedRef.current) {
          pressed = true;
          window.setTimeout(() => {
            pressed = false;
            trigger();
          }, 130);
        }
      }

      // dock magnification: icons near the pointer grow, neighbours are pushed apart
      const base = r.width * BASE;
      DOCK.forEach((_, i) => {
        const el = iconRefs.current[i];
        if (!el) return;
        const b = el.getBoundingClientRect();
        const target = mx === null ? 1 : 1 + 0.7 * Math.exp(-Math.pow((mx - (b.left + b.width / 2 - r.left)) / (base * 1.7), 2));
        scales[i] += (target - scales[i]) * 0.22;
        const px = base * scales[i];
        el.style.width = `${px}px`;
        el.style.height = `${px}px`;
      });

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      screen.removeEventListener("pointermove", onMove);
      screen.removeEventListener("pointerleave", onLeave);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="relative mx-auto anim-screen-on" style={{ width: "min(92vw, calc((100vh - 130px) * 1.52), 1180px)" }}>
      {/* lid */}
      <div
        className="relative"
        style={{
          padding: "0.28%",
          borderRadius: "1.5% / 2.3%",
          background: "linear-gradient(180deg,#eceef1 0%,#d3d5da 45%,#c4c6cc 100%)",
          boxShadow: "0 0 0 1px rgba(0,0,0,0.12), 0 1px 0 rgba(255,255,255,0.9) inset",
        }}
      >
       <div style={{ padding: "1.25%", borderRadius: "1.3% / 2%", background: "#050506", boxShadow: "0 0 0 1px rgba(255,255,255,0.05) inset" }}>
        {/* screen */}
        <div
          ref={screenRef}
          className="relative overflow-hidden"
          style={{ aspectRatio: "2560 / 1664", containerType: "inline-size", borderRadius: "0.9% / 1.35%", background: "#e9ecf5", cursor: "default" }}
        >
          <Wallpaper />

          {/* menu bar */}
          <div
            className="absolute top-0 inset-x-0 flex items-center justify-between"
            style={{
              height: "2.5cqw",
              padding: "0 1.1cqw",
              fontSize: "0.9cqw",
              color: "#1d1d1f",
              background: "rgba(255,255,255,0.42)",
              backdropFilter: "blur(14px)",
              WebkitBackdropFilter: "blur(14px)",
              fontFamily: "-apple-system, BlinkMacSystemFont, 'SF Pro Text', 'Helvetica Neue', sans-serif",
            }}
          >
            <div className="flex items-center" style={{ gap: "1.4cqw" }}>
              <LogoMark size="1.25cqw" />
              <b style={{ fontWeight: 700 }}>Planner</b>
              <span>File</span>
              <span>Edit</span>
              <span>View</span>
              <span>Window</span>
              <span>Help</span>
            </div>
            <div className="flex items-center" style={{ gap: "1.1cqw" }}>
              <Search style={{ width: "1.1cqw", height: "1.1cqw" }} />
              <Wifi style={{ width: "1.2cqw", height: "1.2cqw" }} />
              <BatteryFull style={{ width: "1.5cqw", height: "1.5cqw" }} />
              <span>{clock}</span>
            </div>
          </div>
          {/* camera notch */}
          <div
            className="absolute top-0 left-1/2 -translate-x-1/2"
            style={{ width: "12.4cqw", height: "2.2cqw", background: "#000", borderRadius: "0 0 0.9cqw 0.9cqw" }}
          >
            <span className="absolute rounded-full" style={{ left: "50%", top: "0.75cqw", width: "0.55cqw", height: "0.55cqw", transform: "translateX(-50%)", background: "radial-gradient(circle at 35% 35%, #2c3a5a, #0a0e1a 70%)" }} />
          </div>

          {/* dock */}
          <div className="absolute inset-x-0 flex justify-center" style={{ bottom: "0.45cqw" }}>
            <div
              className="flex items-end"
              style={{
                gap: "0.32cqw",
                padding: "0.42cqw 0.5cqw",
                borderRadius: "1.45cqw",
                background: "rgba(255,255,255,0.3)",
                border: "1px solid rgba(255,255,255,0.55)",
                backdropFilter: "blur(22px) saturate(1.4)",
                WebkitBackdropFilter: "blur(22px) saturate(1.4)",
                boxShadow: "0 1.2cqw 2.8cqw rgba(60,70,110,0.22), inset 0 1px 0 rgba(255,255,255,0.7)",
              }}
            >
              {DOCK.map((d, i) => (
                <div key={d.key} className="flex items-end" style={{ gap: "0.32cqw" }}>
                  {d.gap && <div style={{ width: 1, alignSelf: "stretch", margin: "0.4cqw 0.1cqw", background: "rgba(0,0,0,0.14)" }} />}
                  <div className="flex flex-col items-center" style={{ position: "relative" }}>
                    {d.planner ? (
                      <button
                        ref={(el) => {
                          iconRefs.current[i] = el;
                        }}
                        onClick={trigger}
                        aria-label="Open Tanish's Planner"
                        className={`relative block rounded-[22%] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2593b] ${bounce ? "anim-dock-bounce" : ""}`}
                        style={{ width: `${BASE * 100}cqw`, height: `${BASE * 100}cqw`, boxShadow: "0 0.4cqw 1cqw rgba(60,40,20,0.28)", cursor: "pointer" }}
                      >
                        <LogoMark size="100%" />
                        {ripple && (
                          <span
                            className="absolute inset-0 rounded-[22%] anim-dock-ripple pointer-events-none"
                            style={{ border: "2px solid rgba(242,89,59,0.8)" }}
                          />
                        )}
                      </button>
                    ) : (
                      <div
                        ref={(el) => {
                          iconRefs.current[i] = el;
                        }}
                        aria-hidden
                        className="flex items-center justify-center rounded-[22%]"
                        style={{ width: `${BASE * 100}cqw`, height: `${BASE * 100}cqw`, background: d.bg, boxShadow: "0 0.25cqw 0.6cqw rgba(30,40,80,0.25), inset 0 1px 0 rgba(255,255,255,0.55), inset 0 -1px 0 rgba(0,0,0,0.12)" }}
                      >
                        {d.icon}
                      </div>
                    )}
                    <span
                      className="block rounded-full"
                      style={{ width: "0.28cqw", height: "0.28cqw", marginTop: "0.25cqw", background: d.planner && running ? "#2b2b30" : "transparent" }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* glass reflection */}
          <div className="absolute inset-0 pointer-events-none" style={{ background: "linear-gradient(112deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0) 32%)" }} />

          {/* scripted cursor */}
          <div ref={cursorRef} aria-hidden className="absolute left-0 top-0 pointer-events-none" style={{ opacity: 0, willChange: "transform", zIndex: 5 }}>
            <svg width="100%" viewBox="0 0 14 21" style={{ width: "1.5cqw", filter: "drop-shadow(0 1px 1.5px rgba(0,0,0,0.35))" }}>
              <path d="M1 1v16l4.2-3.8L8.2 20l2.8-1.2L8 12.2h5.5z" fill="#111" stroke="#fff" strokeWidth="1.2" strokeLinejoin="round" />
            </svg>
          </div>
        </div>
       </div>
      </div>

      {/* base: a flat aluminium slab the same width as the lid, with the front thumb notch */}
      <div
        className="relative"
        style={{
          height: "2.1%",
          minHeight: 8,
          paddingBottom: "1.6%",
          borderRadius: "0 0 1.4% 1.4% / 0 0 120% 120%",
          background: "linear-gradient(180deg,#f2f3f5 0%,#d9dbe0 35%,#b9bcc3 100%)",
          boxShadow: "0 1px 0 rgba(0,0,0,0.18) inset, 0 -1px 0 rgba(255,255,255,0.8) inset",
        }}
      >
        <div
          className="absolute left-1/2 top-0 -translate-x-1/2"
          style={{ width: "13%", height: "62%", background: "linear-gradient(180deg,#b7bac1,#dcdee3)", borderRadius: "0 0 999px 999px / 0 0 100% 100%" }}
        />
      </div>
      <div
        aria-hidden
        className="mx-auto"
        style={{ width: "96%", height: "4.5%", marginTop: "-0.8%", background: "radial-gradient(ellipse at 50% 0%, rgba(0,0,0,0.32) 0%, rgba(0,0,0,0.1) 45%, transparent 72%)", filter: "blur(6px)" }}
      />
    </div>
  );
}

/** An original soft pastel wallpaper (not Apple artwork): three drifting ribbons over a pale wash. */
function Wallpaper() {
  const [photo, setPhoto] = useState(true);
  return (
    <>
      <WallpaperArt />
      {photo && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src="/wallpaper.jpg" alt="" className="absolute inset-0 w-full h-full object-cover" onError={() => setPhoto(false)} />
      )}
    </>
  );
}

function WallpaperArt() {
  return (
    <svg className="absolute inset-0 w-full h-full" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden>
      <defs>
        <linearGradient id="wp-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fdf3ea" />
          <stop offset="0.55" stopColor="#f1effa" />
          <stop offset="1" stopColor="#e3ebfb" />
        </linearGradient>
        <linearGradient id="wp-a" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffc9a1" />
          <stop offset="1" stopColor="#ff9fb0" />
        </linearGradient>
        <linearGradient id="wp-b" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#b9c6ff" />
          <stop offset="1" stopColor="#d6b8ff" />
        </linearGradient>
        <linearGradient id="wp-c" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#ffe3a6" />
          <stop offset="1" stopColor="#ffc2d6" />
        </linearGradient>
        <filter id="wp-soft" x="-10%" y="-10%" width="120%" height="120%">
          <feGaussianBlur stdDeviation="14" />
        </filter>
      </defs>
      <rect width="1600" height="1000" fill="url(#wp-bg)" />
      <g filter="url(#wp-soft)" opacity="0.9">
        <path d="M-100 760 C 250 560, 520 900, 860 700 S 1380 520, 1720 640 L1720 1100 L-100 1100Z" fill="url(#wp-a)" opacity="0.75" />
        <path d="M-100 520 C 300 330, 620 640, 980 470 S 1400 260, 1720 360 L1720 760 C1400 640, 1180 880, 840 800 S 260 640, -100 820Z" fill="url(#wp-b)" opacity="0.7" />
        <path d="M300 -50 C 560 200, 880 40, 1180 230 S 1560 180, 1720 60 L1720 -50Z" fill="url(#wp-c)" opacity="0.8" />
      </g>
    </svg>
  );
}
