import { connectDB } from './mongodb';
import { Movie, User, Review, CachedMovie, Joke } from './models';

// Helper: Retry failed external API requests
async function fetchWithRetry(url: string, options: RequestInit = {}, retries = 2): Promise<Response> {
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await fetch(url, options);
      if (res.ok) return res;
    } catch (err) {
      if (i === retries) throw err;
    }
    await new Promise((r) => setTimeout(r, 500 * (i + 1)));
  }
  throw new Error('Codsiga API-ga wuu fashilmay isku dayo badan kadib.');
}

// TOOL 1: Database Chat Tool (MongoDB Safe Query)
export async function runMongoTool(params: {
  collection: 'movies' | 'users' | 'reviews';
  operation: 'find' | 'aggregate';
  query: Record<string, any> | any[];
}) {
  await connectDB();
  const { collection, operation, query } = params;

  const modelMap: Record<string, any> = { movies: Movie, users: User, reviews: Review };
  const TargetModel = modelMap[collection];
  if (!TargetModel) throw new Error('Collection aan jirin ayaa la doortay.');

  const rawStr = JSON.stringify(query);
  if (/\$where|\$out|\$merge|\$function/i.test(rawStr)) {
    throw new Error('Query-gan lama oggola ammaan awgeed.');
  }

  let results;
  if (operation === 'aggregate' && Array.isArray(query)) {
    results = await TargetModel.aggregate(query).limit(100);
  } else if (operation === 'find' && !Array.isArray(query)) {
    results = await TargetModel.find(query).select('-__v').limit(100).lean();
  } else {
    throw new Error('Qaabka query-ga iyo operation-ka isma waafaqsana.');
  }

  const cleanRows = JSON.parse(JSON.stringify(results));
  return { type: 'database', collection, rows: cleanRows };
}

// TOOL 2: Movie Database Tool (OMDb API + Cache + Recommendations + Partial Match)
export async function searchMovieTool(params: { title?: string; year?: string; genre?: string }) {
  await connectDB();
  const { title, year, genre } = params;

  // 1. Talooyin ku salaysan Genre ama Year (Recommendations)
  if (!title && (genre || year)) {
    const filter: any = {};
    if (genre) filter.genre = { $regex: genre, $options: 'i' };
    if (year) filter.year = Number(year);

    const recs = await Movie.find(filter).select('-_id -__v').sort({ rating: -1 }).limit(10).lean();
    return { type: 'database', collection: 'movies', rows: recs };
  }

  if (!title || title.trim().length === 0) {
    throw new Error('Fadlan geli magaca filimka aad raadinayso.');
  }

  // 2. Ka raadi Cache-ka MongoDB marka hore
  const cacheFilter: any = { title: { $regex: `^${title.trim()}$`, $options: 'i' } };
  if (year) cacheFilter.year = year;
  const cached = await CachedMovie.findOne(cacheFilter).lean();
  if (cached) {
    return { type: 'movie', source: 'cache', movie: JSON.parse(JSON.stringify(cached)) };
  }

  // 3. Ka soo qaado OMDb API (Exact match ?t=)
  const apiKey = process.env.OMDB_API_KEY;
  if (!apiKey) throw new Error('OMDB_API_KEY kuma jiro faylka .env');

  const exactUrl =
    'https://omdbapi.com' +
    encodeURIComponent(apiKey) +
    '&t=' +
    encodeURIComponent(title) +
    '&y=' +
    encodeURIComponent(year || '');

  const res = await fetchWithRetry(exactUrl);
  const data = await res.json();

  if (data.Response === 'True') {
    const saved = await CachedMovie.findOneAndUpdate(
      { imdbID: data.imdbID },
      {
        imdbID: data.imdbID,
        title: data.Title,
        year: data.Year,
        genre: data.Genre,
        plot: data.Plot,
        actors: data.Actors,
        runtime: data.Runtime,
        poster: data.Poster !== 'N/A' ? data.Poster : '',
        ratings: data.Ratings || [],
      },
      { upsert: true, new: true }
    ).lean();

    return { type: 'movie', source: 'omdb', movie: JSON.parse(JSON.stringify(saved)) };
  }

  // 4. Haddii la waayo exact title, isku day Partial Title Match (?s=)
  const searchUrl =
    'https://omdbapi.com' +
    encodeURIComponent(apiKey) +
    '&s=' +
    encodeURIComponent(title) +
    '&y=' +
    encodeURIComponent(year || '');

  const searchRes = await fetchWithRetry(searchUrl);
  const searchData = await searchRes.json();

  if (searchData.Response === 'True' && searchData.Search?.length > 0) {
    return { type: 'movie_list', results: searchData.Search.slice(0, 6) };
  }

  throw new Error(data.Error || 'Filimkaas lama helin (Movie not found).');
}

// TOOL 3: Dad Jokes Tool (icanhazdadjoke + Categories + DB Fallback + Keyword Search)
export async function getJokeTool(params: { keyword?: string; category?: 'dad' | 'programming' | 'general' }) {
  await connectDB();
  const { keyword, category = 'dad' } = params;
  const searchTerm = keyword || (category === 'programming' ? 'computer' : '');

  try {
    const headers = {
      Accept: 'application/json',
      'User-Agent': 'MyLibraryApp (https://github.com)',
    };

    let picked: { id: string; joke: string } | null = null;

    // 1. Isku day raadinta keyword-ka marka hore
    if (searchTerm) {
      const jokeSearchUrl = 'https://icanhazdadjoke.com' + encodeURIComponent(searchTerm) + '&limit=10';
      const searchRes = await fetchWithRetry(jokeSearchUrl, { headers });
      const searchData = await searchRes.json();
      if (Array.isArray(searchData.results) && searchData.results.length > 0) {
        picked = searchData.results[Math.floor(Math.random() * searchData.results.length)];
      }
    }

    // 2. Haddii keyword-ka waxba laga waayo, soo qaado Random Joke
    if (!picked) {
      const randomRes = await fetchWithRetry('https://icanhazdadjoke.com', { headers });
      const randomData = await randomRes.json();
      if (randomData.id && randomData.joke) {
        picked = { id: randomData.id, joke: randomData.joke };
      }
    }

    if (picked) {
      const saved = await Joke.findOneAndUpdate(
        { jokeId: picked.id },
        { $setOnInsert: { jokeId: picked.id, content: picked.joke, category } },
        { upsert: true, new: true }
      ).lean();

      return { type: 'joke', source: 'api', joke: JSON.parse(JSON.stringify(saved)) };
    }
  } catch (err) {
    console.error('Joke API Error:', err);
  }

  // 3. Fallback: Ka soo qaado MongoDB haddii API-gu dhaco
  let fallbackJokes = await Joke.find(
    searchTerm ? { content: { $regex: searchTerm, $options: 'i' } } : {}
  ).limit(10).lean();

  if (fallbackJokes.length === 0) {
    fallbackJokes = await Joke.find({}).limit(10).lean();
  }

  if (fallbackJokes.length > 0) {
    const chosen = fallbackJokes[Math.floor(Math.random() * fallbackJokes.length)];
    return { type: 'joke', source: 'database-fallback', joke: JSON.parse(JSON.stringify(chosen)) };
  }

  throw new Error('Kaftan lama helin (API-ga iyo Database-ka labaduba way madhan yihiin).');
}
