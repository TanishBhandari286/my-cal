"use client";

import { useEffect, useRef, useState, FormEvent, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Trash2, ExternalLink, Sparkles, Waves, Check, RefreshCw, CalendarCheck2, ImageUp, type LucideIcon } from "lucide-react";
import {
  getApiKeyStatus, setApiKey, deleteApiKey, type ApiKeyStatus, type AIProvider,
  getGoogleCalendarStatus, syncGoogleCalendarNow, type GoogleCalendarStatus,
  getBannerStatus, uploadBanner, deleteBanner, type BannerStatus,
} from "../../../lib/api";
import { useToast } from "../../../components/Toaster";

const MAX_BANNER_BYTES = 200 * 1024;

function BannerSettingsCard() {
  const { toast } = useToast();
  const [status, setStatus] = useState<BannerStatus | null>(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const load = async () => {
    try {
      setStatus(await getBannerStatus());
    } catch {}
  };

  useEffect(() => {
    load();
  }, []);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast("Banner must be a JPEG, PNG, or WEBP image", "error");
      return;
    }
    if (file.size > MAX_BANNER_BYTES) {
      toast(`Banner must be under ${MAX_BANNER_BYTES / 1024}KB`, "error");
      return;
    }

    setUploading(true);
    try {
      const result = await uploadBanner(file);
      setStatus(result);
      toast("Banner updated", "success");
    } catch (err: any) {
      toast(err?.response?.data?.detail || "Could not upload banner", "error");
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = async () => {
    setRemoving(true);
    try {
      await deleteBanner();
      toast("Banner reset to default", "success");
      await load();
    } catch {
      toast("Could not remove banner", "error");
    } finally {
      setRemoving(false);
    }
  };

  if (!status) return null;

  return (
    <div
      className="rounded-2xl p-6 mb-6"
      style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <p className="text-sm font-semibold text-text-primary">Email banner</p>
          <p className="text-xs text-text-dim">Shown at the top of every event email your contacts receive</p>
        </div>
      </div>

      <img
        src={status.url}
        alt="Email banner preview"
        className="w-full rounded-xl mb-4"
        style={{ border: "1px solid var(--border-subtle)" }}
      />

      <div className="flex items-center gap-3 flex-wrap">
        <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleFile} className="hidden" />
        <button
          onClick={() => inputRef.current?.click()}
          disabled={uploading}
          className="flex items-center gap-2 text-sm px-4 py-2.5 rounded-xl transition-colors disabled:opacity-50"
          style={{ color: "var(--text-secondary)", border: "1px solid var(--border-subtle)" }}
        >
          {uploading ? <Loader2 size={14} className="animate-spin" /> : <ImageUp size={14} />}
          {status.has_custom_banner ? "Replace banner" : "Upload banner"}
        </button>

        {status.has_custom_banner && (
          <button
            onClick={handleRemove}
            disabled={removing}
            className="flex items-center gap-2 text-sm px-4 py-2.5 rounded-xl transition-colors disabled:opacity-50"
            style={{ color: "var(--accent-red)", border: "1px solid rgba(244,63,94,0.25)" }}
          >
            {removing ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
            Reset to default
          </button>
        )}
      </div>
      <p className="text-xs text-text-dim mt-3">
        JPEG, PNG, or WEBP · under {MAX_BANNER_BYTES / 1024}KB · ideal size around 1600×400px (4:1) — it renders full-width at the top of the email
      </p>
    </div>
  );
}

function GoogleCalendarCard() {
  const { toast } = useToast();
  const [status, setStatus] = useState<GoogleCalendarStatus | null>(null);
  const [syncing, setSyncing] = useState(false);

  const load = async () => {
    try {
      setStatus(await getGoogleCalendarStatus());
    } catch {}
  };

  useEffect(() => {
    load();
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const result = await syncGoogleCalendarNow();
      toast(`Synced — ${result.pushed} pushed, ${result.pulled} pulled`, "success");
      await load();
    } catch {
      toast("Sync failed", "error");
    } finally {
      setSyncing(false);
    }
  };

  if (!status) return null;

  return (
    <div
      className="rounded-2xl p-6 mb-6"
      style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: "rgba(66,133,244,0.15)", border: "1px solid rgba(66,133,244,0.35)" }}
          >
            <CalendarCheck2 size={18} style={{ color: "#4285F4" }} />
          </div>
          <div>
            <p className="text-sm font-semibold text-text-primary">Google Calendar</p>
            <p className="text-xs text-text-dim">
              {status.connected
                ? status.last_synced_at
                  ? `Last synced ${new Date(status.last_synced_at).toLocaleString()}`
                  : "Connected — sync pending"
                : "Not connected"}
            </p>
          </div>
        </div>

        {status.connected && (
          <button
            onClick={handleSync}
            disabled={syncing}
            className="flex items-center gap-2 text-sm px-4 py-2 rounded-xl transition-colors disabled:opacity-50"
            style={{ color: "var(--text-secondary)", border: "1px solid var(--border-subtle)" }}
          >
            <RefreshCw size={14} className={syncing ? "animate-spin" : ""} />
            Sync now
          </button>
        )}
      </div>
    </div>
  );
}

