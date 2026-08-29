"use client";

import { useEffect, useState } from "react";
import {
  TrendingUp, Clock, Calendar, Zap, Sun, Flame,
  BarChart2, Activity, Target,
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  ResponsiveContainer, XAxis, YAxis, CartesianGrid, Tooltip,
} from "recharts";
import { getInsights, type InsightsData } from "../../lib/api";

const C = {
  indigo:   "#818cf8",
  purple:   "#a78bfa",
  green:    "#34d399",
  red:      "#f87171",
  orange:   "#fb923c",
  cyan:     "#22d3ee",
  pink:     "#fb7185",
  bgCard:   "#0c0c0d",
  border:   "#1a1a1c",
  textDim:  "#525252",
  textMuted:"#787878",
  white:    "#f5f5f5",
};

function RingGauge({
  value, max, size = 140, thickness = 14, color, label, sublabel, unit,
}: {
  value: number; max: number; size?: number; thickness?: number;
  color: string; label: string; sublabel?: string; unit?: string;
}) {
  const pct = Math.min(value / max, 1);
  const data = [
    { name: "filled", value: pct * 100 },
    { name: "empty",  value: (1 - pct) * 100 },
  ];
  const center = size / 2;
  const radius = (size - thickness) / 2;

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="relative" style={{ width: size, height: size }}>
        <PieChart width={size} height={size}>
          <Pie data={data} cx={center} cy={center}
            innerRadius={radius - thickness} outerRadius={radius}
            startAngle={90} endAngle={-270} dataKey="value" stroke="none"
            isAnimationActive animationDuration={1000}>
            <Cell fill={color} />
            <Cell fill="#141416" />
          </Pie>
        </PieChart>
        <div className="absolute inset-0 flex flex-col items-center justify-center" style={{ pointerEvents: "none" }}>
          <span className="text-2xl font-bold" style={{ color: C.white, fontFamily: "'Outfit',sans-serif", lineHeight: 1 }}>
            {typeof value === "number" && value % 1 === 0 ? value : value.toFixed(1)}
          </span>
          {unit && <span className="text-xs mt-0.5" style={{ color: C.textDim }}>{unit}</span>}
        </div>
      </div>
      <div className="text-center -mt-1">
        <p className="text-sm font-semibold" style={{ color: "#d4d4d4" }}>{label}</p>
        {sublabel && <p className="text-xs mt-0.5" style={{ color: C.textMuted }}>{sublabel}</p>}
      </div>
    </div>
  );
}

