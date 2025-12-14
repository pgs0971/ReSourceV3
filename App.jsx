import { useEffect, useState, useMemo } from "react";

// Utility to categorise a news headline based on simple keyword matching.
// Articles mentioning mergers, acquisitions or takeovers will be tagged as
// "Mergers & Acquisitions", while headlines mentioning losses or disasters
// are labelled "Major Loss". Anything else defaults to "General".
function classifyArticle(title) {
  const text = (title || "").toLowerCase();
  if (/\b(merger|acquisition|takeover|agrees)\b/.test(text)) {
    return "Mergers & Acquisitions";
  }
  if (
    /\b(loss|catastrophe|hurricane|wildfire|flood|cyber|earthquake|typhoon)\b/.test(
      text
    )
  ) {
    return "Major Loss";
  }
  return "General";
}

export default function App() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [type, setType] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("desc");

  // Fetch articles from the serverless function. Accepts optional
  // search and type parameters. When called without params it
  // retrieves the latest 50 insurance and reinsurance headlines.
  const fetchArticles = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (query) params.set("query", query);
      if (type) params.set("type", type);
      const url = `/api/get-news${params.toString() ? "?" + params.toString() : ""}`;
      const res = await fetch(url);
      const data = await res.json();
      const rawItems = Array.isArray(data) ? data : data.articles || [];
      const articles = rawItems.map((a) => ({
        ...a,
        // Use the server provided category when available, otherwise derive
        // it on the client.
        category: a.category || classifyArticle(a.title),
      }));
      setItems(articles);
    } catch (err) {
      // If fetch fails, clear the items so the UI shows a friendly message.
      setItems([]);
    } finally {
      setLoading(false);
    }
  };

  // Initial load on mount and when the type filter changes. We avoid
  // refetching on every keystroke in the search box to prevent
  // spamming the API; instead the search is triggered by a form submit.
  useEffect(() => {
    fetchArticles();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [type]);

  // Handle form submission for the search bar.
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    fetchArticles();
  };

  // Memoised sorting of items based on the sort order. Sorting is done
  // client side since the API always returns the newest articles first.
  const sortedItems = useMemo(() => {
    const sorted = [...items];
    sorted.sort((a, b) => {
      const timeA = new Date(a.pubDate).getTime();
      const timeB = new Date(b.pubDate).getTime();
      return sort === "asc" ? timeA - timeB : timeB - timeA;
    });
    return sorted;
  }, [items, sort]);

  return (
    <div className="flex flex-col min-h-screen bg-black text-green-400 font-mono">
      {/* Header with title, search bar and filters */}
      <header className="p-4 border-b border-green-600">
        <h1 className="text-2xl font-bold mb-2">Re:Source Intelligence</h1>
        <form
          onSubmit={handleSearchSubmit}
          className="flex flex-col sm:flex-row gap-2 items-start sm:items-end"
        >
          <div className="flex flex-col">
            <label htmlFor="search" className="text-sm mb-1">
              Search articles
            </label>
            <input
              id="search"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Enter keywords…"
              className="px-2 py-1 rounded bg-black border border-green-600 placeholder-green-600 text-green-200 focus:outline-none focus:border-green-400"
            />
          </div>
          <div className="flex flex-col">
            <label htmlFor="type" className="text-sm mb-1">
              Category
            </label>
            <select
              id="type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="px-2 py-1 rounded bg-black border border-green-600 text-green-200 focus:outline-none focus:border-green-400"
            >
              <option value="">All</option>
              <option value="Major Loss">Major Loss</option>
              <option value="Mergers & Acquisitions">Mergers & Acquisitions</option>
            </select>
          </div>
          <div className="flex flex-col">
            <label htmlFor="sort" className="text-sm mb-1">
              Sort
            </label>
            <select
              id="sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="px-2 py-1 rounded bg-black border border-green-600 text-green-200 focus:outline-none focus:border-green-400"
            >
              <option value="desc">Newest first</option>
              <option value="asc">Oldest first</option>
            </select>
          </div>
          <button
            type="submit"
            className="mt-6 sm:mt-0 px-4 py-2 rounded bg-green-600 text-black font-semibold hover:bg-green-500 focus:outline-none"
          >
            Search
          </button>
        </form>
      </header>

      {/* Main content area */}
      <main className="flex-1 overflow-auto p-4 pb-32">
        {loading && (
          <p className="text-green-500 animate-pulse">Loading articles…</p>
        )}
        {!loading && sortedItems.length === 0 && (
          <p className="text-green-500">No articles found matching the criteria.</p>
        )}
        {!loading &&
          sortedItems.map((article) => (
            <article
              key={article.id}
              className="border border-green-700 p-4 rounded mb-4 bg-gray-900/50"
            >
              <div className="flex flex-col sm:flex-row sm:justify-between">
                <h2 className="text-lg font-semibold text-green-300">
                  {article.title}
                </h2>
                <span className="text-sm text-green-500 whitespace-nowrap mt-2 sm:mt-0">
                  {new Date(article.pubDate).toLocaleDateString("en-GB", {
                    day: "2-digit",
                    month: "2-digit",
                    year: "numeric",
                  })}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <span
                  className={`inline-block px-2 py-1 text-xs font-semibold rounded ${
                    article.category === "Major Loss"
                      ? "bg-red-700 text-red-200"
                      : article.category === "Mergers & Acquisitions"
                      ? "bg-blue-700 text-blue-200"
                      : "bg-green-700 text-green-200"
                  }`}
                >
                  {article.category}
                </span>
                <span className="text-xs text-green-400">
                  Source: {article.source}
                </span>
              </div>
              <p className="mt-2 text-sm text-green-200">
                {article.content || "No summary available."}
              </p>
              <a
                href={article.link}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-block text-green-400 underline hover:text-green-200"
              >
                Read original
              </a>
            </article>
          ))}
      </main>

      {/* Bottom ticker for continuous headlines. We use the same ticker styles
          defined in index.css. */}
      <footer className="ticker-wrap">
        <div className="ticker-move text-lg">
          {loading && <span>Loading latest insurance and reinsurance news…</span>}
          {!loading && items.length === 0 && (
            <span>No headlines available at this time.</span>
          )}
          {!loading &&
            items.length > 0 &&
            items.map((item, idx) => (
              <span key={idx} className="ticker-item">
                {item.title} &nbsp;|&nbsp;
              </span>
            ))}
        </div>
      </footer>
    </div>
  );
}