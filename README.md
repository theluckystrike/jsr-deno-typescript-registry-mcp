# jsr-deno-typescript-registry-mcp

Live JSR TypeScript and Deno package registry lookups for package search, metadata, runtime compatibility, version history, and provenance quality scores over Model Context Protocol (MCP). TypeScript teams, runtime engineers, and AppSec reviewers can query `jsr.io/api` for Deno, Node, Bun, browser, and Cloudflare Workers support plus Rekor transparency log IDs with zero API keys and zero sign-up. It connects right away.

## Hosted endpoint

Point any Streamable HTTP MCP client at the free hosted Cloudflare Worker endpoint.

```text
https://jsr-deno-typescript-registry-mcp.lipmichal.workers.dev/mcp
```

## Available tools

| Tool | Purpose |
| --- | --- |
| `search_jsr_packages` | Search JSR packages by keyword with latest versions, runtimes, and scores |
| `get_jsr_package` | Fetch JSR package metadata, GitHub links, and runtime compatibility matrix |
| `list_jsr_package_versions` | List published versions with yanked flags and Rekor provenance log IDs |
| `get_jsr_package_score` | Inspect quality scores covering documentation coverage, fast-check, and provenance |
| `list_jsr_scope_packages` | List all TypeScript packages published under a JSR scope such as `@std` |

## Client configuration

Add the remote URL to Claude Desktop, Cursor, or VS Code MCP settings.

```json
{
  "mcpServers": {
    "jsr-deno-typescript-registry": {
      "url": "https://jsr-deno-typescript-registry-mcp.lipmichal.workers.dev/mcp"
    }
  }
}
```

## Run locally over stdio

You can also run the server locally on Node 20 or newer over stdio.

```bash
npm install
npm run build
npm start
```

## Compliance and reliability

Every upstream request queries `jsr.io/api` with a polite `User-Agent` header (`mcpstamp-jsr/1.0 (hello@mcpstamp.com)`), a hard 12-second timeout, and automatic retry on transient 5xx or 429 errors. Cloudflare edge caching applies only to HTTP 2xx responses, so upstream faults don't linger in cache. All five tools declare read-only, non-destructive, idempotent, open-world annotations, and the Worker negotiates newer MCP protocol headers cleanly.

## More MCP Servers and Readiness Check

This server belongs to the public MCP directory maintained by MCPStamp and Zovo.

- [Free live-data MCP directory](https://www.mcpstamp.com/free-servers/) with hosted keyless endpoints and client setup guides.
- [Free MCP readiness checker](https://www.mcpstamp.com/check/) to score any MCP server for Claude, ChatGPT, and registry submission.
- [MCP Readiness Audit ($490)](https://www.mcpstamp.com/services/#audit) for teams shipping a production server who want a hands-on security, schema, and store review.
- [Zovo Pro MCP Bundle ($39 one-time)](https://mcp.zovo.one/buy/bundle?src=gh.jsr-deno-typescript-registry-mcp) with hosted commercial servers and priority endpoints.
