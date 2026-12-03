"use client";

import { useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Streamdown } from "streamdown";
import { code } from "@streamdown/code";
import "streamdown/styles.css";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Send, Bot, User, ArrowDown } from "lucide-react";

export interface MessageItem {
  id: string;
  role: string;
  content: string;
}

export function ChatInterface({
  initialMessages = [],
  conversationId,
}: {
  initialMessages?: MessageItem[];
  conversationId?: string;
}) {
  const [messages, setMessages] = useState<MessageItem[]>(initialMessages);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const userScrolledUpRef = useRef(false);
  const router = useRouter();

  const scrollToBottom = (behavior: ScrollBehavior = "smooth") => {
    const container = scrollContainerRef.current;
    if (!container) return;
    userScrolledUpRef.current = false;
    setShowScrollBtn(false);
    container.scrollTo({
      top: container.scrollHeight,
      behavior,
    });
  };

  const handleWheelOrTouch = () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;
    if (distanceFromBottom > 60) {
      userScrolledUpRef.current = true;
    }
  };

  const handleScroll = () => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const distanceFromBottom =
      container.scrollHeight - container.scrollTop - container.clientHeight;

    const isAtBottom = distanceFromBottom <= 60;
    if (isAtBottom) {
      userScrolledUpRef.current = false;
    }
    setShowScrollBtn(!isAtBottom);
  };

  useEffect(() => {
    if (isStreaming && !userScrolledUpRef.current) {
      const container = scrollContainerRef.current;
      if (container) {
        container.scrollTop = container.scrollHeight;
      }
    }
  }, [messages, isStreaming]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isStreaming) return;

    const userText = input;
    setInput("");
    setIsStreaming(true);
    userScrolledUpRef.current = false;

    const userMsgId = Date.now().toString();
    const assistantMsgId = (Date.now() + 1).toString();

    setMessages((prev) => [
      ...prev,
      { id: userMsgId, role: "user", content: userText },
      { id: assistantMsgId, role: "assistant", content: "" },
    ]);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: userText,
          conversationId,
        }),
      });

      const newChatId = res.headers.get("X-Conversation-Id");
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();

      if (reader) {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          const chunk = decoder.decode(value, { stream: true });

          setMessages((prev) =>
            prev.map((msg) =>
              msg.id === assistantMsgId
                ? { ...msg, content: msg.content + chunk }
                : msg
            )
          );
        }
      }

      if (!conversationId && newChatId) {
        router.push(`/chat/${newChatId}`);
      }
      router.refresh();
    } finally {
      setIsStreaming(false);
    }
  };

  return (
    <div className="relative flex flex-col h-full w-full p-4 md:px-8">
      <div
        ref={scrollContainerRef}
        onWheel={handleWheelOrTouch}
        onTouchMove={handleWheelOrTouch}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto pr-2 space-y-4 pb-6"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-muted-foreground">
            <Bot className="h-12 w-12 mb-3 opacity-50" />
            <h2 className="text-xl font-semibold text-foreground">
              Sideen kuu caawin karaa maanta?
            </h2>
            <p className="text-sm">
              Waydii wax kasta ama ka raadi sawirro dhinaca bidix.
            </p>
          </div>
        ) : (
          messages.map((msg, idx) => {
            const isLastAssistant =
              msg.role === "assistant" && idx === messages.length - 1;

            return (
              <div
                key={msg.id}
                className={`flex gap-3 p-4 rounded-xl ${
                  msg.role === "user"
                    ? "bg-primary text-primary-foreground ml-auto max-w-2xl"
                    : "bg-muted w-full"
                }`}
              >
                {msg.role === "user" ? (
                  <User className="h-5 w-5 shrink-0 mt-0.5" />
                ) : (
                  <Bot className="h-5 w-5 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 min-w-0 overflow-x-auto text-sm leading-relaxed">
                  {msg.role === "assistant" ? (
                    <Streamdown
                      plugins={{ code }}
                      allowedImagePrefixes={["*"]}
                      isAnimating={isStreaming && isLastAssistant}
                    >
                      {msg.content}
                    </Streamdown>
                  ) : (
                    <div className="whitespace-pre-wrap">{msg.content}</div>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {showScrollBtn && (
        <Button
          type="button"
          size="icon"
          variant="secondary"
          onClick={() => scrollToBottom("smooth")}
          className="absolute bottom-20 right-10 rounded-full shadow-md border"
        >
          <ArrowDown className="h-4 w-4" />
        </Button>
      )}

      <form onSubmit={sendMessage} className="flex gap-2 pt-3 border-t w-full shrink-0">
        <Input
          placeholder="Halkan ku qor fariintaada..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={isStreaming}
        />
        <Button type="submit" disabled={isStreaming}>
          <Send className="h-4 w-4" />
        </Button>
      </form>
    </div>
  );
}
