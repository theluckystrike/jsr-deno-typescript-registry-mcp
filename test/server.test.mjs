import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getJsrPackage,
  getJsrPackageScore,
  InputError,
  listJsrPackageVersions,
  listJsrScopePackages,
  parseScopeAndPackage,
  searchJsrPackages,
} from '../dist/core.js';

const mockFetch = async (url) => {
  if (url.includes('/packages?query=path')) {
    return JSON.stringify({
      total: 1,
      items: [{ scope: 'std', name: 'path', description: 'Path utils', latestVersion: '1.1.6', score: 94, runtimeCompat: { deno: true, node: true } }],
    });
  }
  if (url.endsWith('/scopes/std/packages/path')) {
    return JSON.stringify({
      scope: 'std',
      name: 'path',
      description: 'Path utils',
      latestVersion: '1.1.6',
      versionCount: 58,
      score: 94,
      runtimeCompat: { deno: true, node: true, workerd: true, bun: false },
      githubRepository: { owner: 'denoland', name: 'std' },
    });
  }
  if (url.includes('/scopes/std/packages/path/versions')) {
    return JSON.stringify({
      total: 2,
      items: [
        { version: '1.1.6', yanked: false, usesNpm: false, rekorLogId: '2020743974', createdAt: '2026-06-30T10:24:29Z' },
        { version: '1.1.5', yanked: true, usesNpm: false, rekorLogId: '100', createdAt: '2026-05-01T10:00:00Z' },
      ],
    });
  }
  if (url.endsWith('/scopes/std/packages/path/score')) {
    return JSON.stringify({
      hasReadme: true,
      hasReadmeExamples: true,
      allEntrypointsDocs: false,
      percentageDocumentedSymbols: 0.8611,
      allFastCheck: true,
      hasProvenance: true,
      hasDescription: true,
      multipleRuntimesCompatible: true,
      total: 17,
    });
  }
  if (url.includes('/scopes/std/packages?limit=')) {
    return JSON.stringify({
      total: 1,
      items: [{ name: 'path', description: 'Path utils', latestVersion: '1.1.6', score: 94, runtimeCompat: { deno: true } }],
    });
  }
  throw new Error('Unexpected URL: ' + url);
};

test('parseScopeAndPackage handles @scope/pkg format', () => {
  assert.deepEqual(parseScopeAndPackage('@std/path'), { scope: 'std', name: 'path' });
  assert.throws(() => parseScopeAndPackage('bad scope!'), InputError);
});

test('searchJsrPackages parses items', async () => {
  const res = await searchJsrPackages(mockFetch, { query: 'path', limit: 5 });
  assert.equal(res.results[0].id, '@std/path');
});

test('getJsrPackage extracts supported runtimes', async () => {
  const res = await getJsrPackage(mockFetch, { scope: '@std/path' });
  assert.deepEqual(res.supported_runtimes, ['deno', 'node', 'workerd']);
});

test('listJsrPackageVersions identifies latest active version', async () => {
  const res = await listJsrPackageVersions(mockFetch, { scope: 'std', package_name: 'path' });
  assert.equal(res.latest_active_version, '1.1.6');
});

test('getJsrPackageScore formats documented symbol percentage', async () => {
  const res = await getJsrPackageScore(mockFetch, { scope: '@std/path' });
  assert.equal(res.documented_symbols_pct, 86.1);
  assert.equal(res.has_provenance, true);
});

test('listJsrScopePackages lists packages for scope', async () => {
  const res = await listJsrScopePackages(mockFetch, { scope: '@std', limit: 5 });
  assert.equal(res.packages[0].id, '@std/path');
});
