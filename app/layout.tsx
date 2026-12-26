import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";
import "./globals.css";

const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin", "cyrillic"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Nataliia Bondarenko — Creative & Motion Designer",
  description:
    "Дизайн та монтаж відео для соцмереж: рекламні креативи, упаковка Instagram, презентації, Reels. Прайс і кейси кожної послуги.",
  icons: {
    icon: { url: "/icon.svg", type: "image/svg+xml" },
    apple: "/apple-touch-icon.png",
  },
};

// The design has no dark theme. "only" stops Safari's Adaptive Dark Mode and
// Chrome's Auto Dark Theme from recoloring it (they turned the snow black).
export const viewport: Viewport = {
  colorScheme: "only light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="uk" className={`${interTight.variable} antialiased`}>
      <body className="bg-bg-base text-ink" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
