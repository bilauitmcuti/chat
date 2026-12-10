/** Live docs URL. The page body is fetched per question and is not stored in the repo. */
export const MCP_SERVER_DOCS_URL = "https://docs.bilauitmcuti.com/mcp-server.md";

const CACHE_TTL_MS = 15 * 60 * 1000;
const MAX_DOCS_CHARS = 24_000;

interface DocsCache {
  markdown: string;
  fetchedAt: number;
}

let cache: DocsCache | null = null;

export function resetMcpDocsCacheForTests(): void {
  cache = null;
}

function stripMintlifyPreamble(markdown: string): string {
  const heading = markdown.search(/^# MCP Server\b/m);
  if (heading > 0) return markdown.slice(heading).trim();
  return markdown.trim();
}

export interface McpServerDocs {
  ok: boolean;
  sourceUrl: string;
  markdown: string | null;
}

/**
 * Fetch the published MCP guide. A short memory cache only skips a repeat fetch.
 * A failed fetch never falls back to a saved copy of the page.
 */
export async function loadMcpServerDocs(options?: {
  fetchImpl?: typeof fetch;
  now?: number;
}): Promise<McpServerDocs> {
  const now = options?.now ?? Date.now();
  if (cache && now - cache.fetchedAt < CACHE_TTL_MS) {
    return {
      ok: true,
      sourceUrl: MCP_SERVER_DOCS_URL,
      markdown: cache.markdown,
    };
  }

  const fetchImpl = options?.fetchImpl ?? fetch;
  try {
    const response = await fetchImpl(MCP_SERVER_DOCS_URL, {
      headers: { accept: "text/markdown, text/plain;q=0.9, */*;q=0.1" },
    });
    if (!response.ok) {
      return { ok: false, sourceUrl: MCP_SERVER_DOCS_URL, markdown: null };
    }
    const raw = await response.text();
    let markdown = stripMintlifyPreamble(raw);
    if (!/^# MCP Server\b/m.test(markdown)) {
      return { ok: false, sourceUrl: MCP_SERVER_DOCS_URL, markdown: null };
    }
    if (markdown.length > MAX_DOCS_CHARS) {
      markdown = `${markdown.slice(0, MAX_DOCS_CHARS)}\n...[truncated]`;
    }
    cache = { markdown, fetchedAt: now };
    return { ok: true, sourceUrl: MCP_SERVER_DOCS_URL, markdown };
  } catch {
    return { ok: false, sourceUrl: MCP_SERVER_DOCS_URL, markdown: null };
  }
}
