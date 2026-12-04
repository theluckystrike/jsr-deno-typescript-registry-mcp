import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import {
  getJsrPackage,
  getJsrPackageScore,
  InputError,
  listJsrPackageVersions,
  listJsrScopePackages,
  REPO,
  searchJsrPackages,
} from './core.js';
import type { FetchText } from './types.js';

export const VERSION = '1.0.1';

export const META = {
  alias: 'jsr-registry',
  metaDescription:
    'Live JSR TypeScript and Deno package registry lookups for package search, metadata, runtime compatibility, version history, and quality scores over MCP.',
  intro:
    'Live JSR TypeScript and Deno package search, metadata, runtime compatibility matrices, release histories, and supply-chain provenance scores.',
};

export const TOOL_INFO = [
  {
    name: 'search_jsr_packages',
    blurb: 'Search JSR packages by keyword with latest versions, runtime compatibility, and quality scores.',
  },
  {
    name: 'get_jsr_package',
    blurb: 'Fetch detailed JSR package metadata including Deno, Node, Bun, browser, and Cloudflare Workers compatibility.',
  },
  {
    name: 'list_jsr_package_versions',
    blurb: 'List published JSR package versions with yanked status, npm interop flag, and Rekor provenance log IDs.',
  },
  {
    name: 'get_jsr_package_score',
    blurb: 'Retrieve the JSR quality score breakdown covering docs coverage, fast-check types, and provenance.',
  },
  {
    name: 'list_jsr_scope_packages',
    blurb: 'List all packages published under a JSR scope such as @std, @hono, or @oak.',
  },
];

const RO = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: true } as const;

function ok(data: Record<string, unknown> & { summary: string }) {
  return {
    content: [{ type: 'text' as const, text: `${data.summary}\n\n${JSON.stringify(data, null, 2)}` }],
    structuredContent: data,
  };
}

function fail(e: unknown) {
  const msg = e instanceof Error ? e.message : String(e);
  return {
    isError: true,
    content: [{ type: 'text' as const, text: `${e instanceof InputError ? 'Error' : 'Upstream JSR API error'}: ${msg}` }],
  };
}

const wrap = <A>(fn: (a: A) => Promise<Record<string, unknown> & { summary: string }>) => async (a: A) => {
  try {
    return ok(await fn(a));
  } catch (e) {
    return fail(e);
  }
};

export function createServer(fetchText: FetchText): McpServer {
  const server = new McpServer({ name: REPO, version: VERSION });

  server.registerTool(
    'search_jsr_packages',
    {
      title: 'Search JSR packages',
      description: 'Search the JSR TypeScript and Deno package registry by keyword, returning scope, name, latest version, runtimes, and quality score.',
      inputSchema: {
        query: z.string().min(1).describe('Search query (e.g. "path", "http", "zod", "hono").'),
        limit: z.number().int().min(1).max(50).optional().describe('Maximum packages to return (default 15, max 50).'),
      },
      annotations: { title: 'Search JSR packages', ...RO },
    },
    wrap((a: any) => searchJsrPackages(fetchText, a))
  );

  server.registerTool(
    'get_jsr_package',
    {
      title: 'Get JSR package metadata and runtime compatibility',
      description:
        'Retrieve JSR package metadata including runtime compatibility (Deno, Node, Bun, Cloudflare Workers, browsers), GitHub repository, and version count.',
      inputSchema: {
        scope: z.string().min(1).describe('JSR scope (e.g. "std") or full "@scope/package" identifier (e.g. "@std/path").'),
        package_name: z.string().optional().describe('Package name if scope did not include "/package" (e.g. "path").'),
      },
      annotations: { title: 'Get JSR package metadata and runtime compatibility', ...RO },
    },
    wrap((a: any) => getJsrPackage(fetchText, a))
  );

  server.registerTool(
    'list_jsr_package_versions',
    {
      title: 'List JSR package versions',
      description: 'List published versions for a JSR package including yanked status, Rekor transparency log ID, and release timestamps.',
      inputSchema: {
        scope: z.string().min(1).describe('JSR scope (e.g. "std") or "@scope/package".'),
        package_name: z.string().optional().describe('Package name if scope did not include "/package".'),
        limit: z.number().int().min(1).max(100).optional().describe('Maximum versions to return (default 20).'),
      },
      annotations: { title: 'List JSR package versions', ...RO },
    },
    wrap((a: any) => listJsrPackageVersions(fetchText, a))
  );

  server.registerTool(
    'get_jsr_package_score',
    {
      title: 'Get JSR package quality and provenance score',
      description:
        'Inspect the JSR package quality score breakdown: README, examples, documented symbols %, fast-check compliance, provenance, and multi-runtime support.',
      inputSchema: {
        scope: z.string().min(1).describe('JSR scope (e.g. "std") or "@scope/package".'),
        package_name: z.string().optional().describe('Package name if scope did not include "/package".'),
      },
      annotations: { title: 'Get JSR package quality and provenance score', ...RO },
    },
    wrap((a: any) => getJsrPackageScore(fetchText, a))
  );

  server.registerTool(
    'list_jsr_scope_packages',
    {
      title: 'List packages in a JSR scope',
      description: 'List all TypeScript packages published under a specific JSR scope (e.g. "std", "hono", "oak").',
      inputSchema: {
        scope: z.string().min(1).describe('JSR scope name with or without leading "@" (e.g. "std", "@hono").'),
        limit: z.number().int().min(1).max(100).optional().describe('Maximum packages to return (default 20).'),
      },
      annotations: { title: 'List packages in a JSR scope', ...RO },
    },
    wrap((a: any) => listJsrScopePackages(fetchText, a))
  );

  return server;
}
