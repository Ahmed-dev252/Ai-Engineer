import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { streamText, tool, stepCountIs } from "ai";
import { z } from "zod";
import { db } from "@/db/drizzle";
import { conversation, message } from "@/db/schema";
import { auth } from "@/lib/auth";
import { eq, asc } from "drizzle-orm";

const openrouter = createOpenRouter({
  apiKey: process.env.OPENROUTER_API_KEY,
});

async function fetchImagesFromAPIs(query: string) {
  const accessKey = process.env.UNSPLASH_ACCESS_KEY?.trim();

  // 1. Isku day Unsplash haddii furuhu ku jiro .env
  if (accessKey && !accessKey.includes("geli_halkan")) {
    try {
      const res = await fetch(
        `https://unsplash.com{encodeURIComponent(query)}&per_page=3`,
        { headers: { Authorization: `Client-ID ${accessKey}` } }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.results?.length > 0) {
          return data.results.map(
            (img: { alt_description: string | null; urls: { regular: string } }) => ({
              description: img.alt_description || query,
              imageUrl: img.urls.regular,
            })
          );
        }
      }
    } catch {
      // U gudub Wikimedia haddii Unsplash cilad yeesho
    }
  }

  // 2. Fallback: Wikimedia Commons API (Bilaash ah, API Key uma baahna)
  const wikiUrl = `https://wikimedia.org{encodeURIComponent(
    query
  )}&gsrnamespace=6&gsrlimit=3&prop=imageinfo&iiprop=url&iiurlwidth=800&format=json&origin=*`;

  const wikiRes = await fetch(wikiUrl, {
    headers: { "User-Agent": "AIChatbotApp/1.0" },
  });

  if (!wikiRes.ok) return [];
  const wikiData = await wikiRes.json();
  const pages = wikiData?.query?.pages ? Object.values(wikiData.query.pages) : [];

  return pages
    .map((page: unknown) => {
      const p = page as {
        title?: string;
        imageinfo?: Array<{ thumburl?: string; url?: string }>;
      };
      const url = p.imageinfo?.[0]?.thumburl || p.imageinfo?.[0]?.url;
      if (!url) return null;
      return {
        description: p.title?.replace("File:", "") || query,
        imageUrl: url,
      };
    })
    .filter(Boolean);
}

export async function POST(req: Request) {
  try {
    const session = await auth.api.getSession({
      headers: await headers(),
    });

    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const userId = session.user.id;
    const { message: userText, conversationId } = await req.json();
    let currentChatId = conversationId;

    if (!currentChatId) {
      currentChatId = crypto.randomUUID();
      await db.insert(conversation).values({
        id: currentChatId,
        title: userText.slice(0, 40),
        userId,
      });
    } else {
      const existingMsgs = await db
        .select()
        .from(message)
        .where(eq(message.conversationId, currentChatId));

      if (existingMsgs.length === 0) {
        await db
          .update(conversation)
          .set({ title: userText.slice(0, 40) })
          .where(eq(conversation.id, currentChatId));
      }
    }

    await db.insert(message).values({
      id: crypto.randomUUID(),
      content: userText,
      role: "user",
      conversationId: currentChatId,
      userId,
    });

    const history = await db
      .select()
      .from(message)
      .where(eq(message.conversationId, currentChatId))
      .orderBy(asc(message.createdAt));

    const result = streamText({
      model: openrouter("openrouter/free"),
      system:
        "You are a helpful AI assistant. Whenever the user asks for images, photos, or pictures of anything, ALWAYS call the searchImages tool with English search keywords, and then embed the returned imageUrl values directly in your response using Markdown syntax: ![description](imageUrl).",
      messages: history.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      stopWhen: stepCountIs(3),
      tools: {
        searchImages: tool({
          description: "Search for real photos and images based on a query",
          inputSchema: z.object({
            query: z.string().describe("English keywords describing the image to search"),
          }),
          execute: async ({ query }) => {
            const images = await fetchImagesFromAPIs(query);
            if (!images.length) {
              return { error: "No images found for this query" };
            }
            return images;
          },
        }),
      },
      onFinish: async ({ text }) => {
        if (text) {
          await db.insert(message).values({
            id: crypto.randomUUID(),
            content: text,
            role: "assistant",
            conversationId: currentChatId,
            userId,
          });
        }
      },
    });

    return result.toTextStreamResponse({
      headers: {
        "X-Conversation-Id": currentChatId,
      },
    });
  } catch (error) {
    console.error("Chat Error:", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
