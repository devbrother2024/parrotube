// 사용법: git diff --name-only HEAD~1 HEAD | bun scripts/check-sync.ts <readme|version>
// 저장소 루트에서 실행한다. 하나라도 실패하면 종료 코드 1로 끝난다.
import { readFileSync } from 'node:fs';
import {
  checkReadmeSync,
  checkVersionBump,
  checkVersionMatch,
  parseChangedFiles,
  type CheckResult,
} from './sync-checks';

function runChecks(name: string | undefined, changedFiles: string[]): CheckResult[] {
  switch (name) {
    case 'readme':
      return [checkReadmeSync(changedFiles)];
    case 'version':
      return [
        checkVersionBump(changedFiles),
        checkVersionMatch(readFileSync('package.json', 'utf8'), readFileSync('src/index.ts', 'utf8')),
      ];
    default:
      return [{ ok: false, message: 'Usage: check-sync.ts <readme|version>' }];
  }
}

const changedFiles = parseChangedFiles(await Bun.stdin.text());
const failures = runChecks(process.argv[2], changedFiles).filter((result) => !result.ok);

for (const failure of failures) {
  process.stderr.write(`::error::${failure.message}\n`);
}

process.exitCode = failures.length > 0 ? 1 : 0;
