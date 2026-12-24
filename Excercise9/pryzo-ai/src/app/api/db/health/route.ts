import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db/mongoose";

export async function GET() {
  try {
    const database = await connectDB();

    return NextResponse.json({
      success: true,
      database: database.connection.name,
      status: "connected",
    });
  } catch {
    const configured = Boolean(process.env.MONGODB_URI);

    return NextResponse.json(
      {
        success: false,
        database: process.env.MONGODB_DB || "pryzo_ai",
        status: "disconnected",
        message: configured
          ? "Database connection failed. Check credentials and network access."
          : "MONGODB_URI is not configured.",
      },
      { status: 503 },
    );
  }
}
