"use client";

import { useEffect, useState } from "react";
import { Search, Plus, Mail, Phone, Users, UserRoundPlus, Pencil, ArrowLeft } from "lucide-react";

import { getContacts } from "../../lib/api";
import { getInitials, avatarColor } from "../../lib/utils";
import TopBar from "../layout/TopBar";
import ContactModal from "./ContactModal";
import type { Contact } from "../../types";

const MONO = "'JetBrains Mono', 'Fira Code', monospace";

function Chip({ label, value, icon: Icon }: { label: string; value: string; icon: React.ElementType }) {
  return (
    <div
      className="flex items-center gap-3 px-4 py-3 rounded-xl"
      style={{ background: "rgba(255,255,255,0.045)", border: "1px solid var(--border)" }}
    >
      <div
        className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
        style={{ background: "rgba(129,140,248,0.12)", border: "1px solid rgba(129,140,248,0.3)" }}
      >
        <Icon size={14} style={{ color: "#a5b4fc" }} />
      </div>
      <div className="min-w-0">
        <p
          className="mb-0.5"
          style={{ fontFamily: MONO, fontSize: 10, letterSpacing: 0.6, textTransform: "uppercase", color: "var(--text-dim)" }}
        >
          {label}
        </p>
        <p className="text-sm truncate" style={{ fontFamily: MONO, color: "var(--text-primary)" }}>
          {value}
        </p>
      </div>
    </div>
  );
}

