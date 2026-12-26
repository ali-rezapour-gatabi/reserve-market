import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { panelBasePath } from "@/lib/panel";
import { getSession } from "@/lib/server/auth";

export default async function PageSettingsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();
  const basePath = panelBasePath((await headers()).get("host"));

  if (!session || session.role !== "admin") {
    redirect(`${basePath}/`);
  }

  return children;
}
