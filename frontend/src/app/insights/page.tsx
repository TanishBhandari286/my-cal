"use client";

import { useEffect, useState } from "react";
import {
  TrendingUp, Clock, Calendar, Zap, Sun, Award,
  BarChart2, Activity, Target, ChevronUp, ChevronDown,
} from "lucide-react";
import { getInsights, type InsightsData } from "../../lib/api";

/* ─── Circular Ring ─────────────────────────────────────────────────── */
function Ring({
  value, max, size = 120, stroke = 10, color, label, sublabel, children,
}: {
  value: number; max: number; size?: number; stroke?: number;
  color: string; label: string; sublabel?: string;
  children?: React.ReactNode;
}) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.min(value / max, 1);
  const [animated, setAnimated] = useState(0);

  useEffect(() => {
    const t = setTimeout(() => setAnimated(pct), 80);
    return () => clearTimeout(t);
  }, [pct]);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
          {/* Track */}
          <circle
            cx={size / 2} cy={size / 2} r={r}
            fill="none" stroke="#1a1a1a" strokeWidth={stroke}
          />
          {/* Progress */}
          <circle
            cx={size / 2} cy={size / 2} r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={circ * (1 - animated)}
            style={{ transition: "stroke-dashoffset 1s cubic-bezier(0.34,1.56,0.64,1)", filter: `drop-shadow(0 0 6px ${color}88)` }}
          />
        </svg>
        {/* Center content */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          {children}
        </div>
      </div>
      <div className="text-center">
        <p className="text-sm font-semibold" style={{ color: "#e5e5e5" }}>{label}</p>
        {sublabel && <p className="text-xs mt-0.5" style={{ color: "#555" }}>{sublabel}</p>}
      </div>
    </div>
  );
}

