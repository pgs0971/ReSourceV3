const Parser = require("rss-parser");

const parser = new Parser({
  headers: {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/120",
  },
});

exports.handler = async function (event) {
  const { query = "", type = "" } = event.queryStringParameters || {};

  let articles = [];

  try {
    /* ---------------------------------
       GOOGLE NEWS RSS (FREE)
    --------------------------------- */
    let searchTerm = "insurance OR reinsurance";

    if (type === "Major Loss") {
      searchTerm +=
        " (loss OR catastrophe OR hurricane OR wildfire OR flood OR cyber)";
    }

    if (type === "Mergers & Acquisitions") {
      searchTerm +=
        " (merger OR acquisition OR takeover OR agrees)";
    }

    if (query) {
      searchTerm += ` ${query}`;
    }

    const googleRSS = `https://news.google.com/rss/search?q=${encodeURIComponent(
      searchTerm
    )}&hl=en-GB&gl=GB&ceid=GB:en`;

    const googleFeed = await parser.parseURL(googleRSS);

    // Helper to categorise headlines. We replicate a simple keyword
    // matching here to avoid duplicating logic in the client. If the
    // title contains words related to corporate transactions we
    // categorise it as an M&A deal. If it contains words related to
    // losses or disasters we categorise it as a major loss. Otherwise
    // we fall back to "General".
    const classify = (title = "") => {
      const text = title.toLowerCase();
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
    };

    articles.push(
      ...googleFeed.items.map((item, index) => ({
        id: `gn-${index}`,
        title: item.title,
        link: item.link,
        pubDate: item.pubDate || item.isoDate || new Date().toISOString(),
        content: item.contentSnippet || "",
        source: "Google News",
        category: classify(item.title),
      }))
    );

    /* ---------------------------------
       HAGGIE PARTNERS – RSS (FREE)
    --------------------------------- */
    const haggieFeed = await parser.parseURL(
      "https://www.haggiepartners.com/feed/"
    );

    articles.push(
      ...haggieFeed.items.map((item, index) => ({
        id: `hp-${index}`,
        title: item.title,
        link: item.link,
        pubDate: item.pubDate || item.isoDate || new Date().toISOString(),
        content: item.contentSnippet || "",
        source: "Haggie Partners",
        category: classify(item.title),
      }))
    );

    /* ---------------------------------
       SORT & LIMIT
    --------------------------------- */
    // Filter out any malformed items lacking a title or link.
    articles = articles.filter((a) => a.title && a.link);
    // If the caller requested a specific type (category), only include
    // matching articles here. We accept type strings like "Major Loss"
    // or "Mergers & Acquisitions" from the query parameters.
    if (type) {
      articles = articles.filter((a) => a.category === type);
    }
    // Sort articles by publication date descending (newest first) and
    // limit to the most recent 50 results.
    articles = articles
      .sort(
        (a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime()
      )
      .slice(0, 50);

    return {
      statusCode: 200,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store, max-age=0",
      },
      body: JSON.stringify({ articles }),
    };
  } catch (error) {
    console.error("Function error:", error);

    return {
      statusCode: 500,
      body: JSON.stringify({
        error: "Failed to fetch news feeds",
      }),
    };
  }
};
