import type { Metadata } from "next";
import type { ReactNode } from "react";

import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Pryzo AI | Smart Product Discovery",
    template: "%s | Pryzo AI",
  },
  description:
    "Discover products worldwide, compare prices, and find better deals with Pryzo AI.",
  applicationName: "Pryzo AI",
  keywords: [
    "AI Product Search",
    "Price Comparison",
    "Worldwide Shopping",
    "Product Research",
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
