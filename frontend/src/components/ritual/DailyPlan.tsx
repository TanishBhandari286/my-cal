"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Share2 } from "lucide-react";

import { getBacklog, getDayTasks, getTasks, saveJournal, updateTask } from "../../lib/api";
import { fmtClock, fmtDuration, todayIST } from "../../lib/planner";
import { useToast } from "../Toaster";
import DayTaskList from "../planner/DayTaskList";
import DayTimeline from "../planner/DayTimeline";
import { useDayData } from "../planner/useDayData";
import JournalEditor, { Section, sectionsToText } from "./JournalEditor";
import PlanAssistant from "./PlanAssistant";
import { BackButton, FooterLinks, RitualTopBar, StepButton, StepTitle } from "./parts";
import type { Task } from "../../types";

const hours = (min?: number | null) =>
  !min ? "" : min >= 60 ? ` · ${+(min / 60).toFixed(1)} hr` : ` · ${min} min`;

export default function DailyPlan() {
  const router = useRouter();
  const { toast } = useToast();
  const today = todayIST();
  const [step, setStep] = useState<1 | 2>(1);
  const [overdue, setOverdue] = useState<Task[]>([]);
  const [backlog, setBacklog] = useState<Task[]>([]);
  const [version, setVersion] = useState(0);
  const [sections, setSections] = useState<Section[]>([]);
  const day = useDayData(today);

  const loadSources = useCallback(async () => {
    try {
      const [t, b] = await Promise.all([getTasks("today"), getBacklog()]);
      setOverdue(t.filter((x) => x.due_date && x.due_date < today));
      setBacklog(b);
    } catch {
      toast("Failed to load tasks", "error");
    }
  }, [today, toast]);

  useEffect(() => {
    loadSources();
  }, [loadSources]);

  const pull = async (t: Task) => {
    try {
      await updateTask(t.id, { due_date: today });
      await Promise.all([loadSources(), day.load()]);
    } catch {
      toast("Failed to add task to today", "error");
    }
  };

  const buildTemplate = async (): Promise<Section[]> => {
    const tasks = (await getDayTasks(today)).filter((t) => !t.completed_at);
    return [
      { heading: "Planned for today", items: tasks.length ? tasks.map((t) => `${t.title}${hours(t.estimate_minutes)}`) : [""] },
      { heading: "Obstacles in my way", items: [""] },
    ];
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(sectionsToText(sections));
      toast("Daily plan copied to clipboard", "success");
    } catch {
      toast("Couldn't copy to the clipboard", "error");
    }
  };

  const finish = async () => {
    try {
      await saveJournal("daily_plan", today, { completed: true });
      router.push("/today");
    } catch {
      toast("Failed to finish the plan", "error");
    }
  };

  return (
    <div className="flex flex-col h-full relative" style={{ background: "var(--bg-base)" }}>
      <RitualTopBar label="Today" />

      {step === 1 ? (
        <div className="flex-1 min-h-0 flex">
          <div className="w-[320px] flex-shrink-0 px-6 pt-4 overflow-y-auto">
            <StepTitle title="Plan your day" subtitle="Pull tasks into today." />

            <Source title="Overdue" tasks={overdue} onPull={pull} empty="Nothing overdue." />
            <Source title="Backlog" tasks={backlog} onPull={pull} empty="Your backlog is empty." />

            <div className="flex gap-2 mt-8 pb-10">
              <BackButton onClick={() => router.push("/today")} />
              <StepButton wide onClick={() => setStep(2)}>
                Next
              </StepButton>
            </div>
          </div>

          <div className="flex-1 min-w-0 overflow-y-auto px-6 pt-4 pb-16">
            <div className="max-w-[640px]">
              <PlanAssistant date={today} onApplied={() => Promise.all([day.load(), loadSources()])} />
              <DayTaskList date={today} day={day} large={false} title="Today" subtitle="The plan for today" />
            </div>
          </div>

          <aside
            className="hidden xl:flex flex-col w-[300px] flex-shrink-0"
            style={{ background: "var(--bg-surface)", borderLeft: "1px solid var(--border-subtle)" }}
          >
            <div className="h-14 flex items-center px-4 text-sm font-semibold text-text-secondary flex-shrink-0">Schedule</div>
            <DayTimeline date={today} blocks={[...day.eventBlocks, ...day.taskBlocks]} />
          </aside>
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto relative">
          <div className="max-w-[1040px] mx-auto px-6 pt-4 pb-24 flex gap-10">
            <div className="flex-1 min-w-0 max-w-[624px]">
              <StepTitle title="Daily plan" subtitle="Document and share your plan for today." />
              <div className="mt-6">
                <JournalEditor kind="daily_plan" periodStart={today} buildTemplate={buildTemplate} version={version} onChange={setSections} />
              </div>
              <div className="flex gap-2 mt-5">
                <BackButton onClick={() => setStep(1)} />
                <StepButton onClick={share}>
                  <Share2 size={14} /> Share
                </StepButton>
                <StepButton onClick={finish}>Get started</StepButton>
              </div>
            </div>

            <div className="w-[300px] flex-shrink-0 space-y-2 pt-1">
              {day.open.map((t) => (
                <div key={t.id} className="rounded-[3px] px-3 py-2.5" style={{ background: "var(--bg-elevated)" }}>
                  <div className="flex items-center justify-between text-[11px] text-text-dim">
                    <span>{day.starts.get(t.id) !== undefined ? fmtClock(day.starts.get(t.id)!) : ""}</span>
                    {t.estimate_minutes ? <span className="font-semibold">{fmtDuration(t.estimate_minutes)}</span> : null}
                  </div>
                  <p className="text-sm font-medium text-text-primary mt-0.5">{t.title}</p>
                </div>
              ))}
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

function Source({
  title, tasks, onPull, empty,
}: { title: string; tasks: Task[]; onPull: (t: Task) => void; empty: string }) {
  return (
    <div className="mt-6">
      <p className="text-[11px] font-bold uppercase tracking-wider text-text-dim mb-1.5">
        {title} · {tasks.length}
      </p>
      {tasks.length === 0 ? (
        <p className="text-sm text-text-muted">{empty}</p>
      ) : (
        <div className="space-y-[2px]">
          {tasks.map((t) => (
            <div key={t.id} className="flex items-center gap-2 px-2.5 h-9 rounded-[3px]" style={{ background: "var(--bg-elevated)" }}>
              <button
                onClick={() => onPull(t)}
                aria-label={`Add ${t.title} to today`}
                className="w-5 h-5 rounded flex items-center justify-center text-accent-blue hover:bg-bg-panel flex-shrink-0"
                style={{ background: "rgba(74,158,255,0.12)" }}
              >
                <Plus size={13} />
              </button>
              <span className="flex-1 min-w-0 truncate text-sm text-text-primary">{t.title}</span>
              {t.estimate_minutes ? (
                <span className="text-[11px] font-semibold text-text-secondary">{fmtDuration(t.estimate_minutes)}</span>
              ) : null}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
