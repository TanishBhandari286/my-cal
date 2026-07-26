"use client";

import { useEffect, useState } from "react";
import { Search, Plus, Mail, Phone } from "lucide-react";

import { getContacts } from "../../lib/api";
import { getInitials } from "../../lib/utils";
import TopBar from "../layout/TopBar";
import ContactModal from "./ContactModal";
import type { Contact } from "../../types";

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
    <div className="flex h-screen flex-col">
      <TopBar>
        <button
          onClick={handleAdd}
          className="flex items-center gap-2 px-4 py-1.5 bg-accent-blue text-bg-base rounded-md text-sm font-medium hover:opacity-90 transition-opacity"
        >
          <Plus size={16} />
          Add Contact
        </button>
      </TopBar>

      <div className="flex-1 flex overflow-hidden">
        <div className="w-80 border-r border-border flex flex-col">
          <div className="p-3">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-bg-base border border-border rounded-md pl-9 pr-3 py-2 text-sm text-text-primary focus:outline-none focus:border-accent-blue"
                placeholder="Search contacts..."
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {filtered.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`w-full text-left px-4 py-3 border-b border-border hover:bg-bg-elevated transition-colors ${
                  selectedId === c.id ? "bg-bg-elevated" : ""
                }`}
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-bg-elevated flex items-center justify-center text-accent-purple text-sm font-semibold flex-shrink-0">
                    {getInitials(c.name)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-text-primary truncate">{c.name}</p>
                    <p className="text-xs text-text-muted truncate">{c.email}</p>
                  </div>
                </div>
              </button>
            ))}
            {filtered.length === 0 && (
              <p className="px-4 py-8 text-center text-sm text-text-muted">No contacts found</p>
            )}
          </div>
        </div>

        <div className="flex-1 p-8 overflow-y-auto">
          {selected ? (
            <div className="max-w-md">
              <div className="flex items-center gap-4 mb-6">
                <div className="w-16 h-16 rounded-full bg-bg-elevated flex items-center justify-center text-accent-purple text-xl font-bold">
                  {getInitials(selected.name)}
                </div>
                <div>
                  <h2 className="text-xl font-semibold text-text-primary">{selected.name}</h2>
                  <p className="text-sm text-text-muted">Contact</p>
                </div>
              </div>

              <div className="space-y-3 mb-6">
                <div className="flex items-center gap-3 text-sm text-text-secondary">
                  <Mail size={16} className="text-text-muted" />
                  {selected.email}
                </div>
                {selected.phone && (
                  <div className="flex items-center gap-3 text-sm text-text-secondary">
                    <Phone size={16} className="text-text-muted" />
                    {selected.phone}
                  </div>
                )}
              </div>

              <button
                onClick={() => handleEdit(selected)}
                className="px-4 py-2 bg-accent-blue/10 border border-accent-blue/30 text-accent-blue rounded-md text-sm font-medium hover:bg-accent-blue/20 transition-colors"
              >
                Edit Contact
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-center h-full">
              <p className="text-text-muted text-sm">Select a contact to view details</p>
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
