import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "老後資金 不足額シミュレーター",
  description: "老後資金の不足額をシミュレーションし、AIが解説・アドバイスを提供します。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="antialiased">
        {children}
      </body>
    </html>
  );
}
