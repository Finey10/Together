import type { Metadata } from "next";
import { Inter, Manrope } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
});

export const metadata: Metadata = {
  title: "TOGETHER — Intelligent Collaborative Learning Workspace",
  description:
    "Study Together. Understand Better. Grow Together. Identify collective misconceptions with FaultLine and resolve them with Bloom.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable}`}>
      <body className="min-h-screen bg-[#F7F7FC] font-sans text-[#102A42] antialiased">
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
