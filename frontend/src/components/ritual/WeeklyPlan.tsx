"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import { Share2 } from "lucide-react";

import { getObjectives, getRangeTasks, saveJournal } from "../../lib/api";
import { addDaysStr, fmtHuman, todayIST, weekStartOf } from "../../lib/planner";
import { useToast } from "../Toaster";
import JournalEditor, { Section, sectionsToText } from "./JournalEditor";
import ObjectivesBlock from "./ObjectivesBlock";
import { BackButton, FooterLinks, RitualTopBar, StatCard, StepButton, StepTitle } from "./parts";
import type { Task } from "../../types";

export default function WeeklyPlan() {
  const router = useRouter();
  const { toast } = useToast();
  const thisWeek = weekStartOf(todayIST());
  const nextWeek = addDaysStr(thisWeek, 7);
  const [step, setStep] = useState<1 | 2>(1);
  const [nextTasks, setNextTasks] = useState<Task[]>([]);
  const [version, setVersion] = useState(0);
  const [sections, setSections] = useState<Section[]>([]);

  useEffect(() => {
    getRangeTasks(nextWeek, addDaysStr(nextWeek, 6))
      .then(setNextTasks)
      .catch(() => toast("Failed to load next week", "error"));
  }, [nextWeek, toast]);

  const remaining = nextTasks.filter((t) => !t.completed_at).reduce((s, t) => s + (t.estimate_minutes ?? 30), 0);

  const buildTemplate = async (): Promise<Section[]> => {
    const [objs, lastWeek] = await Promise.all([
      getObjectives(nextWeek),
      getRangeTasks(addDaysStr(thisWeek, -7), addDaysStr(thisWeek, -1)),
    ]);
    const finished = lastWeek.filter((t) => t.completed_at).map((t) => t.title);
    return [
      { heading: "Planned for next week", items: objs.length ? objs.map((o) => o.title) : [""] },
      { heading: "Finished last week", items: finished.length ? finished : [""] },
    ];
  };

  const share = async () => {
    try {
      await navigator.clipboard.writeText(sectionsToText(sections));
      toast("Weekly plan copied to clipboard", "success");
    } catch {
      toast("Couldn't copy to the clipboard", "error");
    }
  };

  const finish = async () => {
    try {
      await saveJournal("weekly_plan", nextWeek, { completed: true });
      router.push("/week");
    } catch {
      toast("Failed to finish the plan", "error");
    }
  };

  return (
    <div className="flex flex-col h-full relative" style={{ background: "var(--bg-base)" }}>
      <RitualTopBar label="Next week" />

      {step === 1 ? (
        <div className="flex-1 min-h-0 overflow-y-auto">
          <div className="max-w-[1100px] mx-auto px-6 pt-4 pb-16 flex gap-10">
            <div className="w-[264px] flex-shrink-0">
              <StepTitle title="Weekly objectives" subtitle="Set your objectives for the week." />
              <div className="mt-6">
                <StatCard title="What remains next week">
                  <p className="text-[22px] font-bold text-text-primary leading-tight">
                    {fmtHuman(remaining)} <span className="text-sm font-medium text-text-muted">left on tasks</span>
                  </p>
                </StatCard>
              </div>
              <div className="flex gap-2 mt-6">
                <BackButton onClick={() => router.push("/week")} />
                <StepButton wide onClick={() => setStep(2)}>
                  Next
                </StepButton>
              </div>
            </div>

            <div className="flex-1 min-w-0 max-w-[700px]">
              <ObjectivesBlock weekStart={nextWeek} heading="Next week" />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto relative">
          <div className="max-w-[1100px] mx-auto px-6 pt-4 pb-24 flex gap-12">
            <div className="flex-1 min-w-0 max-w-[624px]">
              <StepTitle title="Weekly plan" subtitle="Document and share your plan for the week." />
              <div className="mt-6">
                <JournalEditor kind="weekly_plan" periodStart={nextWeek} buildTemplate={buildTemplate} version={version} onChange={setSections} />
              </div>
              <div className="flex gap-2 mt-5">
                <BackButton onClick={() => setStep(1)} />
                <StepButton onClick={share}>
                  <Share2 size={14} /> Share
                </StepButton>
                <StepButton onClick={finish}>Done</StepButton>
              </div>
            </div>

            <div className="w-[300px] flex-shrink-0">
              <h2 className="text-[26px] font-bold leading-tight text-text-primary">Weekly objectives</h2>
              <p className="text-[15px] text-text-muted italic mt-1">
                {format(parseISO(nextWeek), "MMM d")} – {format(parseISO(addDaysStr(nextWeek, 6)), "MMM d")}
              </p>
              <ObjectivesBlock weekStart={nextWeek} editable={false} />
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
