import OpenAI from 'openai';
import dotenv from 'dotenv';
import readline from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';

dotenv.config();

const openrouter = new OpenAI({
    baseURL: 'https://openrouter.ai/api/v1',
    apiKey: process.env.open_api_key,
});





const generateOutline = async (topic, temperature = 0.2) => {
    const stream = await openrouter.chat.completions.create({
        model: 'openai/gpt-4o-mini',
        messages: [
            { role: 'system', content: 'You are a helpful content assistant. Create a clear, structured blog post outline.' },
            { role: 'user', content: `Create a blog post outline about: ${topic}` }
        ],
        temperature: temperature,
        max_tokens: 200,
        stream: true,
    });

    console.log('\n--- Blog Post Outline ---\n');
    let fullOutline = '';
    for await (const chunk of stream) {
       const content = chunk.choices[0]?.delta?.content || '';

        if (content) {
            process.stdout.write(content);
            fullOutline += content;
        }
    }
    console.log('\n\n--- Stream Complete ---\n');
    return fullOutline;
};


const summarizeOutline = async (outline) => {
    const response = await openrouter.chat.completions.create({
        model: 'openai/gpt-4o-mini',
        messages: [
            { role: 'user', content: `Summarize this blog outline in exactly 2 sentences:\n\n${outline}` }
        ],
        temperature: 0.2, 
        max_tokens: 150,
    });

    return response.choices[0].message.content;

};

const answerFollowUp = async (topic, outline, question, temperature = 0.5) => {
    const response = await openrouter.chat.completions.create({
        model: 'openai/gpt-4o-mini',
        messages: [
            { role: 'system', content: `You are a helpful assistant answering follow-up questions about "${topic}". Use this outline as context:\n${outline}` },
            { role: 'user', content: question }
        ],
        temperature: temperature,
    });

   return response.choices[0].message.content;

};

// --- Barnaamijka oo shaqeynaya (Main App) ---
const rl = readline.createInterface({ input, output });

try {
    // Tallaabada 1: Weydii mawduuca iyo nooca qoraalka
    const topic = await rl.question('Geli mawduuca Blog-ga (Topic): ');
    const style = await rl.question('Ma rabtaa qoraal hal-abuur leh (creative) mise xaqiiqo ah (factual)? ');
    const temp = style.toLowerCase().includes('creative') ? 0.8 : 0.2;

    // Tallaabada 2 & 3: Samee Outline adigoo isticmaalaya Streaming
    const outline = await generateOutline(topic, temp);

    // Tallaabada 4: Soo koob Outline-ka 2 jumladood
    console.log('Diyaarinta soo koobista (Summary)...');
    const summary = await summarizeOutline(outline);
    console.log('\n--- Summary (2 Sentences) ---');
    console.log(summary);

    // Tallaabada 5: Su'aalo daba-gal ah 
    console.log('\nWaad weydiin kartaa su\'aalo kale oo ku saabsan mawduucan (qor "exit" si aad u baxdo).');
    while (true) {
        const question = await rl.question('\nSu\'aashaada: ');
        if (question.toLowerCase() === 'exit') break;

        const answer = await answerFollowUp(topic, outline, question, temp);
        console.log('\nJawaab:', answer);
    }
} finally {
    rl.close();
}
