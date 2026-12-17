"use client";
import { useState } from "react";
import { motion } from "framer-motion";

export default function LoginForm({ configured }: { configured: boolean }) {
  const [pw, setPw] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setErr("");
    const res = await fetch("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ password: pw }) });
    if (res.ok) window.location.href = "/?edit=1";
    else {
      setErr((await res.json()).error || "Inloggen mislukt");
      setBusy(false);
    }
  };
  return (
    <main className="flex min-h-[100svh] items-center justify-center px-6">
      <motion.form
        onSubmit={submit}
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-sm rounded-[28px] border border-pink/30 bg-black/50 p-8 backdrop-blur-xl"
      >
        <div className="text-4xl">🔐</div>
        <h1 className="mt-4 font-serif text-4xl italic text-white">Beheer</h1>
        <p className="mt-1 text-sm text-soft/70">Alleen voor Bram. Log in om alles aan te passen.</p>
        {!configured && (
          <p className="mt-4 rounded-xl bg-amber-500/15 p-3 text-xs text-amber-200">
            Er is nog geen ADMIN_PASSWORD ingesteld. Zet die in je .env.local (lokaal) of bij Environment Variables op Vercel.
          </p>
        )}
        <input
          type="password"
          autoFocus
          value={pw}
          onChange={(e) => setPw(e.target.value)}
          placeholder="Wachtwoord"
          className="mt-6 w-full rounded-xl border border-pink/30 bg-black/40 px-4 py-3 text-white focus:border-pink focus:outline-none"
        />
        {err && <p className="mt-2 text-xs text-red-300">{err}</p>}
        <button disabled={busy} className="mt-4 w-full rounded-xl bg-pink py-3 font-bold text-white hover:bg-hot disabled:opacity-60">
          {busy ? "Even geduld…" : "Inloggen"}
        </button>
        <a href="/" className="mt-4 block text-center text-xs text-soft/50 hover:text-soft">← terug naar de site</a>
      </motion.form>
    </main>
  );
}
