import Link from "next/link";

import {
  ArrowLeft,
  Sparkles,
} from "lucide-react";

import {
  RankingResults,
} from "@/components/ranking/RankingResults";

import { APP_CONFIG } from "@/lib/config/app";

interface SearchResultsPageProps {
  params: Promise<{
    taskId: string;
  }>;
}

export default async function SearchResultsPage({
  params,
}: SearchResultsPageProps) {
  const { taskId } = await params;

  return (
    <main className="min-h-screen bg-background text-foreground">
      <header className="border-border/60 border-b">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
          <Link
            href="/"
            className="flex items-center gap-2"
          >
            <div className="bg-primary text-primary-foreground flex h-10 w-10 items-center justify-center rounded-xl">
              <Sparkles className="h-5 w-5" />
            </div>

            <span className="text-xl font-bold tracking-tight">
              {APP_CONFIG.name}
            </span>
          </Link>

          <Link
            href="/"
            className="text-muted-foreground hover:text-foreground flex items-center gap-2 text-sm transition"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-6 py-10">
        <RankingResults taskId={taskId} />
      </div>
    </main>
  );
}