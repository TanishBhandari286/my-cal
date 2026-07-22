"use client";

import { useState, useRef, useEffect } from "react";
import { Zap, Loader2 } from "lucide-react";

interface ParsedEventResult {
  parsed_event: {
    title: string | null;
    start_time: string | null;
    end_time: string | null;
    description: string | null;
    location: string | null;
    mentioned_names: string[];
  };
  contact_ids: string[];
  unresolved_names: string[];
}

interface Props {
  onParsed: (result: ParsedEventResult) => void;
}

export default function QuickAddBar({ onParsed }: Props) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "/" && document.activeElement?.tagName !== "INPUT" && document.activeElement?.tagName !== "TEXTAREA") {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/api/events/parse-natural`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: trimmed }),
      });
      const data: ParsedEventResult = await res.json();
      setText("");
      onParsed(data);
    } catch {
      setText("");
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center px-8">
      <div className="relative w-full max-w-xl">
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Quick add... e.g. 'Call with Nipun Friday 2pm'"
          className="w-full bg-bg-base border border-border rounded-lg pl-4 pr-10 py-2 text-sm text-text-primary placeholder-text-muted focus:outline-none focus:border-accent-blue transition-colors"
        />
        <button
          onClick={handleSubmit}
          disabled={loading}
          className="absolute right-2 top-1/2 -translate-y-1/2 text-text-muted hover:text-accent-blue disabled:opacity-50 transition-colors"
        >
          {loading ? <Loader2 size={16} className="animate-spin" /> : <Zap size={16} />}
        </button>
      </div>
    </div>
  );
}
