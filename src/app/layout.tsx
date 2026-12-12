import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";

export const metadata: Metadata = {
  title: {
    default: "SocialPilot AI — AI content, approvals & publishing",
    template: "%s · SocialPilot AI",
  },
  description:
    "Generate on-brand social content with AI, route it through human approval, then publish to Facebook and Instagram with a reliable background queue.",
  applicationName: "SocialPilot AI",
  icons: {
    icon: [{ url: "/favicon.svg", type: "image/svg+xml" }],
  },
  keywords: [
    "AI social media",
    "content approval",
    "publishing automation",
    "BullMQ",
    "Next.js",
  ],
  authors: [{ name: "SocialPilot AI" }],
  openGraph: {
    title: "SocialPilot AI",
    description:
      "From brief to published post — with a human approval gate and a durable publishing queue.",
    type: "website",
  },
};

export const viewport: Viewport = {
  themeColor: "#06060b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:ital,wght@0,300..800;1,300..800&family=Sora:wght@300..800&family=JetBrains+Mono:wght@400;500&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="antialiased">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
