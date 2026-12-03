import { Suspense } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/db/drizzle";
import { message } from "@/db/schema";
import { auth } from "@/lib/auth";
import { eq, asc, and } from "drizzle-orm";
import { ChatInterface } from "@/components/chat-interface";

async function ChatContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session?.user?.id) {
    redirect("/login");
  }

  const { id } = await params;

  const messages = await db
    .select({
      id: message.id,
      role: message.role,
      content: message.content,
    })
    .from(message)
    .where(
      and(
        eq(message.conversationId, id),
        eq(message.userId, session.user.id)
      )
    )
    .orderBy(asc(message.createdAt));

  return <ChatInterface initialMessages={messages} conversationId={id} />;
}

export default function ChatPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100vh-3.5rem)] items-center justify-center text-sm text-muted-foreground">
          Soo dejinaya sheekada...
        </div>
      }
    >
      <ChatContent params={params} />
    </Suspense>
  );
}
