import { NextResponse } from "next/server";

export function GET() {
  return NextResponse.json({
    success: true,
    app: "Pryzo AI",
    status: "healthy",
    timestamp: new Date().toISOString(),
  });
}
