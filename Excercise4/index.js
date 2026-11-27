import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";

// ==========================================
// 1. OPENROUTER CONFIGURATION
// ==========================================
const API_KEY = process.env.OPENROUTER_API_KEY || process.env.OPENAI_API_KEY;
if (!API_KEY) {
  console.error("❌ CILAD: Fadlan ku dar OPENROUTER_API_KEY faylka .env");
  process.exit(1);
}

const BASE_URL = "https://openrouter.ai/api/v1";

async function openRouterRequest(endpoint, body) {
  const res = await fetch(`${BASE_URL}${endpoint}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${API_KEY}`,
      "HTTP-Referer": "http://localhost:3000",
      "X-OpenRouter-Title": "AI Content Suite",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }
  return res;
}

// ==========================================
// 2. COST TRACKING & PERFORMANCE MONITORING
// ==========================================
const PRICING = {
  "openai/gpt-4o-mini": { in: 0.15 / 1_000_000, out: 0.60 / 1_000_000 },
  "openai/gpt-4o": { in: 2.50 / 1_000_000, out: 10.00 / 1_000_000 },
  "openai/gpt-image-1": 0.04,
  "openai/gpt-audio-mini": 0.015,
};

class Monitor {
  constructor() {
    this.t0 = performance.now();
    this.cost = 0;
    this.logs = [];
  }
  start(task) {
    return { task, start: performance.now() };
  }
  end(timer, cost = 0, status = "SUCCESS", note = "") {
    const ms = Math.round(performance.now() - timer.start);
    this.cost += cost;
    this.logs.push({ task: timer.task, status, ms, costUSD: +cost.toFixed(5), note });
  }
  calcTokens(model, usage) {
    if (!usage) return 0;
    if (typeof usage.cost === "number") return usage.cost; // OpenRouter mararka qaar si toos ah ayay u soo dirtaa
    const rate = PRICING[model] || PRICING["openai/gpt-4o-mini"];
    return usage.prompt_tokens * rate.in + usage.completion_tokens * rate.out;
  }
  report() {
    return {
      totalTimeSec: +((performance.now() - this.t0) / 1000).toFixed(2),
      totalCostUSD: +this.cost.toFixed(5),
      steps: this.logs,
    };
  }
}

// ==========================================
// 3. QUALITY CONTROL (RETRY & FALLBACK)
// ==========================================
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runWithResilience(name, primaryFn, fallbackFn = null, retries = 2) {
  for (let i = 1; i <= retries; i++) {
    try {
      return await primaryFn();
    } catch (err) {
      console.warn(`⚠️ [${name}] Isku-dayga ${i} wuu fashilmay: ${err.message}`);
      if (i < retries) await sleep(1000 * i);
    }
  }
  if (fallbackFn) {
    console.log(`🔄 [${name}] Waxaa loo wareegay habka kaydka ah (Fallback)...`);
    return await fallbackFn();
  }
  throw new Error(`❌ [${name}] Wuu fashilmay gebi ahaanba.`);
}

// ==========================================
// 4. CONTENT CREATION (ARTICLES, SUMMARIES, SOCIAL)
// ==========================================
async function createContent(topic, monitor) {
  const timer = monitor.start("Content Creation");

  const generate = async (model) => {
    const res = await openRouterRequest("/chat/completions", {
      model,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content: `Return ONLY valid JSON with keys:
          {
            "title": "SEO Title",
            "article": "400-word markdown article",
            "summary": "3 bullet points summary",
            "socialPosts": { "twitter": "...", "linkedin": "...", "instagram": "..." },
            "narrationScript": "50-word engaging podcast intro script"
          }`,
        },
        { role: "user", content: `Write a complete content suite about: ${topic}` },
      ],
    });
    const json = await res.json();
    const cost = monitor.calcTokens(model, json.usage);
    const contentText = json.choices[0].message.content;
    return { data: JSON.parse(contentText), cost, model };
  };

  try {
    const out = await runWithResilience(
      "Content",
      () => generate("openai/gpt-4o-mini"),
      () => generate("openai/gpt-4o")
    );
    monitor.end(timer, out.cost, "SUCCESS", `Model: ${out.model}`);
    return out.data;
  } catch (err) {
    monitor.end(timer, 0, "FAILED", err.message);
    throw err;
  }
}

