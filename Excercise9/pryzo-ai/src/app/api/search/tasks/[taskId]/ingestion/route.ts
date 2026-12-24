import mongoose from "mongoose";

import { NextResponse } from "next/server";

import { connectDB } from "@/lib/db/mongoose";

import IngestionRecordModel from "@/models/IngestionRecord";

interface RouteContext {
  params: Promise<{
    taskId: string;
  }>;
}

export async function GET(_request: Request, { params }: RouteContext) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      {
        success: false,
        message: "Ingestion inspection is development-only.",
      },
      { status: 404 },
    );
  }

  const { taskId } = await params;

  if (!mongoose.isValidObjectId(taskId)) {
    return NextResponse.json(
      {
        success: false,
        message: "Invalid task ID.",
      },
      { status: 400 },
    );
  }

  try {
    await connectDB();

    const records = await IngestionRecordModel.find({ taskId })
      .sort({ createdAt: 1 })
      .limit(30)
      .lean();

    return NextResponse.json({
      success: true,

      taskId,

      total: records.length,

      records: records.map((record) => ({
        id: record._id.toString(),

        sourceUrl: record.sourceUrl,

        candidateTitle: record.candidateTitle,

        seller: record.seller,

        market: record.market,

        status: record.status,

        extractedData: record.extractedData,

        error: record.error,

        fetchedAt: record.fetchedAt,
      })),
    });
  } catch (error) {
    console.error(
      "[PRYZO INGESTION RECORDS ERROR]",
      error instanceof Error ? error.message : "Unknown error",
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve ingestion records.",
      },
      { status: 500 },
    );
  }
}
