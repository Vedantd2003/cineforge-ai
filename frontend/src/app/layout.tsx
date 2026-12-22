import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "CineForge AI — From Idea to Cinematic Production",
  description: "AI Cinematic Director & Virtual Production Studio",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
