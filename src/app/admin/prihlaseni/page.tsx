import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getDb } from "@/server/db/client";
import { authProvider } from "@/server/auth/provider";
import { getCurrentUser } from "@/server/auth/session";
import { LoginForm } from "@/components/admin/login-form";

export const metadata: Metadata = { title: "Přihlášení" };

async function Login({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  if (await getCurrentUser()) redirect("/admin");
  const { next } = await searchParams;
  if (!authProvider.enabled) {
    return <p className="rounded-2xl bg-sand px-4 py-3 text-sm text-ink">{authProvider.reason}</p>;
  }
  const options = await authProvider.loginOptions(await getDb());
  return <LoginForm options={options} next={next ?? ""} />;
}

export default function LoginPage(props: { searchParams: Promise<{ next?: string }> }) {
  return (
    <main className="mx-auto flex min-h-[80dvh] max-w-md flex-col justify-center px-4 py-10">
      <div className="rounded-[28px] border border-line bg-surface p-6 shadow-[var(--rk-shadow)] sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-primary font-serif text-sm whitespace-nowrap text-on-primary">D·K</span>
          <div>
            <h1 className="font-serif text-2xl text-ink">Administrace</h1>
            <p className="text-sm text-muted">Dvorek & Klíč Reality</p>
          </div>
        </div>
        <Suspense fallback={<div className="h-56 animate-pulse rounded-2xl bg-surface-muted" />}>
          <Login {...props} />
        </Suspense>
      </div>
    </main>
  );
}
