import type { Metadata } from "next";
import { Barlow, Barlow_Condensed } from "next/font/google";
import "./globals.css";
import { getCurrentUser } from "@/lib/auth";
import { AppProvider } from "@/components/AppProvider";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { ModalHost } from "@/components/ModalHost";
import { ToastViewport } from "@/components/ToastViewport";

const barlow = Barlow({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-barlow",
});

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-barlow-condensed",
});

export const metadata: Metadata = {
  title: "Touchline — Live Football Streaming, Scores & Match Centre",
  description:
    "Watch live football, browse matchday fixtures, follow clubs, explore live league tables, and catch up with spoiler-free highlights on Touchline.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const initialUser = await getCurrentUser();

  return (
    <html lang="en" className={`${barlow.variable} ${barlowCondensed.variable}`}>
      <body>
        <AppProvider initialUser={initialUser}>
          <div className="tl-shell">
            <Navbar />
            <div style={{ flex: 1 }}>{children}</div>
            <Footer />
          </div>
          <ModalHost />
          <ToastViewport />
        </AppProvider>
      </body>
    </html>
  );
}