// ==========================================
// 5. VISUAL DESIGN (FIXED OPENROUTER IMAGES)
// ==========================================
const DUMMY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

let cachedImageModel = null;
async function getImageModel() {
  if (cachedImageModel) return cachedImageModel;
  const res = await fetch(BASE_URL + "/images/models", {
    headers: { Authorization: "Bearer " + API_KEY },
  });
  const json = await res.json();
  const models = json.data || [];
  // Marka hore raadi mid bilaash ah (:free), haddii la waayo qaado midka ugu jaban
  const freeModel = models.find((m) => m.id && m.id.endsWith(":free"));
  cachedImageModel = freeModel ? freeModel.id : "black-forest-labs/flux.2-klein-4b";
  return cachedImageModel;
}

async function fetchOpenRouterImage(prompt, aspectRatio) {
  const model = await getImageModel();
  const res = await openRouterRequest("/images", {
    model: model,
    prompt: prompt,
    aspect_ratio: aspectRatio,
  });
  const json = await res.json();

  // HALKAN AYAA CILADDU KU JIRTAY: .at(0) ayaa soo saaraysa sawirka koowaad ee liiska
  const imgObj = Array.isArray(json.data) ? json.data.at(0) : null;

  if (imgObj && imgObj.b64_json) {
    return Buffer.from(imgObj.b64_json, "base64");
  }
  if (imgObj && imgObj.url) {
    const imgRes = await fetch(imgObj.url);
    return Buffer.from(await imgRes.arrayBuffer());
  }
  throw new Error("Jawaab aan sawir lahayn: " + JSON.stringify(json).slice(0, 150));
}

async function createVisuals(title, monitor) {
  // A. Header Image (16:9)
  const t1 = monitor.start("Header Image");
  let headerImg = DUMMY_PNG;
  try {
    headerImg = await runWithResilience(
      "Header Image",
      () => fetchOpenRouterImage("Wide modern editorial blog header for: " + title + ", no text", "16:9"),
      async () => DUMMY_PNG
    );
    const isFallback = headerImg.equals(DUMMY_PNG);
    monitor.end(t1, 0, isFallback ? "FALLBACK" : "SUCCESS", "Model: " + cachedImageModel);
  } catch (e) {
    monitor.end(t1, 0, "FAILED", e.message);
  }

  // B. Thumbnail Image (1:1)
  const t2 = monitor.start("Thumbnail Image");
  let thumbImg = DUMMY_PNG;
  try {
    thumbImg = await runWithResilience(
      "Thumbnail Image",
      () => fetchOpenRouterImage("Clean minimalist 3D icon thumbnail for: " + title + ", vibrant colors, no text", "1:1"),
      async () => DUMMY_PNG
    );
    const isFallback = thumbImg.equals(DUMMY_PNG);
    monitor.end(t2, 0, isFallback ? "FALLBACK" : "SUCCESS", "Model: " + cachedImageModel);
  } catch (e) {
    monitor.end(t2, 0, "FAILED", e.message);
  }

  return { headerImg, thumbImg };
}




// ==========================================
// 6. AUDIO PRODUCTION (VOICE & EMOTIONS)
// ==========================================
function pcmToWav(pcmBuffer, sampleRate = 24000) {
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcmBuffer.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcmBuffer.length, 40);
  return Buffer.concat([header, pcmBuffer]);
}

