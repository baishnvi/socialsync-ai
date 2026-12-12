"use client";

import Link from "next/link";
import { AlertTriangle, Home, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <Logo size="lg" />
      <div className="mt-8 flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-400/20 bg-rose-400/10 text-rose-300">
        <AlertTriangle className="h-5 w-5" />
      </div>
      <h1 className="mt-4 font-display text-2xl font-semibold text-white">
        Something went wrong
      </h1>
      <p className="mt-2 max-w-md text-[12.5px] leading-relaxed text-zinc-400">
        {error.message ||
          "An unexpected error occurred while rendering this page. Your data is safe."}
      </p>
      {error.digest ? (
        <p className="mt-2 font-mono text-[10px] text-zinc-600">
          digest: {error.digest}
        </p>
      ) : null}
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Button onClick={reset} className="gap-1.5">
          <RotateCcw className="h-3.5 w-3.5" />
          Try again
        </Button>
        <Link href="/dashboard">
          <Button variant="secondary" className="gap-1.5">
            <Home className="h-3.5 w-3.5" />
            Back to dashboard
          </Button>
        </Link>
      </div>
    </div>
  );
}
