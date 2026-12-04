import type { FetchText } from './types.js';

export const REPO = 'jsr-deno-typescript-registry-mcp';
export const BASE_URL = 'https://jsr.io/api';
export const BUNDLE_URL = `https://mcp.zovo.one/buy/bundle?src=gh.${REPO}`;
export const CHECK_URL = 'https://www.mcpstamp.com/check/';
export const SERVICES_URL = 'https://www.mcpstamp.com/services/#audit';
export const FREE_SERVERS_URL = 'https://www.mcpstamp.com/free-servers/';

export class InputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InputError';
  }
}

export function cleanScope(raw: string): string {
  const s = raw.trim().replace(/^@/, '').toLowerCase();
  if (!s || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(s)) {
    throw new InputError(`Invalid JSR scope "${raw}". Use lowercase letters, digits, or hyphens (e.g. "std", "hono").`);
  }
  return s;
}

export function cleanName(raw: string): string {
  const n = raw.trim().toLowerCase();
  if (!n || !/^[a-z0-9][a-z0-9-]{0,57}$/.test(n)) {
    throw new InputError(`Invalid JSR package name "${raw}". Use lowercase letters, digits, or hyphens (e.g. "path", "http").`);
  }
  return n;
}

export function parseScopeAndPackage(scopeArg: string, nameArg?: string): { scope: string; name: string } {
  const trimmed = scopeArg.trim();
  if (!nameArg && trimmed.includes('/')) {
    const [s, n] = trimmed.replace(/^@/, '').split('/');
    return { scope: cleanScope(s ?? ''), name: cleanName(n ?? '') };
  }
  return { scope: cleanScope(scopeArg), name: cleanName(nameArg ?? '') };
}

async function fetchJson(fetchText: FetchText, url: string, cacheTtl = 300): Promise<any> {
  const raw = await fetchText(url, { cacheTtl });
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error('Upstream JSR API returned invalid JSON');
  }
}

function summarizeRuntimes(compat: any): string[] {
  if (!compat || typeof compat !== 'object') return [];
  return Object.entries(compat)
    .filter(([, v]) => v === true)
    .map(([k]) => k)
    .sort();
}

export async function searchJsrPackages(
  fetchText: FetchText,
  args: { query: string; limit?: number }
) {
  const q = args.query.trim();
  if (q.length < 1) throw new InputError('Search query cannot be empty.');
  const limit = Math.min(Math.max(args.limit ?? 15, 1), 50);
  const url = `${BASE_URL}/packages?query=${encodeURIComponent(q)}&limit=${limit}`;
  const data = await fetchJson(fetchText, url, 300);
  const items = Array.isArray(data.items) ? data.items : [];

  const results = items.map((p: any) => ({
    id: `@${p.scope}/${p.name}`,
    scope: p.scope,
    name: p.name,
    description: p.description ?? '',
    latest_version: p.latestVersion ?? null,
    score: p.score ?? null,
    runtimes: summarizeRuntimes(p.runtimeCompat),
    github_repo: p.githubRepository ? `${p.githubRepository.owner}/${p.githubRepository.name}` : null,
    url: `https://jsr.io/@${p.scope}/${p.name}`,
  }));

  return {
    summary: `Found ${data.total ?? results.length} JSR packages matching "${q}" (showing ${results.length}).`,
    query: q,
    total: Number(data.total) || results.length,
    results,
    source_url: url,
  };
}

export async function getJsrPackage(
  fetchText: FetchText,
  args: { scope: string; package_name?: string }
) {
  const { scope, name } = parseScopeAndPackage(args.scope, args.package_name);
  const url = `${BASE_URL}/scopes/${encodeURIComponent(scope)}/packages/${encodeURIComponent(name)}`;
  const p = await fetchJson(fetchText, url, 600);
  const runtimes = summarizeRuntimes(p.runtimeCompat);
  const repo = p.githubRepository ? `https://github.com/${p.githubRepository.owner}/${p.githubRepository.name}` : null;

  return {
    summary: `@${scope}/${name} (${p.latestVersion ?? 'unreleased'}) supports ${runtimes.join(', ') || 'unspecified runtimes'}, with ${p.versionCount ?? 0} published versions and score ${p.score ?? 'n/a'}.`,
    id: `@${scope}/${name}`,
    scope,
    name,
    description: p.description ?? '',
    latest_version: p.latestVersion ?? null,
    version_count: Number(p.versionCount) || 0,
    score: p.score ?? null,
    runtime_compat: p.runtimeCompat ?? {},
    supported_runtimes: runtimes,
    github_url: repo,
    created_at: p.createdAt ?? null,
    updated_at: p.updatedAt ?? null,
    jsr_url: `https://jsr.io/@${scope}/${name}`,
    source_url: url,
  };
}

