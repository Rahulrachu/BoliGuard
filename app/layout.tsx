import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "BoliGuard — Voice promise-to-clause checker for renters",
  description:
    "Speak in Hindi, Kannada or English what your landlord promised. BoliGuard finds the matching clause in your English rental agreement, with quote and page number. No legal advice — text only.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={inter.className}>{children}</body>
    </html>
  );
}
