"use client";
import { useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import type { Content } from "@/lib/types";
import { EditProvider, useEdit } from "./EditContext";
import { MusicProvider, MusicPlayer } from "./Music";
import { LightboxProvider } from "./Lightbox";
import { HeartBursts, ScrollProgress, Aurora } from "./Effects";
import Gate from "./Gate";
import Hero from "./Hero";
import Wrapped from "./Wrapped";
import Timeline from "./Timeline";
import Rave from "./Rave";
import { Quotes, Reasons } from "./Cards";
import { Statement, Distance, Gallery, Secret, Roses } from "./Scenes";
import Letter from "./Letter";
import Finale from "./Finale";
import AdminBar from "./AdminBar";

function Inner() {
  const { editing } = useEdit();
  const [opened, setOpened] = useState(false);
  // Geen afbeeldingen of tekst wegslepen, en geen rechtermuisknop-menu op foto's
  useEffect(() => {
    const noDrag = (e: DragEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest?.("[contenteditable='true'], input, textarea")) e.preventDefault();
    };
    const noMenu = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (t.tagName === "IMG" || t.tagName === "VIDEO" || t.tagName === "CANVAS") e.preventDefault();
    };
    document.addEventListener("dragstart", noDrag);
    document.addEventListener("contextmenu", noMenu);
    return () => {
      document.removeEventListener("dragstart", noDrag);
      document.removeEventListener("contextmenu", noMenu);
    };
  }, []);
  return (
    <>
      <AnimatePresence>{!opened && <Gate onOpen={() => setOpened(true)} />}</AnimatePresence>
      {(opened || editing) && (
        <main className="relative overflow-x-clip">
          <Aurora />
          <ScrollProgress />
          <Hero />
          <Wrapped />
          <Statement />
          <Distance />
          <Timeline />
          <Gallery />
          <Secret />
          <Rave />
          <Quotes />
          <Roses />
          <Reasons />
          <Letter />
          <Finale />
        </main>
      )}
      {opened && <MusicPlayer />}
      <HeartBursts />
      <AdminBar />
    </>
  );
}

export default function Experience({ initial, isAdmin, storage }: { initial: Content; isAdmin: boolean; storage: "blob" | "local" }) {
  return (
    <EditProvider initial={initial} isAdmin={isAdmin} storage={storage}>
      <MusicProvider>
        <LightboxProvider>
          <Inner />
        </LightboxProvider>
      </MusicProvider>
    </EditProvider>
  );
}
