import type { Metadata } from "next";
import Script from "next/script";
import { Inter, Manrope, Cormorant_Garamond } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/ToastProvider";
import { ThemeProvider } from "@/components/ui/ThemeProvider";
import { GalaxyBackground } from "@/components/ui/GalaxyBackground";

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
    if (t !== 'light') {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.documentElement.setAttribute('data-theme', 'light');
    }
  } catch (e) {
    document.documentElement.classList.add('dark');
  }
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
      className={`dark ${inter.variable} ${manrope.variable} ${cormorant.variable}`}
    >
      <body className="min-h-screen bg-[#FAF4EC] font-sans text-[#2C1E15] antialiased transition-colors duration-200 selection:bg-[#F4B37D]/40 selection:text-[#2C1E15] dark:bg-[#140E09] dark:text-[#F7EDE2] dark:selection:bg-[#F4B37D]/30 dark:selection:text-white">
        <Script id="together-theme-init" strategy="beforeInteractive">
          {themeInitScript}
        </Script>
        <ThemeProvider>
          <GalaxyBackground />
          <div className="relative z-10">
            <ToastProvider>{children}</ToastProvider>
          </div>
        </ThemeProvider>
      </body>
    </html>
  );
}
