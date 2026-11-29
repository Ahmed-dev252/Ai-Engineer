import mongoose, { Schema, models, model } from 'mongoose';

// 1. Movies Collection
const MovieSchema = new Schema({
  title: { type: String, required: true, index: true },
  year: { type: Number, required: true, index: true },
  genre: { type: String, required: true, index: true },
  rating: { type: Number, required: true, min: 0, max: 10, index: true },
  director: { type: String, required: true },
  description: { type: String, required: true },
});

// 2. Users Collection
const UserSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  age: { type: Number, required: true, min: 1, index: true },
  favorite_genre: { type: String, required: true },
});

// 3. Reviews Collection
const ReviewSchema = new Schema({
  movie_id: { type: Schema.Types.ObjectId, ref: 'Movie', required: true, index: true },
  user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  rating: { type: Number, required: true, min: 0, max: 10 },
  comment: { type: String, required: true },
  date: { type: Date, default: Date.now },
});

// 4. Cached OMDb Responses
const CachedMovieSchema = new Schema({
  imdbID: { type: String, required: true, unique: true },
  title: { type: String, required: true, index: true },
  year: { type: String, index: true },
  genre: { type: String, index: true },
  plot: String,
  actors: String,
  runtime: String,
  poster: String,
  ratings: { type: Array, default: [] },
  createdAt: { type: Date, default: Date.now },
});

// 5. Jokes Collection (Cache + Fallback + Ratings)
const JokeSchema = new Schema({
  jokeId: { type: String, required: true, unique: true },
  content: { type: String, required: true, index: 'text' },
  category: { type: String, enum: ['dad', 'programming', 'general'], default: 'dad', index: true },
  thumbsUp: { type: Number, default: 0 },
  thumbsDown: { type: Number, default: 0 },
});

// 6. Conversation History, User Preferences & Tool Usage
const ChatLogSchema = new Schema({
  role: { type: String, enum: ['user', 'assistant'], required: true },
  content: { type: String, required: true },
  toolUsed: { type: String, default: null },
  userPreference: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
});

export const Movie = models.Movie || model('Movie', MovieSchema);
export const User = models.User || model('User', UserSchema);
export const Review = models.Review || model('Review', ReviewSchema);
export const CachedMovie = models.CachedMovie || model('CachedMovie', CachedMovieSchema);
export const Joke = models.Joke || model('Joke', JokeSchema);
export const ChatLog = models.ChatLog || model('ChatLog', ChatLogSchema);
