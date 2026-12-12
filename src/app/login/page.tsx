import { Suspense } from "react";
import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function LoginPage() {
  return (
    <AuthShell mode="login">
      <Suspense
        fallback={
          <div className="h-72 animate-pulse rounded-xl bg-white/[0.03]" />
        }
      >
        <LoginForm />
      </Suspense>
    </AuthShell>
  );
}
