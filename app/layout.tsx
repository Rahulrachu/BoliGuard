import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "BoliGuard — Voice promise-to-clause checker for renters",
  description:
    "Speak in Hindi, Kannada or English what your landlord promised about deposit, notice or maintenance. BoliGuard finds the matching clause in your English agreement with quote and page. No legal advice.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Noto+Sans+Devanagari:wght@400;600;700&family=Noto+Sans+Kannada:wght@400;600;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>{children}</body>
    </html>
  );
}
