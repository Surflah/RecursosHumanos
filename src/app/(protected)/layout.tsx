import React from "react";
import { redirect } from "next/navigation";
import { getApiSession } from "@/lib/api-auth";
import AppShell from "@/components/AppShell";

export default async function ProtectedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getApiSession();
  if (!session) {
    redirect("/login");
  }

  return <AppShell user={session}>{children}</AppShell>;
}
