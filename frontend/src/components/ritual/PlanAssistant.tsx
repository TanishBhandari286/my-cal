"use client";

import { useEffect, useState } from "react";
import axios from "axios";
import { Loader2, Sparkles } from "lucide-react";

import { applyPlan, planStatus, suggestPlan, type PlanSuggestion } from "../../lib/api";
import { fmtHuman } from "../../lib/planner";
import { useToast } from "../Toaster";

const VERDICT: Record<PlanSuggestion["verdict"], { label: string; color: string }> = {
  fits: { label: "Fits", color: "var(--accent-green)" },
  tight: { label: "Tight", color: "var(--accent-orange)" },
  overcommitted: { label: "Overcommitted", color: "var(--accent-red)" },
};

/** "Suggest a plan": asks the AI for an order / deferrals, lets the user tick what to apply. */
export default function PlanAssistant({ date, onApplied }: { date: string; onApplied: () => unknown }) {
  const { toast } = useToast();
  const [configured, setConfigured] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [plan, setPlan] = useState<PlanSuggestion | null>(null);
  const [applying, setApplying] = useState(false);

  // what the user ticked
  const [useOrder, setUseOrder] = useState(true);
  const [defer, setDefer] = useState<Set<string>>(new Set());
  const [pull, setPull] = useState<Set<string>>(new Set());
  const [est, setEst] = useState<Set<string>>(new Set());

  useEffect(() => {
    planStatus()
      .then((s) => setConfigured(s.configured))
      .catch(() => setConfigured(false));
  }, []);

  const ask = async () => {
    setLoading(true);
    setError("");
    setPlan(null);
    try {
      const p = await suggestPlan(date);
      setPlan(p);
      setUseOrder(true);
      setDefer(new Set(p.defer.map((i) => i.task_id)));
      setPull(new Set(p.pull.map((i) => i.task_id)));
      setEst(new Set(p.estimates.map((i) => i.task_id)));
    } catch (e) {
      setError(
        axios.isAxiosError(e) && typeof e.response?.data?.detail === "string"
          ? e.response.data.detail
          : "Couldn't get a suggestion. Try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const toggle = (set: Set<string>, setter: (s: Set<string>) => void, id: string) => {
    const next = new Set(set);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setter(next);
  };

  const apply = async () => {
    if (!plan) return;
    setApplying(true);
    try {
      const deferred = plan.defer.filter((i) => defer.has(i.task_id)).map((i) => i.task_id);
      // a deferral the user unticked stays in today's plan, after the suggested order
      const kept = plan.defer.filter((i) => !defer.has(i.task_id)).map((i) => i.task_id);
      const order = useOrder ? [...plan.order.map((i) => i.task_id), ...kept] : [];
      const res = await applyPlan({
        date,
        order,
        defer: deferred,
        pull: plan.pull.filter((i) => pull.has(i.task_id)).map((i) => i.task_id),
        estimates: plan.estimates.filter((i) => est.has(i.task_id)).map((i) => ({ task_id: i.task_id, minutes: i.minutes })),
      });
      toast(res.updated ? `Applied ${res.updated} change${res.updated === 1 ? "" : "s"}` : "Nothing selected", res.updated ? "success" : "info");
      setPlan(null);
      await onApplied();
    } catch {
      toast("Failed to apply the plan", "error");
    } finally {
      setApplying(false);
    }
  };

  const n = plan?.numbers;
  const v = plan ? VERDICT[plan.verdict] : null;

  return (
    <div className="mb-5">
      <div className="flex items-center gap-3">
        <button
          onClick={ask}
          disabled={loading || configured === false}
          className="h-9 px-3.5 rounded-md text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-50"
          style={{ background: "rgba(154,124,245,0.15)", color: "var(--accent-purple)" }}
        >
          {loading ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
          {loading ? "Thinking…" : "Suggest a plan"}
        </button>
        {configured === false && (
          <span className="text-xs text-text-muted">
            Not configured yet. Set LLM_BASE_URL and LLM_API_KEY on the server.
          </span>
        )}
      </div>

      {error && (
        <p className="mt-3 text-sm" style={{ color: "var(--accent-red)" }} role="alert">
          {error}
        </p>
      )}

      {plan && n && v && (
        <div className="mt-3 rounded-md p-4" style={{ background: "var(--bg-elevated)" }}>
          <div className="flex items-center gap-3 flex-wrap">
            <span
              className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded"
              style={{ background: `${v.color}22`, color: v.color }}
            >
              {v.label}
            </span>
            <span className="text-xs text-text-muted">
              {fmtHuman(n.planned_minutes)} planned · {fmtHuman(n.free_minutes)} free between {n.window_start} and {n.window_end}
              {n.busy_minutes ? ` (${fmtHuman(n.busy_minutes)} in events)` : ""}
            </span>
          </div>

          {plan.summary && <p className="mt-3 text-sm text-text-primary leading-relaxed">{plan.summary}</p>}

          {plan.order.length > 0 && (
            <Section
              title="Suggested order"
              right={
                <label className="flex items-center gap-1.5 text-xs text-text-muted cursor-pointer">
                  <input type="checkbox" checked={useOrder} onChange={(e) => setUseOrder(e.target.checked)} /> Apply order
                </label>
              }
            >
              {plan.order.map((i, idx) => (
                <Row key={i.task_id} lead={`${idx + 1}`} title={i.title} reason={i.reason} dim={!useOrder} />
              ))}
            </Section>
          )}

          {plan.defer.length > 0 && (
            <Section title="Move to tomorrow">
              {plan.defer.map((i) => (
                <Row key={i.task_id} title={i.title} reason={i.reason} checked={defer.has(i.task_id)} onToggle={() => toggle(defer, setDefer, i.task_id)} />
              ))}
            </Section>
          )}

          {plan.pull.length > 0 && (
            <Section title="Add from backlog">
              {plan.pull.map((i) => (
                <Row key={i.task_id} title={i.title} reason={i.reason} checked={pull.has(i.task_id)} onToggle={() => toggle(pull, setPull, i.task_id)} />
              ))}
            </Section>
          )}

          {plan.estimates.length > 0 && (
            <Section title="Suggested estimates">
              {plan.estimates.map((i) => (
                <Row key={i.task_id} title={`${i.title} · ${fmtHuman(i.minutes)}`} reason={i.reason} checked={est.has(i.task_id)} onToggle={() => toggle(est, setEst, i.task_id)} />
              ))}
            </Section>
          )}

          {plan.notes.length > 0 && (
            <ul className="mt-4 space-y-1">
              {plan.notes.map((t, i) => (
                <li key={i} className="text-xs text-text-muted">
                  • {t}
                </li>
              ))}
            </ul>
          )}

          <div className="flex gap-2 mt-5">
            <button
              onClick={apply}
              disabled={applying}
              className="h-8 px-3.5 rounded text-sm font-semibold disabled:opacity-50"
              style={{ background: "var(--accent-blue)", color: "#08090a" }}
            >
              {applying ? "Applying…" : "Apply selected"}
            </button>
            <button
              onClick={() => setPlan(null)}
              className="h-8 px-3.5 rounded text-sm font-medium text-text-secondary hover:text-text-primary transition-colors"
              style={{ border: "1px solid var(--border)" }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Section({ title, right, children }: { title: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <div className="flex items-center justify-between mb-1">
        <p className="text-[11px] font-bold uppercase tracking-wider text-text-dim">{title}</p>
        {right}
      </div>
      <div className="space-y-0.5">{children}</div>
    </div>
  );
}

function Row({
  lead, title, reason, checked, onToggle, dim,
}: {
  lead?: string;
  title: string;
  reason: string;
  checked?: boolean;
  onToggle?: () => void;
  dim?: boolean;
}) {
  return (
    <div className="flex items-start gap-2.5 py-1.5" style={{ opacity: dim ? 0.5 : 1 }}>
      {onToggle ? (
        <input type="checkbox" checked={!!checked} onChange={onToggle} className="mt-1" aria-label={`Apply: ${title}`} />
      ) : (
        <span className="w-4 text-xs text-text-dim text-right mt-0.5">{lead}</span>
      )}
      <div className="min-w-0">
        <p className="text-sm font-medium text-text-primary">{title}</p>
        {reason && <p className="text-xs text-text-muted mt-0.5">{reason}</p>}
      </div>
    </div>
  );
}
