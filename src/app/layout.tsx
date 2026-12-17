import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EDMO 360 Campaign Planner — Connected University",
  description:
    "Enterprise enrollment marketing workspace for Connected University.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-[#F7F8FA] text-[#17221E] selection:bg-[#176B50]/15 selection:text-[#17221E]">
        {children}
      </body>
    </html>
  );
}
