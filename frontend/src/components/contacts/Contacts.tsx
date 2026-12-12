"use client";

import { useCallback, useEffect, useState, FormEvent } from "react";
import axios from "axios";
import { Mail, Pencil, Phone, Plus, Trash2, X } from "lucide-react";

import { createContact, deleteContact, getContacts, updateContact } from "../../lib/api";
import { useToast } from "../Toaster";
import type { Contact } from "../../types";

const ring = "focus:outline-none focus:ring-2 focus:ring-[#f2a93b]/60";

export default function Contacts() {
  const { toast } = useToast();
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setContacts(await getContacts());
    } catch {
      toast("Failed to load contacts", "error");
    } finally {
      setLoading(false);
    }
  }, [toast]);
  useEffect(() => {
    load();
  }, [load]);

  const remove = async (c: Contact) => {
    setConfirmDelete(null);
    setContacts((prev) => prev.filter((x) => x.id !== c.id));
    try {
      await deleteContact(c.id);
      toast(`Removed ${c.name}`, "success");
    } catch {
      toast("Failed to delete contact", "error");
      load();
    }
  };

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-[640px] mx-auto px-6 pt-14 pb-24">
        <h1 className="text-[20px] font-semibold leading-tight text-text-primary">Contacts</h1>
        <p className="text-[14px] font-medium text-text-primary mt-0.5">People the assistant can invite by name.</p>

        <button
          onClick={() => setEditing("new")}
          className="mt-5 w-full flex items-center gap-3 px-3 h-[34px] rounded-[3px] text-[14px] text-text-muted hover:text-text-primary transition-colors"
          style={{ background: "#212123" }}
        >
          <Plus size={16} /> Add contact
        </button>

        {editing === "new" && <ContactForm onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}

        {loading ? (
          <p className="text-sm text-text-muted text-center py-12">Loading…</p>
        ) : contacts.length === 0 && editing !== "new" ? (
          <div className="text-center py-14">
            <p className="text-text-secondary font-medium">No contacts yet</p>
            <p className="text-sm text-text-muted mt-1">Add someone, then tell the assistant “invite Nitish for …”.</p>
          </div>
        ) : (
          <div className="mt-2">
            {contacts.map((c) =>
              editing === c.id ? (
                <ContactForm key={c.id} contact={c} onCancel={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />
              ) : (
                <div key={c.id} className="group flex items-center gap-3 px-3 mt-[2px] rounded-[3px] min-h-[52px] py-2" style={{ background: "#212123" }}>
                  <span className="w-8 h-8 rounded-full flex items-center justify-center text-[13px] font-bold flex-shrink-0" style={{ background: "#2f2f33", color: "#e6e6e6" }}>
                    {c.name.trim().charAt(0).toUpperCase()}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[14px] font-medium text-text-primary truncate">{c.name}</p>
                    <p className="text-[12px] flex items-center gap-3 flex-wrap" style={{ color: "#8a8a94" }}>
                      <span className="flex items-center gap-1"><Mail size={11} /> {c.email}</span>
                      {c.phone && <span className="flex items-center gap-1"><Phone size={11} /> {c.phone}</span>}
                    </p>
                  </div>
                  {confirmDelete === c.id ? (
                    <div className="flex items-center gap-2 text-[13px]">
                      <button onClick={() => remove(c)} className="font-semibold" style={{ color: "var(--accent-red)" }}>Delete</button>
                      <button onClick={() => setConfirmDelete(null)} className="text-text-muted hover:text-text-primary">Cancel</button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                      <button onClick={() => setEditing(c.id)} aria-label={`Edit ${c.name}`} className="p-1.5 rounded text-text-dim hover:text-text-primary"><Pencil size={14} /></button>
                      <button onClick={() => setConfirmDelete(c.id)} aria-label={`Delete ${c.name}`} className="p-1.5 rounded text-text-dim hover:text-accent-red"><Trash2 size={14} /></button>
                    </div>
                  )}
                </div>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function ContactForm({ contact, onCancel, onSaved }: { contact?: Contact; onCancel: () => void; onSaved: () => void }) {
  const { toast } = useToast();
  const [name, setName] = useState(contact?.name ?? "");
  const [email, setEmail] = useState(contact?.email ?? "");
  const [phone, setPhone] = useState(contact?.phone ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      const data = { name: name.trim(), email: email.trim(), phone: phone.trim() || undefined };
      if (contact) await updateContact(contact.id, data);
      else await createContact(data);
      toast(contact ? "Contact updated" : "Contact added", "success");
      onSaved();
    } catch (err) {
      setError(axios.isAxiosError(err) && typeof err.response?.data?.detail === "string" ? err.response.data.detail : "Couldn't save the contact.");
      setSaving(false);
    }
  };

  const input = `w-full h-9 px-3 rounded-[6px] text-[14px] text-text-primary placeholder:text-[#5d5d66] ${ring}`;
  const box = { background: "#131314", border: "1px solid #2a2a2e" } as const;
  return (
    <form onSubmit={submit} className="mt-[2px] rounded-[3px] p-3 space-y-2.5" style={{ background: "#212123" }}>
      <div className="flex items-center justify-between">
        <p className="text-[13px] font-semibold text-text-primary">{contact ? "Edit contact" : "New contact"}</p>
        <button type="button" onClick={onCancel} aria-label="Cancel" className="text-text-dim hover:text-text-primary"><X size={15} /></button>
      </div>
      <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Name" aria-label="Name" autoFocus required className={input} style={box} />
      <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" type="email" required className={input} style={box} />
      <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (optional)" aria-label="Phone" className={input} style={box} />
      {error && <p className="text-[13px]" style={{ color: "var(--accent-red)" }} role="alert">{error}</p>}
      <div className="flex gap-2 pt-1">
        <button type="submit" disabled={saving || !name.trim() || !email.trim()} className="h-8 px-4 rounded-full text-[13px] font-bold disabled:opacity-50 hover:brightness-110 transition" style={{ background: "linear-gradient(180deg,#ffbe4d,#f58a3a)", color: "#1a1208" }}>
          {saving ? "Saving…" : contact ? "Save changes" : "Add contact"}
        </button>
        <button type="button" onClick={onCancel} className="h-8 px-3 rounded-full text-[13px] font-semibold text-text-secondary hover:text-text-primary">Cancel</button>
      </div>
    </form>
  );
}
