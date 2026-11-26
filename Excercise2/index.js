import OpenAI from 'openai';
import dotenv from 'dotenv';
import fs from 'node:fs/promises';
import path from 'node:path';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

dotenv.config();

const API_KEY = process.env.OPENAI_API_KEY;

const openrouter = new OpenAI({
  baseURL: 'https://openrouter.ai/api/v1',
  apiKey: API_KEY,
});

const OUTPUT_DIR = './gallery_images';
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));


const saveImage = async (imageSource, filename) => {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const filePath = path.join(OUTPUT_DIR, filename);

  if (imageSource.startsWith('http')) {
    const res = await fetch(imageSource);
    const buffer = Buffer.from(await res.arrayBuffer());
    await fs.writeFile(filePath, buffer);
  } else {
    const base64Data = imageSource.replace(/^data:image\/\w+;base64,/, '');
    const buffer = Buffer.from(base64Data, 'base64');
    await fs.writeFile(filePath, buffer);
  }

  return filePath;
};

const getAvailableImageModels = async () => {
  const fallback = [
    { name: 'ByteDance_Seedream', model: 'bytedance-seed/seedream-4.5' },
    { name: 'OpenAI_GPT_Image', model: 'openai/gpt-image-2' },
    { name: 'Recraft_Image', model: 'recraft/recraft-v4.1-flash-v2:free' },
  ];

  try {
    const res = await fetch('https://openrouter.ai');
    const text = await res.text();
    if (!res.ok || text.trim().startsWith('<')) return fallback;

    const json = JSON.parse(text);
    const list = json.data || [];

    const preferredIds = [
      'bytedance-seed/seedream-4.5',
      'openai/gpt-image-2',
      'black-forest-labs/flux.2-pro',
      'recraft/recraft-v4.1-flash-v2:free',
      'google/gemini-3-pro-image',
    ];

    const picked = [];
    for (const id of preferredIds) {
      if (list.some((m) => m.id === id)) {
        const cleanName = id.split('/').at(0).replace(/[^a-zA-Z0-9]/g, '_');
        picked.push({ name: `${cleanName}_${picked.length + 1}`, model: id });
      }
      if (picked.length === 3) break;
    }

    return picked.length > 0 ? picked : fallback;
  } catch {
    return fallback;
  }
};

// Auto-Retry
const generateViaOpenRouter = async (model, prompt, retries = 3) => {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const response = await fetch('https://openrouter.ai/api/v1/images', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${API_KEY}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          prompt,
          response_format: 'url',
        }),
      });

      const rawText = await response.text();

      // Haddii server-ku soo celiyo bog HTML ah (sida 502/504 Gateway Timeout)
      if (rawText.trim().startsWith('<')) {
        throw new Error(`Server-ka OpenRouter ayaa daahay (HTTP ${response.status})`);
      }

      const data = JSON.parse(rawText);
      if (!response.ok) {
        throw new Error(data.error?.message || `HTTP ${response.status}`);
      }

      const firstItem = Array.isArray(data.data) ? data.data.at(0) : null;
      const imageOutput = firstItem?.url || firstItem?.b64_json;
      if (!imageOutput) throw new Error('Sawir lagama helin jawaabta API-ga.');

      return imageOutput;
    } catch (err) {
      if (attempt < retries) {
        console.log(`   ⚠️ Hakad (${err.message}). Dib ayaa loogu celinayaa (${attempt}/${retries})...`);
        await sleep(3000);
      } else {
        throw err;
      }
    }
  }
};


const selectBestImage = async (theme, results) => {
  console.log('\n🤖 AI-ga ayaa qiimeynaya tayada sawirrada...');
  const validResults = results.filter((r) => r.filePath);
  if (validResults.length === 0) throw new Error('Hal sawir xitaa ma guuleysan.');
  if (validResults.length === 1) return validResults.at(0);

  const imageContents = await Promise.all(
    validResults.map(async (item) => {
      const imgBuffer = await fs.readFile(item.filePath);
      return {
        type: 'image_url',
        image_url: { url: `data:image/png;base64,${imgBuffer.toString('base64')}` },
      };
    })
  );

  const judge = await openrouter.chat.completions.create({
    model: 'openai/gpt-4o-mini',
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'text',
            text: `Compare these ${validResults.length} images for "${theme}" (Order: ${validResults.map((r, i) => `${i}: ${r.service}`).join(', ')}). Reply with ONLY the index number (0, 1, or 2) of the best quality image.`,
          },
          ...imageContents,
        ],
      },
    ],
    max_tokens: 10,
  });

  const chosenIndex = parseInt(judge.choices.at(0)?.message?.content?.trim() || '0', 10);
  return validResults.at(chosenIndex) || validResults.at(0);
};

const generateImageVariations = async (basePrompt, cleanTheme, bestModel) => {
  const styles = ['in anime style', 'as an oil painting', 'in cyberpunk style'];
  const variations = [];

  for (const style of styles) {
    const styledPrompt = `${basePrompt}, ${style}`;
    try {
      console.log(`   ⏳ Sameynta variation: ${style}...`);
      const imgData = await generateViaOpenRouter(bestModel, styledPrompt);
      const safeStyle = style.replace(/\s+/g, '_');
      const filename = `variation_${cleanTheme}_${safeStyle}.png`;
      const filePath = await saveImage(imgData, filename);

      variations.push({ style, prompt: styledPrompt, filePath });
      console.log(`   ✅ Saved: ${filePath}`);
    } catch (error) {
      console.log(`   ❌ Failed (${style}):`, error.message);
    }
  }
  return variations;
};


const rl = readline.createInterface({ input, output });

try {
  console.log('=== 🎨 AI ART GALLERY GENERATOR (CLI) ===\n');
  const theme = await rl.question('Geli mawduuca sawirrada (tusaale: "space exploration"): ');
  const cleanTheme = theme.toLowerCase().replace(/[^a-z0-9]+/g, '_');

  const providers = await getAvailableImageModels();

  console.log('\n--- 1. Soo saarista 3-da sawir ee kala duwan ---');
  const mainResults = [];
  for (const p of providers) {
    try {
      console.log(`⏳ Generating with ${p.name} (${p.model})...`);
      const imgSource = await generateViaOpenRouter(p.model, theme);
      const filename = `${p.name.toLowerCase()}_${cleanTheme}.png`;
      const filePath = await saveImage(imgSource, filename);
      mainResults.push({ service: p.name, model: p.model, prompt: theme, filePath });
      console.log(`✅ ${p.name} Saved -> ${filePath}`);
    } catch (err) {
      console.log(`❌ ${p.name} Failed: ${err.message}`);
    }
  }

  const bestImage = await selectBestImage(theme, mainResults);
  console.log(`\n🏆 SAWIRKA UGU FIICAN: ${bestImage.service} (${bestImage.filePath})`);

  console.log('\n--- 2. Sameynta Variations-ka sawirka ugu fiican ---');
  const variations = await generateImageVariations(bestImage.prompt, cleanTheme, bestImage.model);

  console.log('\n==========================================');
  console.log('🎉 DHAMMAAN SAWIRRADA WAA LA KEYDIYAY:');
  console.log('==========================================');
  console.table([
    ...mainResults.map((m) => ({
      Nooca: 'Main Image',
      Adeegga: m.service,
      Faylka: m.filePath,
      Ugu_Fiican: m.service === bestImage.service ? '🏆 HAA' : '-',
    })),
    ...variations.map((v) => ({
      Nooca: 'Variation',
      Adeegga: v.style,
      Faylka: v.filePath,
      Ugu_Fiican: '-',
    })),
  ]);
} finally {
  rl.close();
}