const PROVIDERS: Record<AIProvider, {
  label: string;
  color: string;
  icon: LucideIcon;
  keysUrl: string;
  placeholder: string;
}> = {
  openai: {
    label: "OpenAI",
    color: "#10A37F",
    icon: Sparkles,
    keysUrl: "https://platform.openai.com/api-keys",
    placeholder: "sk-...",
  },
  deepseek: {
    label: "DeepSeek",
    color: "#4D6BFE",
    icon: Waves,
    keysUrl: "https://platform.deepseek.com/api_keys",
    placeholder: "sk-...",
  },
};

function ProviderBadge({
  provider, selected, onClick,
}: {
  provider: AIProvider;
  selected: boolean;
  onClick: () => void;
}) {
  const { label, color, icon: Icon } = PROVIDERS[provider];
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative flex-1 flex flex-col items-center gap-2 px-4 py-4 rounded-xl transition-all"
      style={{
        background: selected ? `${color}14` : "rgba(255,255,255,0.02)",
        border: `1px solid ${selected ? color : "var(--border-subtle)"}`,
      }}
    >
      {selected && (
        <div
          className="absolute top-2 right-2 w-4 h-4 rounded-full flex items-center justify-center"
          style={{ background: color }}
        >
          <Check size={10} className="text-white" strokeWidth={3} />
        </div>
      )}
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center"
        style={{ background: `${color}22`, border: `1px solid ${color}55` }}
      >
        <Icon size={18} className="text-white" />
      </div>
      <span className="text-sm font-semibold" style={{ color: selected ? color : "var(--text-secondary)" }}>
        {label}
      </span>
    </button>
  );
}