function StatCard({ icon: Icon, label, value, sub, color }: {
  icon: any; label: string; value: string | number; sub?: string; color: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl p-5 flex flex-col gap-2"
      style={{ background: C.bgCard, border: `1px solid ${C.border}` }}>
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${color}18` }}>
          <Icon size={16} style={{ color }} />
        </div>
        <span className="text-xs font-semibold uppercase tracking-wider" style={{ color: C.textMuted }}>{label}</span>
      </div>
      <div>
        <p className="text-3xl font-bold" style={{ color: C.white, fontFamily: "'Outfit',sans-serif" }}>{value}</p>
        {sub && <p className="text-xs mt-1" style={{ color: C.textDim }}>{sub}</p>}
      </div>
      <div className="absolute top-0 right-0 w-24 h-24 rounded-full pointer-events-none opacity-50"
        style={{ background: `radial-gradient(circle, ${color}10 0%, transparent 70%)`, transform: "translate(30%, -30%)" }} />
    </div>
  );
}

function ChartCard({ children, icon: Icon, iconColor, title }: {
  children: React.ReactNode; icon: any; iconColor: string; title: string;
}) {
  return (
    <div className="rounded-2xl p-4 sm:p-6" style={{ background: C.bgCard, border: `1px solid ${C.border}` }}>
      <div className="flex items-center gap-2.5 mb-5">
        <Icon size={16} style={{ color: iconColor }} />
        <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: C.textMuted }}>{title}</h3>
      </div>
      {children}
    </div>
  );
}

export default function InsightsPage() {
  const [data, setData] = useState<InsightsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [compact, setCompact] = useState(false);

  useEffect(() => {
    getInsights().then(setData).catch(console.error).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    setCompact(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setCompact(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "#000" }}>
        <div className="flex flex-col items-center gap-4">
          <div className="w-14 h-14 rounded-2xl flex items-center justify-center"
            style={{ background: "linear-gradient(135deg, #818cf8, #a78bfa)", animation: "pulse 2s infinite" }}>
            <Activity size={26} className="text-white" />
          </div>
          <p style={{ color: C.textMuted }}>Loading insights…</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const trendData = data.weekly_hours.map((v, i) => ({ week: `W${i+1}`, hours: v }));
  const hoursByDay = data.hours_by_dow.map((h, i) => {
    const todayDow = (new Date().getDay() + 6) % 7;
    return { day: ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"][i], hours: h, isToday: i === todayDow };
  });
  const colors = [C.indigo, C.purple, C.cyan, C.green, C.orange, C.pink];
  const eventsByMonth = Object.entries(data.events_by_month).map(([m, c], i) => ({ month: m, count: c, fill: colors[i % 6] }));

  const tooltipStyle = { background: "#18181b", border: "1px solid #27272a", borderRadius: 10, fontSize: 13, color: "#f5f5f5", boxShadow: "0 4px 20px rgba(0,0,0,0.6)" };
  const tooltipLabelStyle: React.CSSProperties = { color: "#a0a0a0", fontSize: 12, fontWeight: 600, marginBottom: 4 };
  const tooltipItemStyle = { color: "#f5f5f5", fontSize: 13 }; 

  const ringSize = compact ? 92 : 140;
  const ringThickness = compact ? 9 : 14;

  return (
    <div className="min-h-screen px-4 sm:px-6 py-6 sm:py-8 max-w-6xl mx-auto" style={{ background: "#000" }}>
      <div className="mb-6 sm:mb-10">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: "linear-gradient(135deg, #34d399, #059669)" }}>
            <BarChart2 size={20} className="text-white" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold" style={{ color: C.white, fontFamily: "'Outfit',sans-serif", letterSpacing: "-0.5px" }}>Insights</h1>
        </div>
        <p style={{ color: C.textMuted, fontSize: "15px" }}>Your productivity at a glance</p>
      </div>

      <div className="rounded-2xl p-4 sm:p-8 mb-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 sm:gap-6 place-items-center"
        style={{ background: C.bgCard, border: `1px solid ${C.border}` }}>
        <RingGauge value={data.daily_productivity_score} max={100} color={C.green} label="Daily Score" unit="/100"
          size={ringSize} thickness={ringThickness}
          sublabel={`${data.productive_today_min} min productive`} />
        <RingGauge value={data.weekly_productivity_score} max={Math.max(data.weekly_productivity_score, 100)}
          color={C.indigo} label="Weekly Score" unit="pts" sublabel={`${data.productive_week_min} min productive`}
          size={ringSize} thickness={ringThickness} />
        <RingGauge value={data.this_week.completed_hours} max={80} color={C.green} label="Hours This Week" unit="hrs"
          size={ringSize} thickness={ringThickness}
          sublabel={`${data.this_week.hours}h scheduled`} />
        <RingGauge value={data.procrastination_score} max={80} color={C.red} label="Procrastination" unit="/80"
          size={ringSize} thickness={ringThickness}
          sublabel={`${data.missed_this_week} missed`} />
        <RingGauge value={Math.min(data.all_time.events, 200)} max={200} color={C.orange} label="Total Events" unit="evts"
          size={ringSize} thickness={ringThickness}
          sublabel={`${data.all_time.hours}h all-time`} />
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 sm:gap-4 mb-6">
        <StatCard icon={Clock} label="Weekly Avg" value={`${data.avg_weekly_hours}h`} sub="avg hours per week" color={C.indigo} />
        <StatCard icon={TrendingUp} label="This Week" value={data.this_week.events} sub={`${data.this_week.hours}h total`} color={C.green} />
        <StatCard icon={Sun} label="Busiest Day" value={data.busiest_day} sub="historically" color={C.orange} />
        <StatCard icon={Zap} label="Productive" value={data.productive_this_week} sub={`${data.productive_all_time} all-time`} color={C.purple} />
        <StatCard icon={Flame} label="Streak" value={`${data.productive_streak_days}d`}
          sub={data.productive_streak_days > 0 ? "consecutive days" : "start one today"} color={C.pink} />
      </div>

      <div className="rounded-2xl p-4 sm:p-6 mb-4" style={{ background: C.bgCard, border: `1px solid ${C.border}` }}>
        <div className="flex items-center justify-between mb-5">
          <div className="flex items-center gap-2.5">
            <TrendingUp size={16} style={{ color: C.purple }} />
            <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: C.textMuted }}>
              Productivity Trend — Last 8 Weeks
            </h3>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full"
            style={{ background: "rgba(129,140,248,0.1)", border: "1px solid rgba(129,140,248,0.2)", color: C.indigo }}>
            {data.avg_weekly_hours}h avg/wk
          </span>
        </div>
        <div style={{ height: 180 }}>
          <ResponsiveContainer>
            <AreaChart data={trendData} margin={{ top: 4, right: 4, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={C.purple} stopOpacity="0.25" />
                  <stop offset="100%" stopColor={C.purple} stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1c" vertical={false} />
              <XAxis dataKey="week" axisLine={false} tickLine={false} tick={{ fill: C.textDim, fontSize: 11 }} />
              <YAxis hide domain={[0, "dataMax + 5"]} />
              <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} formatter={(v: any) => [`${Number(v).toFixed(1)}h`, "Hours"]} />
              <Area type="monotone" dataKey="hours" stroke={C.purple} strokeWidth={2} fill="url(#areaGrad)"
                dot={{ r: 3, fill: C.purple, strokeWidth: 0 }}
                activeDot={{ r: 5, fill: C.purple, stroke: C.white, strokeWidth: 2 }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        <ChartCard icon={Activity} iconColor={C.indigo} title="Hours by Day of Week">
          <div style={{ height: 200 }}>
            <ResponsiveContainer>
              <BarChart data={hoursByDay} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1c" vertical={false} />
                <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fill: C.textDim, fontSize: 11 }} />
                <YAxis hide domain={[0, "dataMax + 2"]} />
                <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} cursor={{ fill: "transparent" }} formatter={(v: any) => [`${Number(v).toFixed(1)}h`, "Hours"]} />
                <Bar dataKey="hours" radius={[6, 6, 0, 0]} maxBarSize={48} animationDuration={800}>
                  {hoursByDay.map((entry, i) => (
                    <Cell key={i} fill={entry.isToday ? C.indigo : "#1e1e22"} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
        <ChartCard icon={Calendar} iconColor={C.green} title="Events per Month">
          <div style={{ height: 200 }}>
            <ResponsiveContainer>
              <BarChart data={eventsByMonth} margin={{ top: 4, right: 4, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1a1a1c" vertical={false} />
                <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{ fill: C.textDim, fontSize: 11 }} />
                <YAxis hide domain={[0, "dataMax + 2"]} />
                <Tooltip contentStyle={tooltipStyle} labelStyle={tooltipLabelStyle} cursor={{ fill: "transparent" }} formatter={(v: any) => [v, "Events"]} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]} maxBarSize={48} animationDuration={800}>
                  {eventsByMonth.map((entry, i) => (
                    <Cell key={i} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartCard>
      </div>

      <div className="rounded-2xl p-4 sm:p-6" style={{ background: C.bgCard, border: `1px solid ${C.border}` }}>
        <div className="flex items-center gap-2.5 mb-5">
          <Target size={16} style={{ color: C.cyan }} />
          <h3 className="text-sm font-semibold uppercase tracking-wider" style={{ color: C.textMuted }}>
            Activity Heatmap — Hour of Day
          </h3>
        </div>
        <div>
          <div className="flex gap-0.5">
            {Array.from({ length: 24 }, (_, h) => {
              const max = Math.max(...data.activity_by_hour, 0.1);
              const intensity = data.activity_by_hour[h] / max;
              return (
                <div key={h} className="flex-1 rounded-sm transition-all duration-500"
                  style={{ height: "36px", minWidth: 0,
                    background: `rgba(129,140,248,${0.05 + intensity * 0.95})`,
                    boxShadow: intensity > 0.5 ? `0 0 8px rgba(129,140,248,${intensity * 0.4})` : "none" }}
                  title={`${h===0?"12a":h<12?`${h}a`:h===12?"12p":`${h-12}p`}: ${data.activity_by_hour[h].toFixed(1)}h`} />
              );
            })}
          </div>
          <div className="flex justify-between mt-2">
            {["12a","3a","6a","9a","12p","3p","6p","9p"].map((l) => (
              <span key={l} className="text-xs" style={{ color: C.textDim }}>{l}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
