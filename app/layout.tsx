import type { Metadata } from "next";
import "./globals.css";
import "./responsive.css";

export const metadata: Metadata = {
  icons: { icon: "/hemme/logo-dark.svg" },
  title: "Hemme — домики на природе",
  description: "Выберите домик и отправьте заявку на бронирование.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
