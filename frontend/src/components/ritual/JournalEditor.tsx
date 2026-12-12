"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { getJournal, saveJournal } from "../../lib/api";
import type { JournalKind } from "../../types";

export interface Section {
  heading: string;
  items: string[];
}

export function sectionsToText(sections: Section[]): string {
  return sections
    .map((s) => `${s.heading}\n${s.items.filter((i) => i.trim()).map((i) => `- ${i}`).join("\n")}`)
    .join("\n\n")
    .trim();
}

function parse(content: string): Section[] | null {
  try {
    const v = JSON.parse(content);
    if (Array.isArray(v) && v.length && v.every((s) => typeof s?.heading === "string" && Array.isArray(s.items))) {
      return v as Section[];
    }
  } catch {}
  return null;
}

/**
 * Bullet-list ritual document (headings + bullets). Loads the saved entry, or builds a prefilled
 * template the first time; every edit is saved automatically. Bumping `version` rebuilds the template.
 */
export default function JournalEditor({
  kind,
  periodStart,
  buildTemplate,
  version = 0,
  onChange,
}: {
  kind: JournalKind;
  periodStart: string;
  buildTemplate: () => Promise<Section[]>;
  version?: number;
  onChange?: (sections: Section[]) => void;
}) {
  const [sections, setSections] = useState<Section[] | null>(null);
  const loadedRef = useRef(false);
  const focusRef = useRef<string | null>(null);
  const inputs = useRef<Record<string, HTMLInputElement | null>>({});
  const firstVersion = useRef(version);

  useEffect(() => {
    let cancelled = false;
    loadedRef.current = false;
    (async () => {
      let next: Section[] | null = null;
      if (version === firstVersion.current) {
        try {
          next = parse((await getJournal(kind, periodStart)).content);
        } catch {}
      }
      if (!next) next = await buildTemplate();
      if (!cancelled) {
        setSections(next);
        onChange?.(next);
        loadedRef.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
    // buildTemplate is intentionally excluded: it is re-created each render by callers
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, periodStart, version]);

  // autosave (debounced) once the initial content is in place
  useEffect(() => {
    if (!sections || !loadedRef.current) return;
    const id = setTimeout(() => {
      saveJournal(kind, periodStart, { content: JSON.stringify(sections) }).catch(() => {});
    }, 600);
    return () => clearTimeout(id);
  }, [sections, kind, periodStart]);

  useEffect(() => {
    if (focusRef.current) {
      inputs.current[focusRef.current]?.focus();
      focusRef.current = null;
    }
  });

  const update = useCallback(
    (fn: (s: Section[]) => Section[]) =>
      setSections((prev) => {
        if (!prev) return prev;
        const next = fn(prev);
        onChange?.(next);
        return next;
      }),
    [onChange]
  );

  if (!sections) {
    return (
      <div className="rounded-md p-6 h-[280px]" style={{ background: "var(--bg-elevated)" }}>
        <p className="text-sm text-text-muted">Loading…</p>
      </div>
    );
  }

  return (
    <div className="rounded-md px-6 py-5 min-h-[280px]" style={{ background: "var(--bg-elevated)" }}>
      {sections.map((sec, si) => (
        <div key={si} className={si > 0 ? "mt-6" : ""}>
          <h3 className="text-base font-bold text-text-primary">{sec.heading}</h3>
          <ul className="mt-1.5 space-y-0.5">
            {sec.items.map((item, ii) => (
              <li key={ii} className="flex items-center gap-2.5">
                <span className="text-text-primary text-xs">•</span>
                <input
                  ref={(el) => {
                    inputs.current[`${si}-${ii}`] = el;
                  }}
                  value={item}
                  aria-label={`${sec.heading} item ${ii + 1}`}
                  onChange={(e) =>
                    update((all) =>
                      all.map((s, i) => (i === si ? { ...s, items: s.items.map((x, j) => (j === ii ? e.target.value : x)) } : s))
                    )
                  }
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      focusRef.current = `${si}-${ii + 1}`;
                      update((all) =>
                        all.map((s, i) => (i === si ? { ...s, items: [...s.items.slice(0, ii + 1), "", ...s.items.slice(ii + 1)] } : s))
                      );
                    } else if (e.key === "Backspace" && item === "" && sec.items.length > 1) {
                      e.preventDefault();
                      focusRef.current = `${si}-${Math.max(0, ii - 1)}`;
                      update((all) => all.map((s, i) => (i === si ? { ...s, items: s.items.filter((_, j) => j !== ii) } : s)));
                    }
                  }}
                  className="flex-1 bg-transparent text-sm text-text-primary focus:outline-none py-0.5"
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
