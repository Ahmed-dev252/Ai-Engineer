import fs from "fs";
import path from "path";
import OpenAI from "openai";
import "dotenv/config";

const openai = new OpenAI({
  baseURL: "https://openrouter.ai/api/v1",
  apiKey: process.env.OPENAI_API_KEY,
});

const script = [
  {
    speaker: "Ahmed",
    voice: "coral",
    instructions: "Speak with high energy, anxious, fast-paced, and slightly panicking.",
    text: "Guys, tell me the buttons are just jammed. Please tell me we are not actually stuck. The client pitch starts in four minutes!"
  },
  {
    speaker: "Marcus",
    voice: "onyx",
    instructions: "Speak in a calm, deep, warm, and reassuring slow-paced voice.",
    text: "Ahmed, take a deep breath. We’re safe. The emergency lights are on, and I already pressed the call button. Panicking won't make the cables move any faster."
  },
  {
    speaker: "Leo",
    voice: "ash",
    instructions: "Speak in a sarcastic, dry, amused, and relaxed deadpan tone.",
    text: "Well, look on the bright side. If we miss the meeting, we don’t have to explain why the Q3 projections look like a ski slope. Honestly, I’m fine staying right here until Tuesday."
  },
  {
    speaker: "Ahmed",
    voice: "coral",
    instructions: "Start frustrated and sharp with a rising pitch, then pause and shift to a rushed, scared whisper at the end.",
    text: "This is not funny, Leo! My entire quarter is riding on this deck. Wait—did you guys just feel that? Did the floor just drop an inch?"
  },
  {
    speaker: "Marcus",
    voice: "onyx",
    instructions: "Speak in an alert, firm, authoritative, and protective commanding tone.",
    text: "Everyone step back from the doors and hold onto the handrail. Leo, put your phone away and brace yourself, just in case."
  },
  {
    speaker: "Leo",
    voice: "ash",
    instructions: "Drop the sarcasm. Speak fast with genuine surprise, nervousness, and a slightly cracking voice.",
    text: "Okay, okay, yeah—good call. Suddenly Tuesday feels way too far away. Hey, operator! Can you hear us up there?!"
  }
];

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

async function generateConversation() {
  const outputDir = path.resolve("./output");
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir);
  }

  for (let i = 0; i < script.length; i++) {
    const line = script[i];
    const fileName = `${String(i + 1).padStart(2, "0")}_${line.speaker}.wav`;
    const filePath = path.join(outputDir, fileName);

    console.log(`Generating ${fileName}...`);

    const stream = await openai.chat.completions.create({
      model: "openai/gpt-audio-mini",
      modalities: ["text", "audio"],
      audio: { voice: line.voice, format: "pcm16" },
      stream: true,
      messages: [
        {
          role: "system",
          content: `Read the user's text out loud word-for-word. Do not add any extra words. Acting style: ${line.instructions}`
        },
        { role: "user", content: line.text }
      ]
    });

    const audioChunks = [];
    for await (const chunk of stream) {
      const audioData = chunk.choices?.[0]?.delta?.audio?.data;
      if (audioData) {
        audioChunks.push(Buffer.from(audioData, "base64"));
      }
    }

    const pcmBuffer = Buffer.concat(audioChunks);
    const wavBuffer = pcmToWav(pcmBuffer);
    await fs.promises.writeFile(filePath, wavBuffer);
  }

  console.log("✅ Dhammaan codadkii waxaa lagu kaydiyay galka /output!");
}

generateConversation().catch(console.error);
