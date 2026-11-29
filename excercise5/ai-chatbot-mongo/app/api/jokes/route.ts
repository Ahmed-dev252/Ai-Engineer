import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { Joke } from '@/lib/models';

export async function POST(req: Request) {
  try {
    await connectDB();
    const { jokeId, vote } = await req.json();
    const update = vote === 'up' ? { $inc: { thumbsUp: 1 } } : { $inc: { thumbsDown: 1 } };
    const updated = await Joke.findOneAndUpdate({ jokeId }, update, { new: true });
    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
