import { isAdmin } from "@/lib/auth";
import LoginForm from "@/components/LoginForm";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  if (await isAdmin()) redirect("/?edit=1");
  return <LoginForm configured={!!process.env.ADMIN_PASSWORD} />;
}
