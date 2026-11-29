import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { connectDB } from '@/lib/mongodb';
import { ChatLog } from '@/lib/models';
import { runMongoTool, searchMovieTool, getJokeTool } from '@/lib/tools';

const openai = new OpenAI({
  baseURL: 'https://openrouter.ai/api/v1',
  apiKey: process.env.OPENROUTER_API_KEY,
});


const tools: OpenAI.Chat.Completions.ChatCompletionTool[] = [
  {
    type: 'function',
    function: {
      name: 'query_mongodb',
      description: 'Query MongoDB collections: movies(title, year, genre, rating, director, description), users(name, email, age, favorite_genre), reviews(movie_id, user_id, rating, comment, date). Use operation="find" with filter object, or operation="aggregate" with pipeline array (e.g. grouping/counting).',
      parameters: {
        type: 'object',
        properties: {
          collection: { type: 'string', enum: ['movies', 'users', 'reviews'] },
          operation: { type: 'string', enum: ['find', 'aggregate'] },
          query: { type: 'string', description: 'Valid JSON string for Mongoose filter object or aggregation pipeline array' },
        },
        required: ['collection', 'operation', 'query'],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'search_movie',
      description: 'Search movie details from OMDb API by title and optional year, or recommend movies by genre/year.',
      parameters: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          year: { type: 'string' },
          genre: { type: 'string' },
        },
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'get_joke',
      description: 'Get a joke by category (dad, programming, general) or search by keyword.',
      parameters: {
        type: 'object',
        properties: {
          keyword: { type: 'string' },
          category: { type: 'string', enum: ['dad', 'programming', 'general'] },
        },
      },
    },
  },
];

export async function POST(req: Request) {
  try {
    await connectDB();
    const { message } = await req.json();

    if (!message || typeof message !== 'string' || message.trim().length === 0) {
      return NextResponse.json({ error: 'Fadlan qor fariin sax ah.' }, { status: 400 });
    }

    await ChatLog.create({ role: 'user', content: message });

       const completion = await openai.chat.completions.create({
      model: 'openai/gpt-4o-mini', 
      messages: [

        {
          role: 'system',
          content: 'You are a helpful assistant with 3 tools: query_mongodb, search_movie, and get_joke. For counting by genre, use operation="aggregate" with [{"$group":{"_id":"$genre","total":{"$sum":1}}}].',
        },
        { role: 'user', content: message },
      ],
      tools,
      tool_choice: 'auto',
    });

      const msg = completion.choices.at(0)?.message;
    if (!msg) {
      throw new Error('Jawaab lagama helin AI-ga.');
    }

    if (msg.tool_calls && msg.tool_calls.length > 0) {
      const call = msg.tool_calls.at(0);
      if (!call || call.type !== 'function') {
        throw new Error('Nooca tool-ka lama aqoonsan.');
      }

      const args = JSON.parse(call.function.arguments);
      let result;

      if (call.function.name === 'query_mongodb') {

        result = await runMongoTool({
          collection: args.collection,
          operation: args.operation,
          query: JSON.parse(args.query),
        });
      } else if (call.function.name === 'search_movie') {
        result = await searchMovieTool(args);
      } else if (call.function.name === 'get_joke') {
        result = await getJokeTool(args);
      }

      await ChatLog.create({
        role: 'assistant',
        content: JSON.stringify(result),
        toolUsed: call.function.name,
      });

      return NextResponse.json({ reply: `Natiijada (${call.function.name}):`, data: result });
    }

       const replyText = msg.content || 'Sideen kuu caawiyaa?';
    await ChatLog.create({ role: 'assistant', content: replyText });
    return NextResponse.json({ reply: replyText, data: null });
  } catch (error: any) {

    const isNetworkError = error.message?.toLowerCase().includes('fetch failed') || error.cause;
    const friendlyMessage = isNetworkError
      ? 'Xiriirka internet-ka ama server-ka AI-ga ayaa go’ay. Fadlan hubi internet-kaaga oo mar kale isku day.'
      : error.message || 'Cilad farsamo ayaa dhacday.';

    return NextResponse.json({ error: friendlyMessage }, { status: 500 });
  }
}