/* ─── Sparkline ─────────────────────────────────────────────────────── */
function Sparkline({ data, color, height = 40 }: { data: number[]; color: string; height?: number }) {
  if (!data.length) return null;
  const max = Math.max(...data, 1);
  const w = 100;
  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = height - (v / max) * height;
    return `${x},${y}`;
  });
  const polyline = pts.join(" ");
  const area = `${pts[0]} ${pts.join(" ")} ${w},${height} 0,${height}`;

  return (
    <svg width="100%" height={height} viewBox={`0 0 100 ${height}`} preserveAspectRatio="none">
      <defs>
        <linearGradient id={`grad-${color.replace("#","")}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <polygon points={area} fill={`url(#grad-${color.replace("#","")})`} />
      <polyline points={polyline} fill="none" stroke={color} strokeWidth="1.5"
        strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/* ─── Stat Card ─────────────────────────────────────────────────────── */
function StatCard({
  icon: Icon, label, value, sub, color, trend, sparkData,
}: {
  icon: any; label: string; value: string | number; sub?: string;
  color: string; trend?: "up" | "down" | null; sparkData?: number[];
}) {
  return (
    <div
      className="relative overflow-hidden rounded-2xl p-5 flex flex-col gap-3"
      style={{ background: "#0a0a0a", border: "1px solid #1a1a1a" }}
    >
      {/* Icon + label */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ background: color + "15" }}
          >
            <Icon size={15} style={{ color }} />
          </div>
          <span className="text-xs font-medium uppercase tracking-wider" style={{ color: "#555" }}>
            {label}
          </span>
        </div>
        {trend && (
          <div
            className="flex items-center gap-0.5 text-xs font-semibold"
            style={{ color: trend === "up" ? "#34d399" : "#f87171" }}
          >
            {trend === "up" ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
          </div>
        )}
      </div>

      {/* Value */}
      <div>
        <p className="text-3xl font-bold" style={{ color: "#fff", fontFamily: "'Outfit', sans-serif" }}>
          {value}
        </p>
        {sub && <p className="text-xs mt-1" style={{ color: "#555" }}>{sub}</p>}
      </div>

      {/* Sparkline */}
      {sparkData && sparkData.length > 1 && (
        <div className="mt-1">
          <Sparkline data={sparkData} color={color} />
        </div>
      )}

      {/* Ambient glow */}
      <div
        className="absolute top-0 right-0 w-20 h-20 rounded-full pointer-events-none"
        style={{ background: `radial-gradient(circle, ${color}08 0%, transparent 70%)`, transform: "translate(30%, -30%)" }}
      />
    </div>
  );
}

/* ─── Bar chart (hours by day) ──────────────────────────────────────── */
const DOW = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
function DowBar({ data }: { data: number[] }) {
  const max = Math.max(...data, 1);
  const todayDow = (new Date().getDay() + 6) % 7; // 0=Mon

  return (
    <div className="flex items-end justify-between gap-1 h-24">
      {data.map((h, i) => {
        const pct = (h / max) * 100;
        const isToday = i === todayDow;
        return (
          <div key={i} className="flex flex-col items-center gap-1 flex-1">
            <div className="relative w-full rounded-t-md overflow-hidden" style={{ height: "80px" }}>
              <div
                className="absolute bottom-0 left-0 right-0 rounded-t-md transition-all duration-700"
                style={{
                  height: `${pct}%`,
                  background: isToday
                    ? "linear-gradient(180deg, #6366f1, #a78bfa)"
                    : "linear-gradient(180deg, #2a2a2a, #1a1a1a)",
                  boxShadow: isToday ? "0 0 10px rgba(99,102,241,0.4)" : "none",
                  transitionDelay: `${i * 60}ms`,
                }}
              />
            </div>
            <span className="text-xs" style={{ color: isToday ? "#818cf8" : "#444" }}>{DOW[i]}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ─── Hourly heatmap row ─────────────────────────────────────────────── */
function HourHeatmap({ data }: { data: number[] }) {
  const max = Math.max(...data, 0.1);
  const hours = Array.from({ length: 24 }, (_, i) => i);

  return (
    <div className="flex gap-0.5">
      {hours.map((h) => {
        const intensity = data[h] / max;
        const color = `rgba(99,102,241,${0.05 + intensity * 0.95})`;
        const label = h === 0 ? "12a" : h < 12 ? `${h}a` : h === 12 ? "12p" : `${h - 12}p`;
        return (
          <div
            key={h}
            className="flex-1 rounded-sm transition-all duration-500"
            style={{
              height: "32px",
              background: color,
              minWidth: 0,
              boxShadow: intensity > 0.5 ? `0 0 6px rgba(99,102,241,${intensity * 0.4})` : "none",
            }}
            title={`${label}: ${data[h].toFixed(1)}h`}
          />
        );
      })}
    </div>
  );
}

/* ─── Month bar ──────────────────────────────────────────────────────── */
function MonthBars({ data }: { data: Record<string, number> }) {
  const entries = Object.entries(data);
  const max = Math.max(...entries.map(([, v]) => v), 1);
  const colors = ["#6366f1", "#a78bfa", "#22d3ee", "#34d399", "#fb923c", "#f472b6"];

  return (
    <div className="flex items-end gap-3">
      {entries.map(([month, count], i) => {
        const pct = (count / max) * 100;
        return (
          <div key={month} className="flex flex-col items-center gap-2 flex-1">
            <span className="text-xs font-semibold" style={{ color: colors[i % colors.length] }}>{count}</span>
            <div className="relative w-full rounded-lg overflow-hidden" style={{ height: "80px" }}>
              <div
                className="absolute bottom-0 left-0 right-0 rounded-lg transition-all duration-700"
                style={{
                  height: `${pct}%`,
                  background: `linear-gradient(180deg, ${colors[i % colors.length]}, ${colors[i % colors.length]}88)`,
                  boxShadow: `0 0 10px ${colors[i % colors.length]}44`,
                  transitionDelay: `${i * 80}ms`,
                }}
              />
            </div>
            <span className="text-xs" style={{ color: "#555" }}>{month}</span>
          </div>
        );
      })}
    </div>
  );
}

/* ─── Main page ──────────────────────────────────────────────────────── */
export default function InsightsPage() {
  const [data, setData] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getInsights()
      .then(setData)
      .catch(console.error)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#000" }}>
        <div className="flex flex-col items-center gap-4">
          <div
            className="w-14 h-14 rounded-2xl flex items-center justify-center animate-pulse-glow"
            style={{ background: "linear-gradient(135deg, #6366f1, #a78bfa)" }}
          >
            <Activity size={26} className="text-white" />
          </div>
          <p style={{ color: "#555" }}>Loading insights…</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const dailyScore = data.daily_productivity_score;
  const weeklyScore = data.weekly_productivity_score;

  return (
    <div className="min-h-screen px-6 py-8 max-w-6xl mx-auto" style={{ background: "#000" }}>
      {/* ── Header ── */}
      <div className="mb-10">
        <div className="flex items-center gap-3 mb-2">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #34d399, #059669)" }}
          >
            <BarChart2 size={20} className="text-white" />
          </div>
          <h1
            className="text-3xl font-bold"
            style={{ color: "#fff", fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.5px" }}
          >
            Insights
          </h1>
        </div>
        <p style={{ color: "#555", fontSize: "15px" }}>Your productivity at a glance</p>
      </div>

      {/* ── Rings row ── */}
      <div
        className="rounded-2xl p-8 mb-6 flex items-center justify-around flex-wrap gap-8"
        style={{ background: "#0a0a0a", border: "1px solid #1a1a1a" }}
      >
        {/* Daily Productivity Score */}
        <Ring
          value={dailyScore} max={100} size={140} stroke={12}
          color="#34d399" label="Daily Score"
          sublabel={`${data.productive_today_min} min productive today`}
        >
          <span className="text-3xl font-bold" style={{ color: "#fff", fontFamily: "'Outfit',sans-serif" }}>
            {dailyScore}
          </span>
          <span className="text-xs" style={{ color: "#555" }}>/ 100</span>
        </Ring>

        {/* Weekly Productivity Score */}
        <Ring
          value={weeklyScore} max={Math.max(weeklyScore, 100)} size={140} stroke={12}
          color="#6366f1" label="Weekly Score"
          sublabel={`${data.productive_week_min} min productive`}
        >
          <span className="text-3xl font-bold" style={{ color: "#fff", fontFamily: "'Outfit',sans-serif" }}>
            {weeklyScore}
          </span>
          <span className="text-xs" style={{ color: "#555" }}>pts</span>
        </Ring>

        {/* This week hours */}
        <Ring
          value={data.this_week.hours} max={Math.max(data.avg_weekly_hours * 1.5, 10)} size={140} stroke={12}
          color="#34d399" label="Hours This Week"
          sublabel={`avg ${data.avg_weekly_hours}h`}
        >
          <span className="text-3xl font-bold" style={{ color: "#fff", fontFamily: "'Outfit',sans-serif" }}>
            {data.this_week.hours}
          </span>
          <span className="text-xs" style={{ color: "#555" }}>hrs</span>
        </Ring>

        {/* Today */}
        <Ring
          value={data.today.events} max={Math.max(data.this_week.events, 5)} size={140} stroke={12}
          color="#a78bfa" label="Today's Events"
          sublabel={`${data.today.upcoming} upcoming`}
        >
          <span className="text-3xl font-bold" style={{ color: "#fff", fontFamily: "'Outfit',sans-serif" }}>
            {data.today.events}
          </span>
          <span className="text-xs" style={{ color: "#555" }}>today</span>
        </Ring>

        {/* All-time */}
        <Ring
          value={Math.min(data.all_time.events, 100)} max={100} size={140} stroke={12}
          color="#fb923c" label="Total Events"
          sublabel={`${data.all_time.hours}h logged`}
        >
          <span className="text-3xl font-bold" style={{ color: "#fff", fontFamily: "'Outfit',sans-serif" }}>
            {data.all_time.events}
          </span>
          <span className="text-xs" style={{ color: "#555" }}>all time</span>
        </Ring>
      </div>

      {/* ── Stat cards grid ── */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <StatCard
          icon={Clock} label="Weekly Avg" value={`${data.avg_weekly_hours}h`}
          sub="avg hours per week" color="#6366f1"
          sparkData={data.weekly_hours}
        />
        <StatCard
          icon={TrendingUp} label="This Week" value={data.this_week.events}
          sub={`${data.this_week.hours}h total`} color="#34d399"
          trend="up"
        />
        <StatCard
          icon={Sun} label="Busiest Day" value={data.busiest_day}
          sub="historically" color="#fb923c"
        />
        <StatCard
          icon={Zap} label="Productive Events" value={data.productive_this_week}
          sub={`${data.productive_all_time} all-time`} color="#a78bfa"
        />
      </div>

      {/* ── Charts row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        {/* Hours by day of week */}
        <div
          className="rounded-2xl p-6"
          style={{ background: "#0a0a0a", border: "1px solid #1a1a1a" }}
        >
          <div className="flex items-center gap-2 mb-5">
            <Activity size={15} style={{ color: "#6366f1" }} />
            <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "#888" }}>
              Hours by Day of Week
            </h3>
          </div>
          <DowBar data={data.hours_by_dow} />
        </div>

        {/* Events by month */}
        <div
          className="rounded-2xl p-6"
          style={{ background: "#0a0a0a", border: "1px solid #1a1a1a" }}
        >
          <div className="flex items-center gap-2 mb-5">
            <Calendar size={15} style={{ color: "#34d399" }} />
            <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "#888" }}>
              Events per Month
            </h3>
          </div>
          <MonthBars data={data.events_by_month} />
        </div>
      </div>

      {/* ── Weekly hours sparkline card ── */}
      <div
        className="rounded-2xl p-6 mb-4"
        style={{ background: "#0a0a0a", border: "1px solid #1a1a1a" }}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp size={15} style={{ color: "#a78bfa" }} />
            <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "#888" }}>
              Productivity Trend — Last 8 Weeks
            </h3>
          </div>
          <span
            className="text-xs font-semibold px-2.5 py-1 rounded-full"
            style={{ background: "rgba(99,102,241,0.1)", border: "1px solid rgba(99,102,241,0.2)", color: "#818cf8" }}
          >
            {data.avg_weekly_hours}h avg/wk
          </span>
        </div>
        <div style={{ height: 80 }}>
          <Sparkline data={data.weekly_hours} color="#a78bfa" height={80} />
        </div>
        {/* Week labels */}
        <div className="flex justify-between mt-1">
          {data.weekly_hours.map((_, i) => (
            <span key={i} className="text-xs" style={{ color: "#333" }}>
              {i === 7 ? "Now" : `W-${7 - i}`}
            </span>
          ))}
        </div>
      </div>

      {/* ── Hourly heatmap ── */}
      <div
        className="rounded-2xl p-6"
        style={{ background: "#0a0a0a", border: "1px solid #1a1a1a" }}
      >
        <div className="flex items-center gap-2 mb-4">
          <Target size={15} style={{ color: "#22d3ee" }} />
          <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: "#888" }}>
            Activity Heatmap — Hour of Day
          </h3>
        </div>
        <HourHeatmap data={data.activity_by_hour} />
        <div className="flex justify-between mt-2">
          {["12a", "3a", "6a", "9a", "12p", "3p", "6p", "9p"].map((l) => (
            <span key={l} className="text-xs" style={{ color: "#333" }}>{l}</span>
          ))}
        </div>
      </div>
    </div>
  );
}
