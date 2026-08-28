"use client";

import { useState } from "react";
import { X, Trash2, Loader2 } from "lucide-react";

import { createContact, updateContact, deleteContact } from "../../lib/api";
import { useToast } from "../Toaster";
import type { Contact } from "../../types";

const MONO = "'JetBrains Mono', 'Fira Code', monospace";

function FieldLabel({ children, required }: { children: React.ReactNode; required?: boolean }) {
  return (
    <label
      className="block mb-1.5"
      style={{ fontFamily: MONO, fontSize: 10, letterSpacing: 0.6, textTransform: "uppercase", color: "var(--text-dim)" }}
    >
      {children}
      {required && <span style={{ color: "#818cf8" }}> *</span>}
    </label>
  );
}

interface Props {
  contact?: Contact;
  onClose: () => void;
  onSaved: () => void;
}

export default function ContactModal({ contact, onClose, onSaved }: Props) {
  const isEdit = !!contact;
  const { toast } = useToast();

  const [name, setName] = useState(contact?.name || "");
  const [email, setEmail] = useState(contact?.email || "");
  const [phone, setPhone] = useState(contact?.phone || "");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const handleSave = async () => {
    if (!name || !email) return;
    setSaving(true);
    try {
      if (isEdit) {
        await updateContact(contact!.id, { name, email, phone: phone || undefined });
        toast("Contact updated", "success");
      } else {
        await createContact({ name, email, phone: phone || undefined });
        toast("Contact created", "success");
      }
      onSaved();
    } catch {
      toast("Failed to save contact", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!contact || !confirm("Delete this contact?")) return;
    setDeleting(true);
    try {
      await deleteContact(contact.id);
      toast("Contact deleted", "success");
      onSaved();
    } catch {
      toast("Failed to delete", "error");
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div
        className="w-full max-w-md p-6 animate-fade-in-scale"
        style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)", borderRadius: 20, boxShadow: "var(--modal)" }}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold" style={{ color: "var(--text-primary)" }}>
            {isEdit ? "Edit Contact" : "New Contact"}
          </h2>
          <button onClick={onClose} style={{ color: "var(--text-dim)" }} className="hover:opacity-70 transition-opacity">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <FieldLabel required>Name</FieldLabel>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="input-glass w-full px-3.5 py-2.5 text-sm"
              placeholder="Full name"
            />
          </div>
          <div>
            <FieldLabel required>Email</FieldLabel>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              className="input-glass w-full px-3.5 py-2.5 text-sm"
              style={{ fontFamily: MONO }}
              placeholder="email@example.com"
            />
          </div>
          <div>
            <FieldLabel>Phone</FieldLabel>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="input-glass w-full px-3.5 py-2.5 text-sm"
              style={{ fontFamily: MONO }}
              placeholder="+91 98765 43210"
            />
          </div>
        </div>

        <div className="flex items-center justify-between mt-7">
          <div>
            {isEdit && (
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                style={{ color: "#fca5a5", border: "1px solid rgba(248,113,113,0.25)" }}
              >
                {deleting ? <Loader2 size={14} className="animate-spin" /> : <Trash2 size={14} />}
                Delete
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm transition-colors"
              style={{ color: "var(--text-muted)" }}
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !name || !email}
              className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold transition-all hover:-translate-y-px disabled:opacity-40 disabled:hover:translate-y-0"
              style={{ background: "linear-gradient(90deg,#818cf8,#34d399)", color: "#05060a" }}
            >
              {saving && <Loader2 size={14} className="animate-spin" />}
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
