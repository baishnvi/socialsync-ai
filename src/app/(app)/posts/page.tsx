import type { Metadata } from "next";
import { Suspense } from "react";
import { PostsView } from "@/components/posts/posts-view";
import { Skeleton } from "@/components/ui/feedback";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Posts" };

export default function PostsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-16 w-full" />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <Skeleton key={index} className="h-52" />
            ))}
          </div>
        </div>
      }
    >
      <PostsView />
    </Suspense>
  );
}
