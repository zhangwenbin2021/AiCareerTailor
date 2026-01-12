import type { Metadata } from "next";
import { Inter } from "next/font/google";

import "./globals.css";
import Header from "@/components/Header";
import { ToastProvider } from "@/components/UI/Toast";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "AI Career Tailor",
  description: "AI Career Tailor",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${inter.variable} min-h-screen bg-neutral-50 font-sans text-neutral-900`}>
        <ToastProvider>
          <Header />
          <main className="mx-auto w-full max-w-[1200px] px-4 py-8">{children}</main>
        </ToastProvider>
      </body>
    </html>
  );
}
