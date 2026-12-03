import type { Metadata } from "next";
import { Suspense } from "react";
import { headers } from "next/headers";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppSidebar } from "@/components/app-sidebar";
import { db } from "@/db/drizzle";
import { conversation } from "@/db/schema";
import { auth } from "@/lib/auth";
import { desc, eq } from "drizzle-orm";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "AI Chatbot",
  description: "ChatGPT Clone with Image Search",
};

async function SidebarWithChats() {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user?.id) {
      return <AppSidebar chats={[]} />;
    }

    const chats = await db
      .select({
        id: conversation.id,
        title: conversation.title,
      })
      .from(conversation)
      .where(eq(conversation.userId, session.user.id))
      .orderBy(desc(conversation.updatedAt));

    return <AppSidebar chats={chats} />;
  } catch (error) {
    console.error("Session error:", error);
    return <AppSidebar chats={[]} />;
  }
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <TooltipProvider>
          <SidebarProvider>
            <Suspense
              fallback={
                <div className="w-64 border-r bg-sidebar hidden md:block" />
              }
            >
              <SidebarWithChats />
            </Suspense>

            <main className="flex-1 flex flex-col h-screen overflow-hidden min-w-0">
              <header className="h-14 shrink-0 px-4 border-b flex items-center gap-2">
                <SidebarTrigger />
                <span className="font-semibold text-sm">AI Assistant</span>
              </header>
              <div className="flex-1 overflow-hidden">{children}</div>
            </main>
          </SidebarProvider>
        </TooltipProvider>
      </body>
    </html>
  );
}
