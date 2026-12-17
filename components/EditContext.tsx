"use client";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { Content } from "@/lib/types";
import { getPath, setPath } from "@/lib/utils";

interface Ctx {
  content: Content;
  isAdmin: boolean;
  editing: boolean;
  setEditing: (v: boolean) => void;
  storage: "blob" | "local";
  update: (path: string, value: unknown) => void;
  get: <T = unknown>(path: string) => T;
  replaceAll: (c: Content) => void;
  dirty: boolean;
  saving: boolean;
  save: () => Promise<boolean>;
  lastSaved?: string;
  error?: string;
}

const EditCtx = createContext<Ctx | null>(null);

export function EditProvider({
  initial,
  isAdmin,
  storage,
  children,
}: {
  initial: Content;
  isAdmin: boolean;
  storage: "blob" | "local";
  children: React.ReactNode;
}) {
  const [content, setContent] = useState<Content>(initial);
  const [editing, setEditing] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [lastSaved, setLastSaved] = useState<string | undefined>(initial.updatedAt);
  const [error, setError] = useState<string>();
  const ref = useRef(content);
  ref.current = content;

  useEffect(() => {
    if (isAdmin && new URLSearchParams(window.location.search).get("edit") === "1") setEditing(true);
  }, [isAdmin]);

  const update = useCallback((path: string, value: unknown) => {
    setContent((c) => setPath(c, path, value));
    setDirty(true);
  }, []);

  const get = useCallback(<T,>(path: string) => getPath(ref.current, path) as T, []);

  const replaceAll = useCallback((c: Content) => {
    setContent(c);
    setDirty(true);
  }, []);

  const save = useCallback(async () => {
    setSaving(true);
    setError(undefined);
    try {
      const res = await fetch("/api/content", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(ref.current),
      });
      let j: { error?: string; updatedAt?: string } = {};
      try {
        j = await res.json();
      } catch {
        j = { error: `Server gaf fout ${res.status}` };
      }
      if (!res.ok) throw new Error(j.error || `Opslaan mislukt (${res.status})`);
      setLastSaved(j.updatedAt);
      setDirty(false);
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setSaving(false);
    }
  }, []);

  // Ctrl/Cmd + S om op te slaan, en waarschuwen bij weggaan met onopgeslagen wijzigingen
  useEffect(() => {
    if (!isAdmin) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        save();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (dirty) e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [isAdmin, dirty, save]);

  const value = useMemo(
    () => ({
      content,
      isAdmin,
      editing: isAdmin && editing,
      setEditing,
      storage,
      update,
      get,
      replaceAll,
      dirty,
      saving,
      save,
      lastSaved,
      error,
    }),
    [content, isAdmin, editing, storage, update, get, replaceAll, dirty, saving, save, lastSaved, error]
  );
  return <EditCtx.Provider value={value}>{children}</EditCtx.Provider>;
}

export function useEdit() {
  const c = useContext(EditCtx);
  if (!c) throw new Error("useEdit buiten EditProvider");
  return c;
}
