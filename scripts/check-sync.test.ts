import { afterEach, beforeEach, describe, expect, test } from 'bun:test';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const script = join(import.meta.dir, 'check-sync.ts');

let root: string;

function writeVersions(packageVersion: string, indexVersion: string): void {
  writeFileSync(join(root, 'package.json'), JSON.stringify({ version: packageVersion }));
  writeFileSync(join(root, 'src/index.ts'), `program.version('${indexVersion}');\n`);
}

function run(args: string[], changed: string): { exitCode: number; stdout: string; stderr: string } {
  const result = Bun.spawnSync([process.execPath, script, ...args], {
    cwd: root,
    stdin: Buffer.from(changed),
    stdout: 'pipe',
    stderr: 'pipe',
  });
  return {
    exitCode: result.exitCode,
    stdout: result.stdout.toString(),
    stderr: result.stderr.toString(),
  };
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'check-sync-'));
  mkdirSync(join(root, 'src'));
  writeVersions('0.8.0', '0.8.0');
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('check-sync readme', () => {
  test('README가 빠지면 1로 끝나고 ::error::를 남긴다', () => {
    const result = run(['readme'], 'src/commands/foo.ts\n');
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('::error::');
    expect(result.stdout).toBe('');
  });

  test('README가 함께 있으면 0으로 끝난다', () => {
    expect(run(['readme'], 'src/index.ts\nREADME.md\n')).toEqual({ exitCode: 0, stdout: '', stderr: '' });
  });

  test('빈 변경 목록은 0으로 끝난다', () => {
    expect(run(['readme'], '\n').exitCode).toBe(0);
  });
});

describe('check-sync version', () => {
  test('package.json이 빠지면 1로 끝난다', () => {
    const result = run(['version'], 'src/utils/date.ts\n');
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('::error::');
  });

  test('package.json이 함께 있고 버전이 같으면 0으로 끝난다', () => {
    expect(run(['version'], 'src/utils/date.ts\npackage.json\n').exitCode).toBe(0);
  });

  test('변경 목록이 비어도 버전이 다르면 1로 끝난다', () => {
    writeVersions('0.9.0', '0.8.0');
    const result = run(['version'], '\n');
    expect(result.exitCode).toBe(1);
    expect(result.stderr).toContain('0.9.0');
  });

  test('bump 누락과 버전 불일치를 함께 알려 준다', () => {
    writeVersions('0.9.0', '0.8.0');
    const result = run(['version'], 'src/utils/date.ts\n');
    expect(result.exitCode).toBe(1);
    expect(result.stderr.match(/::error::/g)).toHaveLength(2);
  });
});

describe('check-sync 인자', () => {
  test('모르는 검사 이름이나 빈 인자는 실패한다', () => {
    for (const args of [['unknown'], []]) {
      const result = run(args, '');
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('::error::Usage');
    }
  });
});
