"use client";

import { useState } from "react";
import { X, Trash2 } from "lucide-react";

import { createContact, updateContact, deleteContact } from "../../lib/api";
import { useToast } from "../Toaster";
import type { Contact } from "../../types";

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
    try {
      await deleteContact(contact.id);
      toast("Contact deleted", "success");
      onSaved();
    } catch {
      toast("Failed to delete", "error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="bg-bg-surface border border-border rounded-xl w-full max-w-md p-6 animate-fade-in">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-semibold text-text-primary">
            {isEdit ? "Edit Contact" : "New Contact"}
          </h2>
          <button onClick={onClose} className="text-text-muted hover:text-text-primary">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-text-muted mb-1">Name *</label>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-bg-base border border-border rounded-md px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent-blue"
              placeholder="Full name"
            />
          </div>
          <div>
            <label className="block text-sm text-text-muted mb-1">Email *</label>
            <input
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              type="email"
              className="w-full bg-bg-base border border-border rounded-md px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent-blue"
              placeholder="email@example.com"
            />
          </div>
          <div>
            <label className="block text-sm text-text-muted mb-1">Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full bg-bg-base border border-border rounded-md px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent-blue"
              placeholder="+91 98765 43210"
            />
          </div>
        </div>

        <div className="flex items-center justify-between mt-6">
          <div>
            {isEdit && (
              <button
                onClick={handleDelete}
                className="flex items-center gap-1.5 px-3 py-1.5 text-accent-red hover:bg-accent-red/10 rounded-md text-sm transition-colors"
              >
                <Trash2 size={16} />
                Delete
              </button>
            )}
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onClose}
              className="px-4 py-1.5 text-sm text-text-muted hover:text-text-primary transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !name || !email}
              className="px-5 py-1.5 bg-accent-blue text-bg-base rounded-md text-sm font-medium hover:opacity-90 disabled:opacity-50 transition-opacity"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
