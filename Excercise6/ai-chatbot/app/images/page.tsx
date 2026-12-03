"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Sparkles } from "lucide-react";

interface GeneratedImage {
  id: string;
  alt_description: string | null;
  urls: {
    small: string;
    regular: string;
  };
}

export default function ImageSearchPage() {
  const [query, setQuery] = useState("");
  const [images, setImages] = useState<GeneratedImage[]>([]);
  const [loading, setLoading] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/images?query=${encodeURIComponent(query)}`);
      const data = await res.json();

      if (!res.ok) {
        alert(data.error || "Sawirka lama samayn karin");
        return;
      }

      if (Array.isArray(data) && data.length > 0) {
        setImages((prev) => [...data, ...prev]);
      }
    } catch {
      alert("Cilad ayaa ku timid xiriirka server-ka");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <h1 className="text-2xl font-bold">OpenRouter AI Image Generator</h1>

      <form onSubmit={handleSearch} className="flex gap-2">
        <Input
          placeholder="Sharax sawirka aad rabto in OpenRouter kuu sameeyo..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          disabled={loading}
        />
        <Button type="submit" disabled={loading}>
          <Sparkles className="h-4 w-4 mr-2" />
          {loading ? "Samaynaya..." : "Samee Sawir"}
        </Button>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
        {images.map((img) => (
          <a
            key={img.id}
            href={img.urls.regular}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-xl overflow-hidden border bg-muted block shadow-sm"
          >
            <img
              src={img.urls.small}
              alt={img.alt_description || "AI Image"}
              className="w-full h-64 object-cover hover:scale-105 transition-transform"
            />
          </a>
        ))}
      </div>
    </div>
  );
}
