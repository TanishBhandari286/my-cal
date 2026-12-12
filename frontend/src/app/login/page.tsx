"use client";

import { useEffect, useRef, useState, FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Eye, EyeOff } from "lucide-react";

import { LogoMark } from "../../components/brand/Logo";
import MacIntro from "../../components/login/MacIntro";
import Landing from "../../components/landing/Landing";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "";
const BLACK = "#050506";

type Phase = "pending" | "intro" | "opening" | "landing";

export default function LoginPage() {
  const [phase, setPhase] = useState<Phase>("pending");
  const [origin, setOrigin] = useState({ x: 0, y: 0 });
  const [grow, setGrow] = useState(false);
  const userRef = useRef<HTMLInputElement>(null);

  // The intro plays on every visit and reload. Phones and reduced-motion users go straight to the landing page.
  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const small = window.matchMedia("(max-width: 760px)").matches;
    setPhase(reduce || small ? "landing" : "intro");
  }, []);

  const open = (x: number, y: number) => {
    setOrigin({ x, y });
    setPhase("opening");
    requestAnimationFrame(() => requestAnimationFrame(() => setGrow(true)));
    window.setTimeout(() => setPhase("landing"), 1400);
  };

  const skip = () => {
    setPhase("landing");
  };

  const [signingIn, setSigningIn] = useState(false);
  useEffect(() => {
    if (!signingIn) return;
    userRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSigningIn(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [signingIn]);

  if (phase === "pending") return <div className="min-h-screen" style={{ background: BLACK }} />;

  const showStage = phase === "intro" || phase === "opening";
  const opening = phase === "opening";

  return (
    <div className="relative min-h-screen overflow-hidden" style={{ background: BLACK }}>
      {showStage && (
        <div
          className="fixed inset-0 z-10 flex items-center justify-center"
          style={{
            background: "#fff",
            transformOrigin: `${origin.x}px ${origin.y}px`,
            transform: opening && grow ? "scale(1.7)" : "scale(1)",
            transition: "transform 1200ms cubic-bezier(0.6, 0, 0.9, 0.4)",
          }}
        >
          <MacIntro onOpen={open} />
        </div>
      )}

      {showStage && !opening && (
        <button
          onClick={skip}
          className="fixed top-5 right-6 z-20 text-sm font-medium px-3 py-1.5 rounded-md transition-colors hover:bg-black/5 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#f2593b]"
          style={{ color: "#6b6b73" }}
        >
          Skip intro
        </button>
      )}

      {/* the product: black grows out of the dock icon and reveals the landing page */}
      {phase !== "intro" && (
        <div
          className={`${phase === "landing" ? "relative" : "fixed inset-0 overflow-hidden"} z-30 ${phase === "landing" && !grow ? "anim-login-in" : ""}`}
          style={{
            background: BLACK,
            clipPath: opening ? (grow ? `circle(150vmax at ${origin.x}px ${origin.y}px)` : `circle(0px at ${origin.x}px ${origin.y}px)`) : undefined,
            transition: opening ? "clip-path 1000ms cubic-bezier(0.7, 0, 0.2, 1) 200ms" : undefined,
          }}
        >
          <Landing onSignIn={() => setSigningIn(true)} />
        </div>
      )}

      {signingIn && phase === "landing" && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center px-6 anim-login-in"
          style={{ background: "rgba(5,5,6,0.82)", backdropFilter: "blur(10px)", WebkitBackdropFilter: "blur(10px)" }}
          onMouseDown={(e) => e.target === e.currentTarget && setSigningIn(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Sign in"
        >
          <div className="relative rounded-[22px] p-8" style={{ background: "#0d0d0f", border: "1px solid #1c1c20", boxShadow: "0 40px 100px -30px #000" }}>
            <button
              onClick={() => setSigningIn(false)}
              aria-label="Close sign in"
              className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center text-text-dim hover:text-text-primary hover:bg-white/5 transition-colors"
            >
              ✕
            </button>
            <SignIn userRef={userRef} />
          </div>
        </div>
      )}
    </div>
  );
}

function SignIn({ userRef }: { userRef: React.RefObject<HTMLInputElement> }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [shake, setShake] = useState(false);

  const fail = (message: string) => {
    setError(message);
    setShake(true);
    setTimeout(() => setShake(false), 500);
    setLoading(false);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const res = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
        credentials: "include",
      });

      if (res.status === 429) return fail("Too many attempts — wait a minute");
      if (!res.ok) return fail("Invalid username or password");

      router.push("/today");
    } catch {
      fail("Connection failed — is the backend running?");
    }
  };

  const field =
    "w-full h-11 px-3.5 rounded-[10px] text-[15px] text-text-primary placeholder:text-[#5d5d66] focus:outline-none focus:ring-2 focus:ring-[#f2a93b]/60 disabled:opacity-50 transition-shadow";

  return (
    <div className={`w-[min(360px,88vw)] ${shake ? "animate-shake" : ""}`}>
      <LogoMark size={60} className="mb-7" />
      <h1 className="text-[30px] font-extrabold leading-tight text-text-primary">Welcome back</h1>
      <p className="text-[15px] mt-1.5 mb-8" style={{ color: "#8a8a94" }}>
        Sign in to plan your day.
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <label htmlFor="username" className="block text-[13px] font-semibold" style={{ color: "#a0a0aa" }}>
            Username
          </label>
          <input
            id="username"
            ref={userRef}
            type="text"
            autoComplete="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            disabled={loading}
            className={field}
            style={{ background: "#111113", border: "1px solid #26262b" }}
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="password" className="block text-[13px] font-semibold" style={{ color: "#a0a0aa" }}>
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              className={`${field} pr-11`}
              style={{ background: "#111113", border: "1px solid #26262b" }}
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-dim hover:text-text-muted transition-colors"
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
        </div>

        {error && (
          <p className="text-sm" style={{ color: "var(--accent-red)" }} role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading || !username || !password}
          className="w-full h-11 rounded-[10px] text-[15px] font-bold flex items-center justify-center gap-2 transition-[filter,opacity] hover:brightness-110 disabled:opacity-40 disabled:hover:brightness-100"
          style={{ background: "linear-gradient(180deg,#ffbe4d,#f58a3a)", color: "#1a1208" }}
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : null}
          {loading ? "Signing in…" : "Sign in"}
        </button>
      </form>
    </div>
  );
}