function ApiKeySettings() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isOnboarding = searchParams.get("onboarding") === "1";
  const { toast } = useToast();

  const [status, setStatus] = useState<ApiKeyStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [provider, setProvider] = useState<AIProvider>("openai");
  const [key, setKey] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    try {
      const result = await getApiKeyStatus();
      setStatus(result);
      setProvider(result.provider);
    } catch {
      toast("Failed to load API key status", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const result = await setApiKey(key.trim(), provider);
      setStatus(result);
      setKey("");
      toast(`${PROVIDERS[provider].label} key saved`, "success");
      if (isOnboarding) router.push("/calendar");
    } catch (err: any) {
      toast(err?.response?.data?.detail || "Could not save API key", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await deleteApiKey();
      setStatus({ has_key: false, masked: null, provider: "openai" });
      setProvider("openai");
      toast("API key removed", "success");
    } catch {
      toast("Could not remove API key", "error");
    } finally {
      setDeleting(false);
    }
  };

  const active = status?.has_key ? PROVIDERS[status.provider] : null;

  return (
    <div className="min-h-screen px-6 py-8 max-w-2xl mx-auto" style={{ background: "#000" }}>
      <div className="mb-8">
        <h1 className="font-display text-2xl font-bold text-text-primary mb-1">
          {isOnboarding ? "Add your AI API key" : "AI Provider"}
        </h1>
        <p className="text-sm text-text-muted">
          {isOnboarding
            ? "The AI assistant, natural-language event parsing, and weekly AI recap all run on your own key."
            : "Choose a provider and add your own key for the AI assistant and weekly recap."}
        </p>
      </div>

      <GoogleCalendarCard />
      <BannerSettingsCard />

      <div
        className="rounded-2xl p-6"
        style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
      >
        {loading ? (
          <div className="flex justify-center py-6">
            <Loader2 size={18} className="animate-spin" style={{ color: "var(--text-dim)" }} />
          </div>
        ) : status?.has_key && active ? (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: `${active.color}22`, border: `1px solid ${active.color}55` }}
              >
                <active.icon size={18} className="text-white" />
              </div>
              <div>
                <p className="text-sm font-semibold text-text-primary">{active.label}</p>
                <p className="text-xs text-text-dim">Active provider</p>
              </div>
            </div>

            <div
              className="flex items-center justify-between px-4 py-3 rounded-xl"
              style={{ background: "rgba(52,211,153,0.08)", border: "1px solid rgba(52,211,153,0.25)" }}
            >
              <span className="text-sm font-mono text-text-primary">{status.masked}</span>
              <span className="text-xs font-semibold" style={{ color: "var(--accent-green, #34d399)" }}>Active</span>
            </div>
            <button
              onClick={handleDelete}
              disabled={deleting}
              className="flex items-center gap-2 text-sm px-4 py-2.5 rounded-xl transition-colors disabled:opacity-50"
              style={{ color: "var(--accent-red)", border: "1px solid rgba(244,63,94,0.25)" }}
            >
              {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
              Remove key
            </button>
            <p className="text-xs text-text-dim">
              Want to switch providers? Remove this key first, then add the other one.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSave} className="space-y-5">
            <div>
              <p className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">Provider</p>
              <div className="flex gap-3">
                <ProviderBadge provider="openai" selected={provider === "openai"} onClick={() => setProvider("openai")} />
                <ProviderBadge provider="deepseek" selected={provider === "deepseek"} onClick={() => setProvider("deepseek")} />
              </div>
            </div>

            <input
              type="password"
              value={key}
              onChange={(e) => setKey(e.target.value)}
              placeholder={PROVIDERS[provider].placeholder}
              autoFocus
              disabled={saving}
              className="input-glass w-full px-4 py-3 text-sm font-mono disabled:opacity-50"
            />
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={saving || !key.trim()}
                className="btn-primary flex-1 py-3 text-sm flex items-center justify-center gap-2"
              >
                {saving ? <><Loader2 size={16} className="animate-spin" /> Saving...</> : `Save ${PROVIDERS[provider].label} key`}
              </button>
              {isOnboarding && (
                <button
                  type="button"
                  onClick={() => router.push("/calendar")}
                  className="px-4 py-3 text-sm text-text-dim hover:text-text-muted transition-colors"
                >
                  Skip for now
                </button>
              )}
            </div>

            <a
              href={PROVIDERS[provider].keysUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-xs hover:underline"
              style={{ color: "var(--text-dim)" }}
            >
              Get a {PROVIDERS[provider].label} API key <ExternalLink size={12} />
            </a>
          </form>
        )}
      </div>
    </div>
  );
}

export default function ApiKeyPage() {
  return (
    <Suspense fallback={null}>
      <ApiKeySettings />
    </Suspense>
  );
}
