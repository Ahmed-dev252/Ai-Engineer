import { NextResponse } from "next/server";

import { DEFAULT_SEARCH_MARKETS } from "@/lib/config/markets";

import { connectDB } from "@/lib/db/mongoose";

import { updateSearchTask } from "@/lib/db/search-task";

import SearchTaskModel from "@/models/SearchTask";

import { StartSearchSchema } from "@/schemas/search-task.schema";

import { inngest } from "@/inngest/client";

import { productSearchRequested } from "@/inngest/events";

export async function POST(request: Request) {
  // Development-only until authentication is implemented.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      {
        success: false,
        message: "Search start API is not available yet.",
      },
      { status: 404 },
    );
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Invalid JSON request body.",
      },
      { status: 400 },
    );
  }

  const validation = StartSearchSchema.safeParse(body);

  if (!validation.success) {
    return NextResponse.json(
      {
        success: false,
        message: "Invalid search request.",
        errors: validation.error.issues,
      },
      { status: 400 },
    );
  }

  if (!process.env.SERPER_API_KEY?.trim()) {
    return NextResponse.json(
      {
        success: false,
        message: "Serper API is not configured.",
      },
      { status: 503 },
    );
  }

  const input = validation.data;

  const markets = input.markets ?? DEFAULT_SEARCH_MARKETS;

  try {
    await connectDB();

    // 1. Create search task.
    const task = await SearchTaskModel.create({
      query: input.query,

      markets,

      resultCount: input.resultCount,

      includeOrganic: input.includeOrganic,

      destination: "SO",

      currency: "USD",

      status: "queued",

      stage: "queued",

      progress: 0,

      products: [],

      organicResults: [],

      marketSummary: [],

      productCount: 0,

      organicCount: 0,

      ingestionStatus: "pending",

      ingestionCount: 0,

      verificationStatus: "pending",

      verificationCount: 0,

      verifiedCount: 0,

      reviewCount: 0,

      rejectedCount: 0,
    });

    const taskId = task._id.toString();

    // 2. Send event to Inngest.
    let eventId: string;

    try {
      const sent = await inngest.send(
        productSearchRequested.create({
          taskId,

          query: input.query,

          markets,

          resultCount: input.resultCount,

          includeOrganic: input.includeOrganic,
        }),
      );

      eventId = sent.ids[0];

      if (!eventId) {
        throw new Error("Inngest did not return an event ID.");
      }
    } catch {
      await updateSearchTask(taskId, {
        status: "failed",
        stage: "failed",
        progress: 100,
        lastError: "Unable to send search event to Inngest.",
        completedAt: new Date(),
      });

      return NextResponse.json(
        {
          success: false,
          taskId,
          message: "Unable to start the background search.",
        },
        { status: 503 },
      );
    }

    // 3. Save Inngest event reference.
    try {
      await updateSearchTask(taskId, {
        inngestEventId: eventId,
      });
    } catch (error) {
      console.error(
        "[PRYZO] Could not save Inngest event ID:",
        error instanceof Error ? error.message : "Unknown error",
      );
    }

    // 4. Return immediately.
    return NextResponse.json(
      {
        success: true,

        message: "Product search queued successfully.",

        taskId,

        eventId,

        status: "queued",
      },
      { status: 202 },
    );
  } catch (error) {
    console.error(
      "[PRYZO SEARCH START ERROR]",
      error instanceof Error ? error.message : "Unknown error",
    );

    return NextResponse.json(
      {
        success: false,
        message: "Failed to create search task.",
      },
      { status: 500 },
    );
  }
}
