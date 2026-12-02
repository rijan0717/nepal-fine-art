import type { Metadata } from "next";
import { fontVariables } from "@/lib/fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Bishnu Shree — Nepal Fine Art Gallery",
    template: "%s | Bishnu Shree",
  },
  description:
    "Original paintings, sketches and fine art by Bishnu Shree, celebrating Nepal's mountains, festivals, heritage and traditions.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fontVariables} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
