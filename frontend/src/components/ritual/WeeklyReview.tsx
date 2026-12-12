"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import { Share2 } from "lucide-react";

import { getRangeTasks, saveJournal } from "../../lib/api";
import { fmtDuration, todayIST, weekDays, weekStartOf } from "../../lib/planner";
import { useToast } from "../Toaster";
import { DailyBars, Donut } from "./charts";
import JournalEditor, { Section, sectionsToText } from "./JournalEditor";
import ObjectivesBlock from "./ObjectivesBlock";
import { BackButton, FooterLinks, RitualTopBar, StepButton, StepTitle } from "./parts";
import type { Task } from "../../types";

const mins = (t: Task) => t.estimate_minutes ?? 30;

export default function WeeklyReview() {
  const router = useRouter();
  const { toast } = useToast();
  const today = todayIST();
  const weekStart = weekStartOf(today);
  const days = useMemo(() => weekDays(weekStart), [weekStart]);
  const [step, setStep] = useState<1 | 2>(1);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [version, setVersion] = useState(0);
  const [sections, setSections] = useState<Section[]>([]);

  useEffect(() => {
    getRangeTasks(days[0], days[6])
      .then(setTasks)
      .catch(() => toast("Failed to load the week", "error"));
  }, [days, toast]);

  const done = tasks.filter((t) => t.completed_at);
  const perDay = days.map((d) => ({
    date: d,
    minutes: done.filter((t) => t.due_date === d).reduce((s, t) => s + mins(t), 0),
  }));
  const byChannel = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of done) m.set(t.tag ? `#${t.tag}` : "no channel", (m.get(t.tag ? `#${t.tag}` : "no channel") ?? 0) + mins(t));
    return [...m.entries()].map(([label, minutes]) => ({ label, minutes })).sort((a, b) => b.minutes - a.minutes);
  }, [done]);

  const buildTemplate = async (): Promise<Section[]> => {
    const t = (await getRangeTasks(days[0], days[6])).filter((x) => x.completed_at);
    return [{ heading: "Finished this week", items: t.length ? t.map((x) => x.title) : [""] }];
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(sectionsToText(sections));
      toast("Weekly review copied to clipboard", "success");
    } catch {
      toast("Couldn't copy to the clipboard", "error");
    }
  };

  const finish = async () => {
    try {
      await saveJournal("weekly_review", weekStart, { completed: true });
      router.push("/week");
    } catch {
      toast("Failed to finish the review", "error");
    }
  };

  return (
    <div className="flex flex-col h-full relative" style={{ background: "var(--bg-base)" }}>
      <RitualTopBar label="This week" />

      {step === 1 ? (
        <div className="flex-1 min-h-0 flex">
          <div className="w-[320px] flex-shrink-0 px-6 pt-4 overflow-y-auto">
            <StepTitle title="What got done" subtitle="How you spent your time this week in total" />

            <h2 className="text-lg font-bold text-text-primary mt-8 mb-3">Daily productivity</h2>
            <DailyBars days={perDay} />

            <h2 className="text-lg font-bold text-text-primary mt-8 mb-3">How you spent your time</h2>
            <Donut slices={byChannel} />

            <div className="flex gap-2 mt-8 pb-10">
              <BackButton onClick={() => router.push("/week")} />
              <StepButton wide onClick={() => setStep(2)}>
                Next
              </StepButton>
            </div>
          </div>

          <div className="flex-1 min-w-0 overflow-x-auto overflow-y-hidden pr-5 pb-4">
            <div className="flex gap-4 h-full">
              {days.map((d) => {
                const col = tasks.filter((t) => t.due_date === d);
                return (
                  <section key={d} className="w-[252px] flex-shrink-0 flex flex-col min-h-0">
                    <header className="px-1 pt-4">
                      <h3 className="text-lg font-bold text-text-primary leading-tight">{format(parseISO(d), "EEEE")}</h3>
                      <p className="text-sm text-text-muted italic">{format(parseISO(d), "MMMM d")}</p>
                    </header>
                    <div className="flex-1 overflow-y-auto mt-3 space-y-2 pb-4">
                      {col.length === 0 ? (
                        <p className="text-xs text-text-dim px-1">No tasks</p>
                      ) : (
                        col.map((t) => (
                          <article key={t.id} className="rounded-[3px] px-3 py-2.5" style={{ background: "var(--bg-elevated)" }}>
                            <div className="flex items-start justify-between gap-2">
                              <p
                                className="text-sm font-medium leading-snug"
                                style={{
                                  color: t.completed_at ? "var(--text-dim)" : "var(--text-primary)",
                                  textDecoration: t.completed_at ? "line-through" : "none",
                                }}
                              >
                                {t.title}
                              </p>
                              {t.estimate_minutes ? (
                                <span className="text-[11px] font-semibold px-1 rounded flex-shrink-0" style={{ background: "var(--bg-panel)", color: "var(--text-secondary)" }}>
                                  {fmtDuration(t.estimate_minutes)}
                                </span>
                              ) : null}
                            </div>
                            {t.tag && (
                              <p className="text-xs text-text-muted mt-1.5 text-right">
                                <span className="font-bold" style={{ color: "var(--accent-orange)" }}>#</span>
                                {t.tag}
                              </p>
                            )}
                          </article>
                        ))
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto relative">
          <div className="max-w-[1100px] mx-auto px-6 pt-4 pb-24 flex gap-12">
            <div className="flex-1 min-w-0 max-w-[624px]">
              <StepTitle title="Weekly review" subtitle="Reflect on how the week went and share your progress." />
              <div className="mt-6">
                <JournalEditor kind="weekly_review" periodStart={weekStart} buildTemplate={buildTemplate} version={version} onChange={setSections} />
              </div>
              <div className="flex gap-2 mt-5">
                <BackButton onClick={() => setStep(1)} />
                <StepButton onClick={share}>
                  <Share2 size={14} /> Share
                </StepButton>
                <StepButton onClick={finish}>Wrap up</StepButton>
              </div>
            </div>

            <div className="w-[300px] flex-shrink-0">
              <h2 className="text-[26px] font-bold leading-tight text-text-primary">Weekly objectives</h2>
              <p className="text-[15px] text-text-muted italic mt-1">Review your key objectives</p>
              <ObjectivesBlock weekStart={weekStart} editable={false} />
            </div>
          </div>

          <FooterLinks>
            <button onClick={() => setVersion((v) => v + 1)} className="hover:text-text-secondary">
              Refresh
            </button>
          </FooterLinks>
        </div>
      )}
    </div>
  );
}
