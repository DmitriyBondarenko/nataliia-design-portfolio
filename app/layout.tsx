import type { Metadata, Viewport } from "next";
import { Inter_Tight } from "next/font/google";
import "./globals.css";

const interTight = Inter_Tight({
  variable: "--font-inter-tight",
  subsets: ["latin", "cyrillic"],
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

const title = "Nataliia Bondarenko — Creative & Motion Designer";
const description =
  "Дизайн та монтаж відео для соцмереж: рекламні креативи, упаковка Instagram, презентації, Reels. Прайс і кейси кожної послуги.";

export const metadata: Metadata = {
  metadataBase: new URL("https://nb-design.com.ua"),
  title,
  description,
  // Link preview in messengers and social networks. After changing the image,
  // give the file a new name: they cache previews by URL.
  openGraph: {
    type: "website",
    url: "/",
    locale: "uk_UA",
    siteName: "NB Design",
    title,
    description,
    images: [{ url: "/og.jpg", width: 1200, height: 630, alt: title }],
  },
  twitter: { card: "summary_large_image" },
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
