import { NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import { Movie, User, Review, Joke } from '@/lib/models';

export async function GET() {
  await connectDB();

  await Movie.deleteMany({});
  await User.deleteMany({});
  await Review.deleteMany({});

  const movies = await Movie.insertMany([
    { title: 'Inception', year: 2010, genre: 'Sci-Fi', rating: 8.8, director: 'Christopher Nolan', description: 'Dream-sharing corporate espionage.' },
    { title: 'Interstellar', year: 2014, genre: 'Sci-Fi', rating: 8.7, director: 'Christopher Nolan', description: 'Explorers travel through a wormhole.' },
    { title: 'The Matrix', year: 1999, genre: 'Sci-Fi', rating: 8.7, director: 'Wachowskis', description: 'A hacker discovers simulated reality.' },
    { title: 'The Dark Knight', year: 2008, genre: 'Action', rating: 9.0, director: 'Christopher Nolan', description: 'Batman battles the Joker.' },
    { title: 'Parasite', year: 2019, genre: 'Thriller', rating: 8.5, director: 'Bong Joon-ho', description: 'Class struggle between two families.' },
    { title: 'Gladiator', year: 2000, genre: 'Action', rating: 8.5, director: 'Ridley Scott', description: 'A Roman general seeks vengeance.' },
  ]);

  const users = await User.insertMany([
    { name: 'Amina Ali', email: 'amina@example.com', age: 28, favorite_genre: 'Sci-Fi' },
    { name: 'Omar Hassan', email: 'omar@example.com', age: 22, favorite_genre: 'Action' },
    { name: 'Hodan Farah', email: 'hodan@example.com', age: 31, favorite_genre: 'Thriller' },
  ]);

   await Review.insertMany([
    { movie_id: movies[0]._id, user_id: users[0]._id, rating: 9.0, comment: 'Masterpiece!' },
    { movie_id: movies[3]._id, user_id: users[1]._id, rating: 9.5, comment: 'Best action movie ever.' },
  ]);

  await Joke.findOneAndUpdate(
    { jokeId: 'local-1' },
    { jokeId: 'local-1', content: 'Why do programmers prefer dark mode? Because light attracts bugs.', category: 'programming' },
    { upsert: true }
  );

  return NextResponse.json({ message: 'Sample data waa lagu shubay MongoDB!' });
}
