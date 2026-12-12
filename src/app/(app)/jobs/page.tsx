import type { Metadata } from "next";
import { Suspense } from "react";
import { JobsView } from "@/components/jobs/jobs-view";
import { Skeleton } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Job monitor" };

export default function JobsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-16 w-full" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, index) => (
              <Skeleton key={index} className="h-28" />
            ))}
          </div>
          <Skeleton className="h-96 w-full" />
        </div>
      }
    >
      <JobsView />
    </Suspense>
  );
}
