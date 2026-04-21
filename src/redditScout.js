/**
 * RedditScout - A subreddit targeting scout for GTM engagement
 *
 * Build a tool that identifies the best subreddits and posts to engage with
 * for promoting an AI-powered SEO blogging platform.
 *
 * Reddit has public .json endpoints that require no authentication:
 *   - https://www.reddit.com/r/{subreddit}/hot.json
 *   - https://www.reddit.com/r/{subreddit}/search.json?q={query}
 *   - Requires a User-Agent header
 *
 * Implement all methods below according to the README specifications.
 */
class RedditScout {
  constructor() {
    this.targeting = {
      subreddits: [],
      keywords: [],
      filters: {},
    };
    this.headers = {
      'User-Agent': 'RedditScout/1.0 (+https://nextdev.ai)',
      Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    };
  }

  /**
   * Define the targeting strategy for this scout.
   *
   * @param {Object} config - Targeting configuration
   * @param {string[]} config.subreddits - List of subreddits to target
   * @param {string[]} config.keywords - Keywords to search for
   * @param {Object} [config.filters] - Optional filters (minScore, timeRange, etc.)
   * @throws {Error} If config is invalid (e.g., empty subreddits array)
   */
  setTargeting(config) {
    const safeConfig = config || {};
    const subreddits = Array.isArray(safeConfig.subreddits) ? safeConfig.subreddits : [];
    const keywords = Array.isArray(safeConfig.keywords) ? safeConfig.keywords : [];
    const filters = safeConfig.filters && typeof safeConfig.filters === 'object' ? safeConfig.filters : {};

    if (subreddits.length === 0) {
      throw new Error('setTargeting requires at least one subreddit');
    }

    this.targeting = {
      subreddits,
      keywords,
      filters,
    };
  }

  /**
   * Fetch posts from a subreddit using Reddit's public .json API.
   *
   * @param {string} subreddit - Subreddit name (without r/ prefix)
   * @param {Object} [options] - Fetch options
   * @param {string} [options.sort='hot'] - Sort order: 'hot', 'new', 'top'
   * @param {number} [options.limit=25] - Number of posts to fetch
   * @returns {Promise<Object[]>} Array of post objects with fields:
   *   title, score, author, num_comments, created_utc, permalink, subreddit, selftext
   */
  async fetchSubredditPosts(subreddit, options = {}) {
    const sort = ['hot', 'new', 'top'].includes(options.sort) ? options.sort : 'hot';
    const limit = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : 25;
    const safeSubreddit = String(subreddit || '').trim();

    if (!safeSubreddit) {
      return [];
    }

    const url = `https://www.reddit.com/r/${encodeURIComponent(safeSubreddit)}/${sort}.json?limit=${limit}`;

    try {
      const response = await fetch(url, { headers: this.headers });
      if (!response.ok) {
        return [];
      }

      const payload = await response.json();
      return this.normalizePosts(payload);
    } catch (error) {
      return [];
    }
  }

  /**
   * Search Reddit posts matching a query.
   *
   * @param {string} query - Search query string
   * @param {Object} [options] - Search options
   * @param {string} [options.sort='relevance'] - Sort: 'relevance', 'hot', 'top', 'new'
   * @param {string} [options.time='week'] - Time filter: 'hour', 'day', 'week', 'month', 'year', 'all'
   * @param {number} [options.limit=25] - Number of results
   * @returns {Promise<Object[]>} Array of post objects (same shape as fetchSubredditPosts)
   */
  async searchPosts(query, options = {}) {
    const sort = ['relevance', 'hot', 'top', 'new'].includes(options.sort) ? options.sort : 'relevance';
    const time = ['hour', 'day', 'week', 'month', 'year', 'all'].includes(options.time) ? options.time : 'week';
    const limit = Number.isInteger(options.limit) && options.limit > 0 ? options.limit : 25;
    const safeQuery = String(query || '').trim();

    if (!safeQuery) {
      return [];
    }

    const params = new URLSearchParams({
      q: safeQuery,
      sort,
      t: time,
      limit: String(limit),
    });
    const url = `https://www.reddit.com/search.json?${params.toString()}`;

    try {
      const response = await fetch(url, { headers: this.headers });
      if (!response.ok) {
        return [];
      }

      const payload = await response.json();
      return this.normalizePosts(payload);
    } catch (error) {
      return [];
    }
  }

