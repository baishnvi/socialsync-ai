"use client";

import { SWRConfig } from "swr";
import { Toaster } from "sonner";
import { apiFetch } from "@/lib/client";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <SWRConfig
      value={{
        fetcher: (url: string) => apiFetch(url),
        revalidateOnFocus: false,
        shouldRetryOnError: false,
        errorRetryCount: 1,
      }}
    >
      {children}
      <Toaster
        theme="dark"
        position="bottom-right"
        richColors
        closeButton
        toastOptions={{
          style: {
            background: "rgba(16,16,26,0.96)",
            border: "1px solid rgba(255,255,255,0.1)",
            color: "#ecebf3",
            backdropFilter: "blur(16px)",
          },
        }}
      />
    </SWRConfig>
  );
}
