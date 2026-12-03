import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  try {
    const prompt = req.nextUrl.searchParams.get("query")?.trim();

    if (!prompt) {
      return NextResponse.json({ error: "Fadlan qor waxa aad rabto" }, { status: 400 });
    }

    const apiKey = process.env.OPENROUTER_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "OPENROUTER_API_KEY kuma jiro faylka .env" },
        { status: 500 }
      );
    }

    // 1. Ka soo raadi model-ada sawirrada ee bilaashka ah (:free) ee OpenRouter
    let modelId = "recraft/recraft-v4.1-flash-v2:free";
    try {
      const modelsRes = await fetch("https://openrouter.ai/api/v1/images/models");
      if (modelsRes.ok) {
        const modelsData = await modelsRes.json();
        const freeModel = modelsData?.data?.find((m: { id: string }) =>
          m.id.endsWith(":free")
        );
        if (freeModel?.id) {
          modelId = freeModel.id;
        }
      }
    } catch {
      // Isticmaal default model-ka haddii liisku soo daaho
    }

    // 2. U dir codsiga sawir-samaynta OpenRouter Image API
    const res = await fetch("https://openrouter.ai/api/v1/images", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: modelId,
        prompt,
        response_format: "url",
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      return NextResponse.json(
        {
          error:
            data?.error?.message ||
            `OpenRouter error (${res.status}): Hubi akoonkaaga OpenRouter`,
        },
        { status: res.status }
      );
    }

    // 3. U habee sawirrada qaabka uu boggu u akhrinayo
    const images = (data.data || [])
      .map((item: { url?: string; b64_json?: string }, index: number) => {
        const imageUrl =
          item.url ||
          (item.b64_json ? `data:image/png;base64,${item.b64_json}` : null);

        if (!imageUrl) return null;

        return {
          id: `${Date.now()}-${index}`,
          alt_description: prompt,
          urls: {
            small: imageUrl,
            regular: imageUrl,
          },
        };
      })
      .filter(Boolean);

    return NextResponse.json(images);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