  /**
   * Score a post's relevance for GTM engagement (0-100).
   *
   * Consider factors like: engagement (upvotes, comments), recency,
   * keyword relevance to SEO/blogging/content marketing, subreddit relevance, etc.
   *
   * @param {Object} post - A post object from fetchSubredditPosts or searchPosts
   * @returns {number} Relevance score from 0 to 100
   */
  scorePost(post) {
    if (!post || typeof post !== 'object') return 0;

    const score = Number(post.score) || 0;
    const comments = Number(post.num_comments) || 0;
    const createdUtc = Number(post.created_utc) || 0;
    const title = String(post.title || '').toLowerCase();
    const body = String(post.selftext || '').toLowerCase();
    const subreddit = String(post.subreddit || '').toLowerCase();
    const text = `${title} ${body}`;

    const engagement = Math.min(50, Math.log10(Math.max(score, 0) + 1) * 12 + Math.log10(Math.max(comments, 0) + 1) * 10);

    const nowUtc = Math.floor(Date.now() / 1000);
    const ageHours = createdUtc > 0 ? (nowUtc - createdUtc) / 3600 : 9999;
    let recency = 0;
    if (ageHours <= 24) recency = 20;
    else if (ageHours <= 24 * 7) recency = 14;
    else if (ageHours <= 24 * 30) recency = 8;
    else recency = 3;

    const highIntentTerms = ['seo', 'blog', 'blogging', 'content marketing', 'keyword', 'organic traffic', 'ai writing', 'ai blog'];
    const keywordHits = highIntentTerms.reduce((count, term) => (text.includes(term) ? count + 1 : count), 0);
    const keywordRelevance = Math.min(20, keywordHits * 4);

    const fitSubreddits = ['seo', 'blogging', 'content_marketing', 'entrepreneur', 'startups', 'smallbusiness', 'marketing', 'juststart'];
    const subredditFit = fitSubreddits.includes(subreddit) ? 10 : 5;

    const total = engagement + recency + keywordRelevance + subredditFit;
    return Math.max(0, Math.min(100, Math.round(total)));
  }

  /**
   * Execute the configured targeting strategy and generate a report.
   *
   * This method should:
   * 1. Fetch posts from each configured subreddit
   * 2. Search for each configured keyword
   * 3. Score all discovered posts
   * 4. Return a structured report sorted by relevance
   *
   * @returns {Promise<Object>} Report object with shape:
   *   {
   *     subreddits: string[],     // which subreddits were targeted
   *     keywords: string[],       // which keywords were searched
   *     posts: Object[],          // all posts found, each with a `relevanceScore` field, sorted desc
   *     totalPosts: number,       // total posts found
   *     generatedAt: string       // ISO timestamp
   *   }
   */
  async generateReport() {
    const { subreddits, keywords } = this.targeting;

    const subredditPromises = subreddits.map((subreddit) => this.fetchSubredditPosts(subreddit, { sort: 'hot', limit: 25 }));
    const keywordPromises = keywords.map((keyword) => this.searchPosts(keyword, { sort: 'relevance', time: 'week', limit: 25 }));

    const [subredditResults, keywordResults] = await Promise.all([
      Promise.all(subredditPromises),
      Promise.all(keywordPromises),
    ]);

    const allPosts = [...subredditResults.flat(), ...keywordResults.flat()];

    const dedupedMap = new Map();
    for (const post of allPosts) {
      const key = post.permalink || `${post.subreddit}:${post.title}`;
      if (!dedupedMap.has(key)) {
        dedupedMap.set(key, post);
      }
    }

    const scoredPosts = Array.from(dedupedMap.values())
      .map((post) => ({
        ...post,
        relevanceScore: this.scorePost(post),
      }))
      .sort((a, b) => b.relevanceScore - a.relevanceScore);

    return {
      subreddits: [...subreddits],
      keywords: [...keywords],
      posts: scoredPosts,
      totalPosts: scoredPosts.length,
      generatedAt: new Date().toISOString(),
    };
  }

  normalizePosts(payload) {
    const children = payload && payload.data && Array.isArray(payload.data.children) ? payload.data.children : [];

    return children
      .map((item) => item && item.data)
      .filter(Boolean)
      .map((data) => ({
        title: data.title || '',
        score: Number(data.score) || 0,
        author: data.author || '',
        num_comments: Number(data.num_comments) || 0,
        created_utc: Number(data.created_utc) || 0,
        permalink: data.permalink || '',
        subreddit: data.subreddit || '',
        selftext: data.selftext || '',
      }));
  }
}

module.exports = RedditScout;
