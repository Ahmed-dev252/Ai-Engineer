import { NextResponse } from "next/server";

import { getRankingRecord } from "@/lib/db/ranking";

interface RouteContext {
  params: Promise<{
    taskId: string;
  }>;
}

export async function GET(_request: Request, { params }: RouteContext) {
  try {
    const { taskId } = await params;

    // Validate MongoDB ObjectId
    if (!/^[a-fA-F0-9]{24}$/.test(taskId)) {
      return NextResponse.json(
        {
          success: false,
          message: "Invalid search task ID.",
        },
        { status: 400 },
      );
    }

    // Retrieve ranking from MongoDB
    const ranking = await getRankingRecord(taskId);

    // Ranking may not be ready yet.
    // RankingResults.tsx uses this exact message for polling.
    if (!ranking) {
      return NextResponse.json(
        {
          success: false,
          message: "Ranking has not been generated for this task.",
        },
        { status: 404 },
      );
    }

    // Return the structure expected by RankingResults.tsx
    return NextResponse.json(
      {
        success: true,
        data: ranking,
      },
      { status: 200 },
    );
  } catch (error) {
    console.error("[RANKING_API_ERROR]", error);

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve ranking results.",
      },
      { status: 500 },
    );
  }
}
