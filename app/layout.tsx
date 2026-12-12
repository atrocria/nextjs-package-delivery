import "./globals.css";
import "leaflet/dist/leaflet.css";

import { Fredoka, Geist, Geist_Mono } from "next/font/google";

import type { Metadata } from "next";
import Navbar from "@/components/Navbar";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const fredoka = Fredoka({
  variable: "--font-fredoka",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "plop",
  description: "Send and track parcels with plop.",
  applicationName: "plop",
  openGraph: {
    title: "plop",
    description: "Send and track parcels with plop.",
    siteName: "plop",
  },
  twitter: {
    card: "summary",
    title: "plop",
    description: "Send and track parcels with plop.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} ${fredoka.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <Navbar />

        <main>
          {children}
        </main>
      </body>
    </html>
  );
}
