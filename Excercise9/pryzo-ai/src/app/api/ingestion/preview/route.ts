import { NextResponse } from "next/server";

import { IngestionPreviewSchema } from "@/schemas/ingestion.schema";

import { ingestProductPage } from "@/agents/ingestion/agent";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json(
      {
        success: false,
        message: "Ingestion preview is development-only.",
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

  const validation = IngestionPreviewSchema.safeParse(body);

  if (!validation.success) {
    return NextResponse.json(
      {
        success: false,
        message: "Invalid URL.",
        errors: validation.error.issues,
      },
      { status: 400 },
    );
  }

  try {
    const result = await ingestProductPage(validation.data.url);

    return NextResponse.json({
      success: true,
      ingestion: result,
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: "Product ingestion failed.",
      },
      { status: 500 },
    );
  }
}
