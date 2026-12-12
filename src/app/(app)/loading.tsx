import { Skeleton } from "@/components/ui/feedback";

export default function AppLoading() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-16 w-full max-w-xl" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton key={index} className="h-32" />
        ))}
      </div>
      <Skeleton className="h-64 w-full" />
    </div>
  );
}