export default function ContactList() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editContact, setEditContact] = useState<Contact | undefined>();

  const fetchContacts = async () => {
    try {
      setContacts(await getContacts());
    } catch {}
  };

  useEffect(() => {
    fetchContacts();
  }, []);

  const filtered = contacts.filter(
    (c) =>
      c.name.toLowerCase().includes(search.toLowerCase()) ||
      c.email.toLowerCase().includes(search.toLowerCase())
  );

  const selected = contacts.find((c) => c.id === selectedId) || null;

  const handleSaved = () => {
    setModalOpen(false);
    fetchContacts();
  };

  const handleAdd = () => {
    setEditContact(undefined);
    setModalOpen(true);
  };

  const handleEdit = (contact: Contact) => {
    setEditContact(contact);
    setModalOpen(true);
  };

  return (
    <div className="flex h-full flex-col" style={{ background: "var(--bg-base)" }}>
      <TopBar minimal>
        <button
          onClick={handleAdd}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all hover:-translate-y-px"
          style={{ background: "linear-gradient(90deg,#818cf8,#34d399)", color: "#05060a" }}
        >
          <Plus size={15} />
          Add Contact
        </button>
      </TopBar>

      <div className="flex-1 flex overflow-hidden">
        {/* ── List pane — full width on mobile, collapses once a contact is open ── */}
        <div
          className={`${selected ? "hidden md:flex" : "flex"} w-full md:w-80 flex-col flex-shrink-0`}
          style={{ borderRight: "1px solid var(--border-subtle)", background: "var(--bg-surface)" }}
        >
          <div className="p-3" style={{ borderBottom: "1px solid var(--border-subtle)" }}>
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--text-dim)" }} />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="input-glass w-full pl-9 pr-3 py-2.5 text-sm"
                placeholder="Search contacts…"
              />
            </div>
            <p
              className="mt-3 px-0.5"
              style={{ fontFamily: MONO, fontSize: 10, letterSpacing: 0.8, textTransform: "uppercase", color: "var(--text-dim)" }}
            >
              Contacts · {contacts.length}
            </p>
          </div>

          <div className="flex-1 overflow-y-auto">
            {filtered.map((c) => {
              const isSelected = selectedId === c.id;
              return (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className="w-full text-left px-4 py-3 flex items-center gap-3 transition-colors relative"
                  style={{
                    background: isSelected ? "var(--bg-elevated)" : "transparent",
                    borderBottom: "1px solid var(--border-subtle)",
                  }}
                  onMouseEnter={(e) => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = "rgba(255,255,255,0.02)"; }}
                  onMouseLeave={(e) => { if (!isSelected) (e.currentTarget as HTMLElement).style.background = "transparent"; }}
                >
                  {isSelected && (
                    <span className="absolute left-0 top-0 bottom-0 w-0.5" style={{ background: "#818cf8" }} />
                  )}
                  <div
                    className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
                    style={{ background: avatarColor(c.name) }}
                  >
                    {getInitials(c.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium truncate" style={{ color: "var(--text-primary)" }}>{c.name}</p>
                    <p className="text-xs truncate" style={{ fontFamily: MONO, color: "var(--text-dim)" }}>{c.email}</p>
                  </div>
                </button>
              );
            })}

            {filtered.length === 0 && contacts.length > 0 && (
              <p className="px-4 py-8 text-center text-sm" style={{ color: "var(--text-dim)" }}>No contacts match &ldquo;{search}&rdquo;</p>
            )}

            {contacts.length === 0 && (
              <div className="flex flex-col items-center text-center gap-3 px-6 py-12">
                <div
                  className="w-12 h-12 rounded-2xl flex items-center justify-center"
                  style={{ background: "var(--bg-elevated)", border: "1px solid var(--border-subtle)" }}
                >
                  <Users size={20} style={{ color: "var(--text-dim)" }} />
                </div>
                <p className="text-sm" style={{ color: "var(--text-muted)" }}>No contacts yet</p>
              </div>
            )}
          </div>
        </div>

        {/* ── Detail pane — hidden on mobile until a contact is picked ── */}
        <div className={`${selected ? "flex" : "hidden md:flex"} flex-1 flex-col p-4 md:p-8 overflow-y-auto`}>
          {selected ? (
            <div
              className="max-w-md w-full rounded-2xl p-7"
              style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
            >
              <button
                onClick={() => setSelectedId(null)}
                className="md:hidden flex items-center gap-1.5 mb-5 text-sm"
                style={{ color: "var(--text-muted)" }}
              >
                <ArrowLeft size={15} />
                All contacts
              </button>

              <div className="flex items-center gap-4 mb-5">
                <div
                  className="w-16 h-16 rounded-full flex items-center justify-center text-xl font-bold text-white flex-shrink-0"
                  style={{ background: avatarColor(selected.name) }}
                >
                  {getInitials(selected.name)}
                </div>
                <div className="min-w-0">
                  <h2 className="text-xl font-semibold truncate" style={{ color: "var(--text-primary)" }}>{selected.name}</h2>
                  <span
                    className="inline-flex items-center gap-1.5 mt-1.5 px-2.5 py-1 rounded-full"
                    style={{
                      fontFamily: MONO, fontSize: 10, fontWeight: 700, letterSpacing: 1,
                      textTransform: "uppercase", color: "#a5b4fc",
                      background: "rgba(129,140,248,0.12)", border: "1px solid rgba(129,140,248,0.35)",
                    }}
                  >
                    Contact
                  </span>
                </div>
              </div>

              <div className="space-y-2.5 mb-6">
                <Chip label="Email" value={selected.email} icon={Mail} />
                {selected.phone && <Chip label="Phone" value={selected.phone} icon={Phone} />}
              </div>

              <button
                onClick={() => handleEdit(selected)}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all hover:-translate-y-px"
                style={{ background: "linear-gradient(90deg,#818cf8,#34d399)", color: "#05060a" }}
              >
                <Pencil size={14} />
                Edit Contact
              </button>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center h-full gap-4">
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center"
                style={{ background: "var(--bg-surface)", border: "1px solid var(--border-subtle)" }}
              >
                <UserRoundPlus size={26} style={{ color: "var(--text-dim)" }} />
              </div>
              <p className="text-sm" style={{ color: "var(--text-dim)" }}>Select a contact to view details</p>
            </div>
          )}
        </div>
      </div>

      {modalOpen && (
        <ContactModal
          contact={editContact}
          onClose={() => setModalOpen(false)}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
