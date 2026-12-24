import { NextResponse } from "next/server";

import { connectDB } from "@/lib/db/mongoose";

import SearchTaskModel from "@/models/SearchTask";

import { SearchTaskIdSchema } from "@/schemas/search-task.schema";

interface RouteContext {
  params: Promise<{
    taskId: string;
  }>;
}

export async function GET(_request: Request, { params }: RouteContext) {
  // Development-only until authentication is implemented.
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      {
        success: false,
        message: "Search status API is not available yet.",
      },
      { status: 404 },
    );
  }

  const { taskId } = await params;

  const validation = SearchTaskIdSchema.safeParse({
    taskId,
  });

  if (!validation.success) {
    return NextResponse.json(
      {
        success: false,
        message: "Invalid search task ID.",
      },
      { status: 400 },
    );
  }

  try {
    await connectDB();

    const task = await SearchTaskModel.findById(taskId).lean();

    if (!task) {
      return NextResponse.json(
        {
          success: false,
          message: "Search task not found.",
        },
        { status: 404 },
      );
    }

    return NextResponse.json({
      success: true,

      task: {
        id: task._id.toString(),

        query: task.query,

        markets: task.markets,

        destination: task.destination,

        currency: task.currency,

        status: task.status,

        stage: task.stage,

        progress: task.progress,

        productCount: task.productCount,

        organicCount: task.organicCount,

        marketSummary: task.marketSummary,

        products: task.products,

        organicResults: task.organicResults,

        lastError: task.lastError,

        createdAt: task.createdAt,

        startedAt: task.startedAt,

        completedAt: task.completedAt,

        ingestionStatus: task.ingestionStatus,

        ingestionCount: task.ingestionCount,

        verificationStatus: task.verificationStatus,

        verificationCount: task.verificationCount,

        verifiedCount: task.verifiedCount,

        reviewCount: task.reviewCount,

        rejectedCount: task.rejectedCount,
      },
    });
  } catch (error) {
    console.error(
      "[PRYZO SEARCH STATUS ERROR]",
      error instanceof Error ? error.message : "Unknown error",
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve search status.",
      },
      { status: 500 },
    );
  }
}
