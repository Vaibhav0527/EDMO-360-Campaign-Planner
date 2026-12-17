import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "EDMO 360 Campaign Planner — Connected University",
  description:
    "Human-in-the-loop university enrollment campaign planner for Connected University.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-[#F6F7F8] text-[#111827]">
        {children}
      </body>
    </html>
  );
}
