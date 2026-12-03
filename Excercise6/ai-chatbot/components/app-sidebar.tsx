"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MessageSquare, Plus, Image as ImageIcon } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";

export interface ChatItem {
  id: string;
  title: string;
}

export function AppSidebar({ chats = [] }: { chats?: ChatItem[] }) {
  const pathname = usePathname();

  return (
    <Sidebar>
      <SidebarHeader className="p-4 space-y-2 border-b">
        <Button
          render={<Link href="/chat" />}
          nativeButton={false}
          className="w-full justify-start gap-2"
        >
          <Plus className="h-4 w-4" />
          New Chat
        </Button>

        <Button
          render={<Link href="/images" />}
          nativeButton={false}
          className="w-full justify-start gap-2"
          variant={pathname === "/images" ? "secondary" : "outline"}
        >
          <ImageIcon className="h-4 w-4" />
          Search Images
        </Button>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Sheekooyinkii Hore</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {chats.length === 0 ? (
                <p className="text-xs text-muted-foreground px-3 py-2">
                  Weli sheeko ma jirto.
                </p>
              ) : (
                chats.map((chat) => (
                  <SidebarMenuItem key={chat.id}>
                    <SidebarMenuButton
                      render={<Link href={`/chat/${chat.id}`} />}
                      isActive={pathname === `/chat/${chat.id}`}
                    >
                      <MessageSquare className="h-4 w-4" />
                      <span className="truncate">{chat.title}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))
              )}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
