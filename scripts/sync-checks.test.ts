import { describe, expect, test } from 'bun:test';
import {
  checkReadmeSync,
  checkVersionBump,
  checkVersionMatch,
  parseChangedFiles,
  readIndexVersion,
  readPackageVersion,
} from './sync-checks';

describe('parseChangedFiles', () => {
  test('줄 단위 경로를 목록으로 바꾼다', () => {
    expect(parseChangedFiles('src/index.ts\nREADME.md\n')).toEqual(['src/index.ts', 'README.md']);
  });

  test('빈 줄과 CRLF를 걸러낸다', () => {
    expect(parseChangedFiles('\r\nsrc/index.ts\r\n\n')).toEqual(['src/index.ts']);
  });

  test('빈 입력은 빈 목록이다', () => {
    expect(parseChangedFiles('')).toEqual([]);
    expect(parseChangedFiles('\n')).toEqual([]);
  });
});

describe('checkReadmeSync', () => {
  test('src/commands/ 파일만 변경되면 실패하고 파일을 알려 준다', () => {
    const result = checkReadmeSync(['src/commands/foo.ts']);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('src/commands/foo.ts');
  });

  test('src/index.ts만 변경되면 실패한다', () => {
    expect(checkReadmeSync(['src/index.ts']).ok).toBe(false);
  });

  test('src/index.ts와 README.md가 함께 있으면 통과한다', () => {
    expect(checkReadmeSync(['src/index.ts', 'README.md']).ok).toBe(true);
  });

  test('루트가 아닌 README는 README.md로 치지 않는다', () => {
    expect(checkReadmeSync(['src/commands/foo.ts', 'docs/README.md']).ok).toBe(false);
    expect(checkReadmeSync(['src/commands/foo.ts', 'README.md.bak']).ok).toBe(false);
  });

  test('커맨드 밖의 src 변경은 통과한다', () => {
    expect(checkReadmeSync(['src/utils/date.ts', 'src/index.tsx']).ok).toBe(true);
  });

  test('scripts/나 .github/만 변경되면 통과한다', () => {
    expect(checkReadmeSync(['scripts/foo.ts']).ok).toBe(true);
    expect(checkReadmeSync(['.github/workflows/publish.yml']).ok).toBe(true);
  });

  test('빈 변경 목록은 통과한다', () => {
    expect(checkReadmeSync([]).ok).toBe(true);
  });
});

describe('checkVersionBump', () => {
  test('src/utils/date.ts만 변경되면 실패하고 파일을 알려 준다', () => {
    const result = checkVersionBump(['src/utils/date.ts']);
    expect(result.ok).toBe(false);
    expect(result.message).toContain('src/utils/date.ts');
  });

  test('src/utils/date.ts와 package.json이 함께 있으면 통과한다', () => {
    expect(checkVersionBump(['src/utils/date.ts', 'package.json']).ok).toBe(true);
  });

  test('루트가 아닌 package.json은 치지 않는다', () => {
    expect(checkVersionBump(['src/utils/date.ts', 'src/package.json']).ok).toBe(false);
    expect(checkVersionBump(['src/utils/date.ts', 'package.json.bak']).ok).toBe(false);
  });

  test('scripts/나 .github/만 변경되면 통과한다', () => {
    expect(checkVersionBump(['scripts/src/foo.ts']).ok).toBe(true);
    expect(checkVersionBump(['.github/workflows/publish.yml']).ok).toBe(true);
  });

  test('빈 변경 목록은 통과한다', () => {
    expect(checkVersionBump([]).ok).toBe(true);
  });
});

describe('readPackageVersion', () => {
  test('version 문자열을 읽는다', () => {
    expect(readPackageVersion('{"name":"parrotube","version":"0.8.0"}')).toBe('0.8.0');
  });

  test('version이 없거나 JSON이 깨졌으면 null이다', () => {
    expect(readPackageVersion('{"name":"parrotube"}')).toBeNull();
    expect(readPackageVersion('{"version":1}')).toBeNull();
    expect(readPackageVersion('null')).toBeNull();
    expect(readPackageVersion('{')).toBeNull();
  });
});

describe('readIndexVersion', () => {
  test(".version('...') 리터럴을 읽는다", () => {
    expect(readIndexVersion("program\n  .name('parrotube')\n  .version('0.8.0');")).toBe('0.8.0');
  });

  test('리터럴이 없거나 여러 개면 null이다', () => {
    expect(readIndexVersion("program.name('parrotube');")).toBeNull();
    expect(readIndexVersion('program.version(pkg.version);')).toBeNull();
    expect(readIndexVersion("a.version('0.8.0');\nb.version('0.9.0');")).toBeNull();
  });
});

describe('checkVersionMatch', () => {
  const pkg = '{"version":"0.8.0"}';

  test('두 버전이 같으면 통과한다', () => {
    expect(checkVersionMatch(pkg, "program.version('0.8.0');").ok).toBe(true);
  });

  test('두 버전이 다르면 실패하고 두 값을 알려 준다', () => {
    const result = checkVersionMatch(pkg, "program.version('0.7.0');");
    expect(result.ok).toBe(false);
    expect(result.message).toContain('0.8.0');
    expect(result.message).toContain('0.7.0');
  });

  test('한쪽이라도 읽지 못하면 실패한다', () => {
    expect(checkVersionMatch('{}', "program.version('0.8.0');").ok).toBe(false);
    expect(checkVersionMatch(pkg, 'program').ok).toBe(false);
    expect(checkVersionMatch('{}', 'program').ok).toBe(false);
  });
});
