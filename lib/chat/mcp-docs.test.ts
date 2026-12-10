import { afterEach, describe, expect, it, vi } from "vitest";
import { buildMcpDocsSystemPrompt } from "@/lib/chat/chat-prompt";
import {
  loadMcpServerDocs,
  MCP_SERVER_DOCS_URL,
  resetMcpDocsCacheForTests,
} from "@/lib/chat/mcp-docs";

const PAGE = ["> ## Documentation Index", "", "# MCP Server", "", "Remote URL https://mcp.bilauitmcuti.com/mcp"].join(
  "\n"
);

afterEach(() => {
  resetMcpDocsCacheForTests();
});

describe("loadMcpServerDocs", () => {
  it("fetches the live page, drops the index preamble, and caches it", async () => {
    const fetchImpl = vi.fn(async () => new Response(PAGE, { status: 200 }));
    const first = await loadMcpServerDocs({ fetchImpl, now: 1_000 });
    const second = await loadMcpServerDocs({ fetchImpl, now: 2_000 });

    expect(first.ok).toBe(true);
    expect(first.sourceUrl).toBe(MCP_SERVER_DOCS_URL);
    expect(first.markdown?.startsWith("# MCP Server")).toBe(true);
    expect(first.markdown).not.toContain("Documentation Index");
    expect(second.markdown).toBe(first.markdown);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(fetchImpl).toHaveBeenCalledWith(
      MCP_SERVER_DOCS_URL,
      expect.objectContaining({ headers: expect.any(Object) })
    );
  });

  it("does not keep a saved copy when a later fetch fails", async () => {
    const fetchImpl = vi
      .fn()
      .mockResolvedValueOnce(new Response(PAGE, { status: 200 }))
      .mockResolvedValueOnce(new Response("nope", { status: 500 }));

    const ok = await loadMcpServerDocs({ fetchImpl, now: 0 });
    expect(ok.ok).toBe(true);

    const failed = await loadMcpServerDocs({ fetchImpl, now: 16 * 60 * 1000 });
    expect(failed.ok).toBe(false);
    expect(failed.markdown).toBeNull();
    expect(failed.sourceUrl).toBe(MCP_SERVER_DOCS_URL);
  });

  it("caps a very long page before the model reads it", async () => {
    const huge = `# MCP Server\n${"word ".repeat(6_000)}`;
    const fetchImpl = vi.fn(async () => new Response(huge, { status: 200 }));
    const result = await loadMcpServerDocs({ fetchImpl, now: 9_000 });
    expect(result.ok).toBe(true);
    expect(result.markdown?.endsWith("...[truncated]")).toBe(true);
    expect((result.markdown ?? "").length).toBeLessThan(huge.length);
  });

  it("reports failure when the page cannot be read", async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error("network");
    });
    const result = await loadMcpServerDocs({ fetchImpl, now: 5_000 });
    expect(result).toEqual({
      ok: false,
      sourceUrl: MCP_SERVER_DOCS_URL,
      markdown: null,
    });
  });
});

describe("buildMcpDocsSystemPrompt", () => {
  it("tells the model to answer from the fetched page", () => {
    const prompt = buildMcpDocsSystemPrompt("10 Dec 2026", "# MCP Server\nSign in with Google.");
    expect(prompt).toContain(MCP_SERVER_DOCS_URL);
    expect(prompt).toContain("Do not invent setup.");
    expect(prompt).toContain("# MCP Server");
    expect(prompt).toContain("Sign in with Google.");
    expect(prompt).not.toContain("uitm-info.json");
  });

  it("forbids invented setup when the page could not be read", () => {
    const prompt = buildMcpDocsSystemPrompt("10 Dec 2026", null);
    expect(prompt).toContain(MCP_SERVER_DOCS_URL);
    expect(prompt).toContain("could not be read");
    expect(prompt).toContain("Do not invent");
  });
});
