"use client";

import { useState } from "react";
import {
  Send,
  RotateCcw,
  ThumbsUp,
  ThumbsDown,
  Database,
  Film,
  Smile,
  Loader2,
  Sparkles,
} from "lucide-react";

export default function ChatbotApp() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pageMap, setPageMap] = useState<Record<number, number>>({});
  const PAGE_SIZE = 4;

  const sendMessage = async (text = input) => {
    if (!text.trim() || loading) return;
    setError(null);
    setMessages((prev) => [...prev, { role: "user", text }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);

      setMessages((prev) => [
        ...prev,
        { role: "bot", text: json.reply, data: json.data },
      ]);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const voteJoke = async (
    msgIdx: number,
    jokeId: string,
    vote: "up" | "down",
  ) => {
    const res = await fetch("/api/jokes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jokeId, vote }),
    });
    if (res.ok) {
      const updated = await res.json();
      setMessages((prev) =>
        prev.map((m, i) =>
          i === msgIdx ? { ...m, data: { ...m.data, joke: updated } } : m,
        ),
      );
    }
  };

  const seedDB = async () => {
    setLoading(true);
    await fetch("/api/seed");
    setLoading(false);
    alert("Sample Data waa lagu shubay MongoDB!");
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col max-w-4xl mx-auto p-4">
      {/* Header */}

      <header className="flex flex-wrap  justify-between items-center border-b border-slate-800 pb-4 mb-4 gap-2">
        <h1 className="text-xl font-bold text-emerald-400">
          Chatbot with three tools
        </h1>
        <p>MongoDB + Movies + Jokes Bot</p>
        <div className="flex gap-2">
          <button
            onClick={seedDB}
            className="text-xs bg-emerald-700 hover:bg-emerald-600 px-3 py-1.5 rounded-lg flex items-center gap-1"
          >
            <Sparkles size={14} /> Load Sample Data
          </button>
          <button
            onClick={() => {
              setMessages([]);
              setError(null);
              setPageMap({});
            }}
            className="text-xs bg-slate-800 hover:bg-slate-700 px-3 py-1.5 rounded-lg flex items-center gap-1"
          >
            <RotateCcw size={14} /> Clear / Reset
          </button>
        </div>
      </header>

      {/* Quick Test Buttons */}
      <div className="flex flex-wrap  gap-2 mb-4 text-xs">
        <button
          onClick={() => sendMessage("Show me all sci-fi movies")}
          className="bg-slate-800 hover:bg-emerald-600 px-3 py-1.5 rounded-full flex items-center gap-1"
        >
          <Database size={13} /> Sci-Fi Movies
        </button>
        <button
          onClick={() => sendMessage("Find users over 25")}
          className="bg-slate-800 hover:bg-emerald-600 px-3 py-1.5 rounded-full flex items-center gap-1"
        >
          <Database size={13} /> Users &gt; 25
        </button>
        <button
          onClick={() => sendMessage("Count total movies by genre")}
          className="bg-slate-800 hover:bg-emerald-600 px-3 py-1.5 rounded-full flex items-center gap-1"
        >
          <Database size={13} /> Count by Genre
        </button>

        <button
          onClick={() => sendMessage("Tell me a programming joke")}
          className="bg-slate-800 hover:bg-emerald-600 px-3 py-1.5 rounded-full flex items-center gap-1"
        >
          <Smile size={13} /> Programming Joke
        </button>
      </div>

      {/* Chat Messages */}
      <div className="flex-1 overflow-y-auto space-y-4 mb-4">
        {messages.map((m, idx) => {
          const page = pageMap[idx] || 1;
          const rows = m.data?.rows || [];
          const totalPages = Math.ceil(rows.length / PAGE_SIZE);
          const paginatedRows = rows.slice(
            (page - 1) * PAGE_SIZE,
            page * PAGE_SIZE,
          );

          return (
            <div
              key={idx}
              className={`p-4 rounded-xl ${m.role === "user" ? "bg-emerald-600 ml-auto max-w-md" : "bg-slate-900 border border-slate-800"}`}
            >
              <p className="text-sm">{m.text}</p>

              {/* 1. Database Table + Pagination */}
              {m.data?.type === "database" && (
                <div className="mt-3">
                  {rows.length === 0 ? (
                    <p className="text-xs text-slate-400">Xog lama helin.</p>
                  ) : (
                    <>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs text-left border-collapse">
                          <thead>
                            <tr className="bg-slate-800 text-emerald-300">
                              {Object.keys(paginatedRows[0]).map((k) => (
                                <th
                                  key={k}
                                  className="p-2 border border-slate-700"
                                >
                                  {k}
                                </th>
                              ))}
                            </tr>
                          </thead>

                          <tbody>
                            {paginatedRows.map((r: any, rIdx: number) => (
                              <tr
                                key={rIdx}
                                className="border-b border-slate-800"
                              >
                                {Object.values(r).map(
                                  (v: any, cIdx: number) => (
                                    <td
                                      key={cIdx}
                                      className="p-2 border border-slate-700"
                                    >
                                      {String(v)}
                                    </td>
                                  ),
                                )}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {totalPages > 1 && (
                        <div className="flex justify-between items-center mt-2 text-xs text-slate-400">
                          <span>
                            Page {page} / {totalPages}
                          </span>
                          <div className="flex gap-2">
                            <button
                              disabled={page <= 1}
                              onClick={() =>
                                setPageMap({ ...pageMap, [idx]: page - 1 })
                              }
                              className="px-2 py-1 bg-slate-800 rounded disabled:opacity-40"
                            >
                              Prev
                            </button>
                            <button
                              disabled={page >= totalPages}
                              onClick={() =>
                                setPageMap({ ...pageMap, [idx]: page + 1 })
                              }
                              className="px-2 py-1 bg-slate-800 rounded disabled:opacity-40"
                            >
                              Next
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>
              )}

              {/* 2. Movie Card (Single Movie with Lazy-loaded Poster) */}
              {m.data?.type === "movie" && (
                <div className="mt-3 flex flex-col sm:flex-row gap-4 bg-slate-800/70 p-3 rounded-lg">
                  {m.data.movie.poster && (
                    <img
                      src={m.data.movie.poster}
                      alt={m.data.movie.title}
                      loading="lazy"
                      className="w-28 h-40 object-cover rounded"
                    />
                  )}
                  <div className="text-xs space-y-1">
                    <h3 className="text-base font-bold text-amber-400">
                      {m.data.movie.title} ({m.data.movie.year})
                    </h3>
                    <p className="text-slate-400">
                      {m.data.movie.genre} • {m.data.movie.runtime} • Source:{" "}
                      {m.data.source}
                    </p>
                    <p className="text-slate-200">{m.data.movie.plot}</p>
                    <p className="text-slate-300">
                      <strong>Cast:</strong> {m.data.movie.actors}
                    </p>
                    {m.data.movie.ratings?.length > 0 && (
                      <p className="text-emerald-300">
                        <strong>Ratings:</strong>{" "}
                        {m.data.movie.ratings
                          .map((rt: any) => `${rt.Source}: ${rt.Value}`)
                          .join(" | ")}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* 2b. Partial Match Movie List */}
              {m.data?.type === "movie_list" && (
                <div className="mt-3 grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  {m.data.results.map((item: any) => (
                    <div
                      key={item.imdbID}
                      onClick={() =>
                        sendMessage(`Find movie ${item.Title} ${item.Year}`)
                      }
                      className="bg-slate-800 p-2 rounded cursor-pointer hover:border-emerald-500 border border-transparent"
                    >
                      {item.Poster !== "N/A" && (
                        <img
                          src={item.Poster}
                          alt={item.Title}
                          loading="lazy"
                          className="w-full h-32 object-cover rounded mb-1"
                        />
                      )}
                      <p className="font-semibold truncate">{item.Title}</p>
                      <p className="text-slate-400">{item.Year}</p>
                    </div>
                  ))}
                </div>
              )}

              {/* 3. Styled Dad Joke Card */}
              {m.data?.type === "joke" && (
                <div className="mt-3 bg-amber-500/10 border border-amber-500/30 p-3 rounded-lg">
                  <p className="text-sm italic text-amber-200">
                    "{m.data.joke.content}"
                  </p>
                  <div className="flex items-center gap-4 mt-2 text-xs text-slate-400">
                    <span className="capitalize">
                      Category: {m.data.joke.category} ({m.data.source})
                    </span>
                    <button
                      onClick={() => voteJoke(idx, m.data.joke.jokeId, "up")}
                      className="flex items-center gap-1 hover:text-emerald-400"
                    >
                      <ThumbsUp size={14} /> {m.data.joke.thumbsUp}
                    </button>
                    <button
                      onClick={() => voteJoke(idx, m.data.joke.jokeId, "down")}
                      className="flex items-center gap-1 hover:text-red-400"
                    >
                      <ThumbsDown size={14} /> {m.data.joke.thumbsDown}
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {loading && (
          <div className="flex items-center gap-2 text-emerald-400 text-sm">
            <Loader2 className="animate-spin" size={18} /> Waa la baarayaa...
          </div>
        )}

        {error && (
          <div className="p-3 bg-red-950 border border-red-700 text-red-200 rounded-lg text-sm">
            ⚠️ {error}
          </div>
        )}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="flex gap-15 py-"
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Weydii su'aal (tusaale: Get movies with rating above 8.5)..."
          className="flex-1 bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-emerald-500"
        />
        <button
          type="submit"
          disabled={loading}
          className="bg-emerald-600 hover:bg-emerald-500 px-5 rounded-xl flex items-center"
        >
          <Send size={18} />
        </button>
      </form>
    </div>
  );
}