export async function listJsrPackageVersions(
  fetchText: FetchText,
  args: { scope: string; package_name?: string; limit?: number }
) {
  const { scope, name } = parseScopeAndPackage(args.scope, args.package_name);
  const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
  const url = `${BASE_URL}/scopes/${encodeURIComponent(scope)}/packages/${encodeURIComponent(name)}/versions?limit=${limit}`;
  const data = await fetchJson(fetchText, url, 300);
  const items = Array.isArray(data.items) ? data.items : [];

  const versions = items.slice(0, limit).map((v: any) => ({
    version: v.version,
    yanked: Boolean(v.yanked),
    uses_npm: Boolean(v.usesNpm),
    rekor_log_id: v.rekorLogId ?? null,
    created_at: v.createdAt ?? null,
  }));

  const latestActive = versions.find((v: any) => !v.yanked)?.version ?? null;
  return {
    summary: `@${scope}/${name} has ${data.total ?? versions.length} versions on JSR (latest non-yanked: ${latestActive ?? 'none'}).`,
    id: `@${scope}/${name}`,
    total_versions: Number(data.total) || versions.length,
    latest_active_version: latestActive,
    versions,
    source_url: url,
  };
}

export async function getJsrPackageScore(
  fetchText: FetchText,
  args: { scope: string; package_name?: string }
) {
  const { scope, name } = parseScopeAndPackage(args.scope, args.package_name);
  const url = `${BASE_URL}/scopes/${encodeURIComponent(scope)}/packages/${encodeURIComponent(name)}/score`;
  const s = await fetchJson(fetchText, url, 600);
  const docPct = typeof s.percentageDocumentedSymbols === 'number'
    ? Number((s.percentageDocumentedSymbols * 100).toFixed(1))
    : null;

  return {
    summary: `@${scope}/${name} JSR quality score ${s.total ?? 'n/a'}/17 (documented symbols ${docPct ?? 'n/a'}%, fastCheck ${Boolean(s.allFastCheck)}, provenance ${Boolean(s.hasProvenance)}).`,
    id: `@${scope}/${name}`,
    total_score: s.total ?? null,
    documented_symbols_pct: docPct,
    has_readme: Boolean(s.hasReadme),
    has_readme_examples: Boolean(s.hasReadmeExamples),
    all_entrypoints_docs: Boolean(s.allEntrypointsDocs),
    all_fast_check: Boolean(s.allFastCheck),
    has_provenance: Boolean(s.hasProvenance),
    has_description: Boolean(s.hasDescription),
    multiple_runtimes_compatible: Boolean(s.multipleRuntimesCompatible),
    source_url: url,
  };
}

export async function listJsrScopePackages(
  fetchText: FetchText,
  args: { scope: string; limit?: number }
) {
  const scope = cleanScope(args.scope);
  const limit = Math.min(Math.max(args.limit ?? 20, 1), 100);
  const url = `${BASE_URL}/scopes/${encodeURIComponent(scope)}/packages?limit=${limit}`;
  const data = await fetchJson(fetchText, url, 300);
  const items = Array.isArray(data.items) ? data.items : [];

  const packages = items.map((p: any) => ({
    id: `@${scope}/${p.name}`,
    name: p.name,
    description: p.description ?? '',
    latest_version: p.latestVersion ?? null,
    score: p.score ?? null,
    runtimes: summarizeRuntimes(p.runtimeCompat),
    updated_at: p.updatedAt ?? null,
  }));

  return {
    summary: `Scope @${scope} has ${data.total ?? packages.length} packages on JSR (showing ${packages.length}).`,
    scope,
    total_packages: Number(data.total) || packages.length,
    packages,
    source_url: url,
  };
}
