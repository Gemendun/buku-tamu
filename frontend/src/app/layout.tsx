import type { Metadata } from "next";
import { Outfit } from "next/font/google";
import "./globals.css";

const outfit = Outfit({
  variable: "--font-outfit",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  title: "Buku Tamu Digital | LPMP Jawa Tengah",
  description: "Sistem Buku Tamu Digital berbasis Verifikasi Biometrik Wajah — Lembaga Penjaminan Mutu Pendidikan (LPMP) Provinsi Jawa Tengah, Kementerian Pendidikan dan Kebudayaan.",
  keywords: "LPMP, Jawa Tengah, Buku Tamu, Biometrik, Face Recognition, Kemendikbud",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id" className={`${outfit.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
