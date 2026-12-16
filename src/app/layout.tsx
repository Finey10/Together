import type { Metadata } from "next";
import { Inter, Manrope, Cormorant_Garamond } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { ThemeProvider } from "@/components/ui/ThemeProvider";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
});

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-editorial",
});

export const metadata: Metadata = {
  title: "TOGETHER — Intelligent Collaborative Learning Workspace",
  description:
    "Study Together. Understand Better. Grow Together. Identify collective misconceptions with FaultLine and resolve them with Bloom.",
  icons: {
    icon: "/logo.jpg",
    apple: "/logo.jpg",
  },
};

const themeInitScript = `
(function() {
  try {
    var t = localStorage.getItem('together-theme');
    if (t === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${manrope.variable} ${cormorant.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-[#EDF1F6] font-sans text-[#263042] antialiased transition-colors duration-200 selection:bg-[#A5BDD6]/50 selection:text-[#263042] dark:bg-[#080B10] dark:text-[#ECE9E2] dark:selection:bg-[#99C2EC]/30 dark:selection:text-white">
        <ThemeProvider>
          <ToastProvider>{children}</ToastProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
