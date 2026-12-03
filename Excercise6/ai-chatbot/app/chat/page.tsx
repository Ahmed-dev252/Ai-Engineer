import { Suspense } from "react";
import { createConversation } from "@/lib/chat-store";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { headers } from "next/headers";

async function CreateAndRedirect() {
  const session = await auth.api.getSession({
    headers: await headers(),
  });

  if (!session) {
    redirect("/login");
  }

  const conversationId = await createConversation(session.user.id);
  redirect(`/chat/${conversationId}`);
  return null;
}

export default function NewChatPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-[calc(100vh-3.5rem)] items-center justify-center text-sm text-muted-foreground">
          Abuuraya sheeko cusub...
        </div>
      }
    >
      <CreateAndRedirect />
    </Suspense>
  );
}
