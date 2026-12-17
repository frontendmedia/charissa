import { getContent, blobEnabled } from "@/lib/storage";
import { isAdmin } from "@/lib/auth";
import Experience from "@/components/Experience";
import Countdown from "@/components/Countdown";

export const dynamic = "force-dynamic";

export default async function Page() {
  const [content, admin] = await Promise.all([getContent(), isAdmin()]);
  const locked = content.meta.lockUntilReveal && Date.now() < new Date(content.meta.revealAt).getTime();
  if (locked && !admin) {
    return <Countdown revealAt={content.meta.revealAt} name={content.meta.herName} />;
  }
  return <Experience initial={content} isAdmin={admin} storage={blobEnabled() ? "blob" : "local"} />;
}
