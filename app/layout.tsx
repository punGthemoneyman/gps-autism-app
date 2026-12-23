import type { Metadata } from "next";
import "./globals.css";
import { LocaleProvider } from "./locale-provider";
import { AppErrorBoundary } from "./app-error-boundary";

export const metadata: Metadata = {
  title: "GPS Autism — Family Navigation",
  description: "Personalized autism-family roadmaps, verified resources, documents, tasks, corrections and support.",
  icons: { icon: "/gps-autism-logo.png", shortcut: "/gps-autism-logo.png", apple: "/apple-touch-icon.png" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><LocaleProvider><AppErrorBoundary>{children}</AppErrorBoundary></LocaleProvider></body></html>;
}
