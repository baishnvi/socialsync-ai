import Link from "next/link";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-6 text-center">
      <Logo size="lg" />
      <p className="mt-8 font-mono text-[11px] uppercase tracking-[0.3em] text-zinc-600">
        404
      </p>
      <h1 className="mt-3 font-display text-3xl font-semibold text-white">
        This page isn&apos;t in the pipeline
      </h1>
      <p className="mt-2 max-w-md text-[13px] leading-relaxed text-zinc-400">
        The page you were looking for doesn&apos;t exist, or the post was deleted
        or moved to another workspace.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Link href="/dashboard">
          <Button className="gap-1.5">
            <Compass className="h-3.5 w-3.5" />
            Go to dashboard
          </Button>
        </Link>
        <Link href="/posts">
          <Button variant="secondary">Browse posts</Button>
        </Link>
      </div>
    </div>
  );
}