async function createAudio(script, monitor) {
  const timer = monitor.start("Audio Narration");
  const voice = "coral";
  const emotion = "Speak with an enthusiastic, warm, and engaging storyteller tone.";

  try {
    const audio = await runWithResilience(
      "Audio Narration",
      async () => {
        const res = await openRouterRequest("/chat/completions", {
          model: "openai/gpt-audio-mini",
          modalities: ["text", "audio"],
          audio: { voice, format: "pcm16" },
          stream: true,
          messages: [
            { role: "system", content: `Read verbatim without extra words. Emotion: ${emotion}` },
            { role: "user", content: script },
          ],
        });

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        const chunks = [];
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop();

          for (const line of lines) {
            if (!line.startsWith("data: ") || line === "data: [DONE]") continue;
            const parsed = JSON.parse(line.slice(6));
            const b64 = parsed.choices?.[0]?.delta?.audio?.data;
            if (b64) chunks.push(Buffer.from(b64, "base64"));
          }
        }
        return { buffer: pcmToWav(Buffer.concat(chunks)), ext: "wav" };
      },
      // Fallback: OpenRouter /audio/speech endpoint
      async () => {
        const res = await openRouterRequest("/audio/speech", {
          model: "mistralai/voxtral-mini-tts-2603",
          voice: "en_paul_neutral",
          input: script,
          response_format: "mp3",
        });
        return { buffer: Buffer.from(await res.arrayBuffer()), ext: "mp3" };
      }
    );

    const ok = audio.buffer.length > 0;
    monitor.end(timer, ok ? PRICING["openai/gpt-audio-mini"] : 0, ok ? "SUCCESS" : "SKIPPED");
    return audio;
  } catch (err) {
    monitor.end(timer, 0, "FAILED", err.message);
    return { buffer: Buffer.alloc(0), ext: "wav" };
  }
}

// ==========================================
// 7. EXPORT SYSTEM (CONTENT SUITE PACKAGER)
// ==========================================
async function exportSuite(topic, content, visuals, audio, report) {
  const slug = topic.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  const outDir = path.resolve("./exports", `${Date.now()}_${slug}`);
  await fs.mkdir(outDir, { recursive: true });

  const md = `# ${content.title}\n\n## Summary\n${content.summary}\n\n---\n\n${content.article}`;
await fs.writeFile(path.join(outDir, "article.md"), md, "utf-8");
await fs.writeFile(path.join(outDir, "social-posts.json"), JSON.stringify(content.socialPosts, null, 2), "utf-8");
await fs.writeFile(path.join(outDir, "header-image.png"), visuals.headerImg);
await fs.writeFile(path.join(outDir, "thumbnail-image.png"), visuals.thumbImg);
if (audio.buffer.length > 0) {
  await fs.writeFile(path.join(outDir, "narration." + audio.ext), audio.buffer);
}

await fs.writeFile(path.join(outDir, "report.json"), JSON.stringify(report, null, 2), "utf-8");
return outDir;
}
// ==========================================
// 8. BATCH PROCESSING PIPELINE
// ==========================================
const TOPICS = [
  "The Impact of Artificial Intelligence on Modern Healthcare",
  "Why Renewable Energy is the Future of Global Economy",
];

async function processTopic(topic) {
  console.log("\n🚀 Waxaa bilowday: \"" + topic + "\"");
  const monitor = new Monitor();

  const content = await createContent(topic, monitor);
  const [visuals, audio] = await Promise.all([
    createVisuals(content.title, monitor),
    createAudio(content.narrationScript, monitor),
  ]);

  const report = monitor.report();
  const savedPath = await exportSuite(topic, content, visuals, audio, report);

  console.log("✅ Diyaar: " + savedPath);
  console.log("💰 Kharashka: $" + report.totalCostUSD + " | ⏱️ Waqtiga: " + report.totalTimeSec + "s");
  return report;
}

async function runBatch(topics, concurrency = 2) {
  console.log(`📦 OPENROUTER BATCH PROCESSING (${topics.length} mawduuc)...`);
  const batchStart = performance.now();
  const results = [];

  for (let i = 0; i < topics.length; i += concurrency) {
    const batch = topics.slice(i, i + concurrency);
    const settled = await Promise.allSettled(batch.map(processTopic));
    for (const item of settled) {
      if (item.status === "fulfilled") results.push(item.value);
    }
  }

  const totalCost = results.reduce((acc, r) => acc + r.totalCostUSD, 0);
  const totalSec = ((performance.now() - batchStart) / 1000).toFixed(2);

  console.log("\n==========================================");
  console.log(`🎉 DHAMMAAD: ${results.length}/${topics.length} mawduuc`);
  console.log(`⏱️ Wadarta Waqtiga: ${totalSec}s | 💰 Wadarta Kharashka: $${totalCost.toFixed(5)}`);
  console.log("==========================================\n");
}

runBatch(TOPICS, 2).catch(console.error);
