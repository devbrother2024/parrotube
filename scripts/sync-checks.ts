export interface CheckResult {
  ok: boolean;
  message: string;
}

const PASS: CheckResult = { ok: true, message: '' };

function fail(message: string): CheckResult {
  return { ok: false, message };
}

/** `git diff --name-only` 출력을 경로 목록으로 바꾼다. */
export function parseChangedFiles(diffOutput: string): string[] {
  return diffOutput.split(/\r?\n/).filter((path) => path !== '');
}

export function checkReadmeSync(changedFiles: string[]): CheckResult {
  const commandFiles = changedFiles.filter(
    (path) => path.startsWith('src/commands/') || path === 'src/index.ts',
  );
  if (commandFiles.length === 0 || changedFiles.includes('README.md')) return PASS;
  return fail(`Command files changed but README.md was not updated: ${commandFiles.join(', ')}`);
}

export function checkVersionBump(changedFiles: string[]): CheckResult {
  const sourceFiles = changedFiles.filter((path) => path.startsWith('src/'));
  if (sourceFiles.length === 0 || changedFiles.includes('package.json')) return PASS;
  return fail(`Source files changed but package.json was not updated: ${sourceFiles.join(', ')}`);
}

export function readPackageVersion(packageJson: string): string | null {
  try {
    const parsed: unknown = JSON.parse(packageJson);
    if (typeof parsed !== 'object' || parsed === null || !('version' in parsed)) return null;
    return typeof parsed.version === 'string' ? parsed.version : null;
  } catch {
    return null;
  }
}

/** `.version('...')` 리터럴이 정확히 하나일 때만 그 값을 돌려준다. */
export function readIndexVersion(indexSource: string): string | null {
  const matches = [...indexSource.matchAll(/\.version\('([^']+)'/g)];
  return matches.length === 1 ? (matches[0]?.[1] ?? null) : null;
}

export function checkVersionMatch(packageJson: string, indexSource: string): CheckResult {
  const packageVersion = readPackageVersion(packageJson);
  const indexVersion = readIndexVersion(indexSource);
  if (packageVersion === null) return fail('Could not read version from package.json');
  if (indexVersion === null) return fail("Could not read a single .version('...') literal from src/index.ts");
  if (packageVersion === indexVersion) return PASS;
  return fail(`Version mismatch: package.json is ${packageVersion}, src/index.ts is ${indexVersion}`);
}
