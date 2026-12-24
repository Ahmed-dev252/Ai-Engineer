import mongoose from "mongoose";

import { NextResponse } from "next/server";

import { connectDB } from "@/lib/db/mongoose";

import VerificationRecordModel from "@/models/VerificationRecord";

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
        message: "Verification inspection is development-only.",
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

    const records = await VerificationRecordModel.find({ taskId })
      .sort({ createdAt: 1 })
      .limit(30)
      .lean();

    const verified = records.filter(
      (record) => record.verificationStatus === "verified",
    ).length;

    const needsReview = records.filter(
      (record) => record.verificationStatus === "needs_review",
    ).length;

    const rejected = records.filter(
      (record) => record.verificationStatus === "rejected",
    ).length;

    return NextResponse.json({
      success: true,

      taskId,

      summary: {
        total: records.length,
        verified,
        needsReview,
        rejected,
      },

      records: records.map((record) => ({
        id: record._id.toString(),

        candidateTitle: record.candidateTitle,

        seller: record.seller,

        market: record.market,

        sourceUrl: record.sourceUrl,

        verificationStatus: record.verificationStatus,

        eligibleForRanking: record.eligibleForRanking,

        result: record.result,
      })),
    });
  } catch (error) {
    console.error(
      "[PRYZO VERIFICATION API]",
      error instanceof Error ? error.message : "Unknown error",
    );

    return NextResponse.json(
      {
        success: false,
        message: "Unable to retrieve verification records.",
      },
      { status: 500 },
    );
  }
}
