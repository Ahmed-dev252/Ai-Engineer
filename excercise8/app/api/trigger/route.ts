import { NextResponse } from "next/server";
import { inngest } from "@/app/inngest/client";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { eventName, data } = body;

    // Hubi in eventName la soo diray
    if (!eventName) {
      return NextResponse.json(
        { success: false, error: "eventName waa khasab" },
        { status: 400 }
      );
    }

    // U dir event-ga Inngest
    const ids = await inngest.send({
      name: eventName,
      data,
    });

    return NextResponse.json({ success: true, ids });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Cilad aan la garanayn";

    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
