import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { cruise } from "dependency-cruiser";
import extractTSConfig from "dependency-cruiser/config-utl/extract-ts-config";
import ts from "typescript";
import {
  makeCruiseOptions,
  platforms,
  sourcePattern,
  spellingViolations,
  structureViolations,
} from "./policy.mjs";

function collectSources(root, directory = "src") {
  return readdirSync(join(root, directory), { withFileTypes: true }).flatMap((entry) => {
    const file = `${directory}/${entry.name}`;
    if (entry.isSymbolicLink())
      throw new Error(`fsd/symlink: ${file} 소스 symlink는 지원하지 않습니다.`);
    if (entry.isDirectory()) return collectSources(root, file);
    return sourcePattern.test(file) ? [file] : [];
  });
}

function syntaxViolations(root, files) {
  // Syntax only: this neither type-checks the app nor resolves architecture edges.
  const program = ts.createProgram(
    files.map((file) => join(root, file)),
    {
      noResolve: true,
      noLib: true,
      allowJs: true,
      jsx: ts.JsxEmit.Preserve,
      target: ts.ScriptTarget.ESNext,
      module: ts.ModuleKind.ESNext,
    },
  );
  const violations = program.getSyntacticDiagnostics().map((diagnostic) => ({
    rule: "fsd/syntax",
    from: diagnostic.file ? relative(root, diagnostic.file.fileName).replaceAll("\\", "/") : "src",
    message: ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"),
  }));
  for (const file of files) {
    const source = program.getSourceFile(join(root, file));
    if (!source) throw new Error(`fsd/parser: ${file} 소스를 읽지 못했습니다.`);
    const visit = (node) => {
      if (
        ts.isCallExpression(node) &&
        (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
          (ts.isIdentifier(node.expression) && node.expression.text === "require"))
      ) {
        const argument = node.arguments[0];
        if (
          !argument ||
          !(ts.isStringLiteral(argument) || ts.isNoSubstitutionTemplateLiteral(argument))
        ) {
          const { line, character } = source.getLineAndCharacterOfPosition(node.getStart(source));
          violations.push({
            rule: "fsd/static-module-path",
            from: `${file}:${line + 1}:${character + 1}`,
            message: "import()/require()의 모듈 경로는 정적 문자열이어야 합니다.",
          });
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(source);
  }
  return violations;
}

export async function checkProject(projectRoot) {
  const root = resolve(projectRoot);
  if (!existsSync(join(root, "src")))
    throw new Error(`fsd/source-missing: ${root}/src가 없습니다.`);
  if (!existsSync(join(root, "tsconfig.json")))
    throw new Error(`fsd/config: ${root}/tsconfig.json이 없습니다.`);
  const files = collectSources(root).sort();
  if (files.length === 0) throw new Error("fsd/source-empty: 검사할 앱 소스가 없습니다.");
  const violations = [...structureViolations(files), ...syntaxViolations(root, files)];
  if (violations.length) return { files: files.length, graphs: [], violations };

  // dependency-cruiser resolves paths relative to cwd. Call this serially; the CLI
  // and tests deliberately process one project at a time and always restore cwd.
  const previousDirectory = process.cwd();
  const graphs = [];
  try {
    process.chdir(root);
    const tsConfig = extractTSConfig("tsconfig.json");
    if (!tsConfig.options)
      throw new Error("fsd/config: 지원되는 TypeScript compiler가 필요합니다.");
    for (const platform of platforms) {
      const otherPlatform = platform === "ios" ? "android" : "ios";
      const oppositeSuffix = new RegExp(`\\.${otherPlatform}\\.[^./]+$`);
      const entries = files.filter((file) => !oppositeSuffix.test(file));
      const result = await cruise(entries, makeCruiseOptions(files, platform), {}, { tsConfig });
      const graph = typeof result.output === "string" ? JSON.parse(result.output) : result.output;
      const scanned = new Set(graph.modules.map((module) => module.source));
      for (const file of entries) {
        if (!scanned.has(file))
          throw new Error(`fsd/incomplete-scan: ${platform} 그래프에서 ${file}이 누락됐습니다.`);
      }
      graphs.push({ platform, modules: graph.modules });
      violations.push(
        ...graph.summary.violations.map((violation) => ({
          rule: violation.rule.name,
          from: violation.from,
          to: violation.to,
          platform,
        })),
        ...spellingViolations(graph.modules).map((violation) => ({ ...violation, platform })),
      );
    }
    const covered = new Set(
      graphs.flatMap((graph) => graph.modules.map((module) => module.source)),
    );
    for (const file of files) {
      if (!covered.has(file))
        throw new Error(`fsd/incomplete-scan: ${file}이 모든 플랫폼 그래프에서 누락됐습니다.`);
    }
  } finally {
    process.chdir(previousDirectory);
  }
  return { files: files.length, graphs, violations };
}

export async function checkWorkspace(workspaceRoot) {
  const statePath = join(workspaceRoot, "scripts/architecture/project-state.json");
  const state = JSON.parse(readFileSync(statePath, "utf8"));
  if (!["pre-scaffold", "required"].includes(state.mode) || Object.keys(state).length !== 1) {
    throw new Error("fsd/project-state: mode는 pre-scaffold 또는 required여야 합니다.");
  }
  const projectRoot = join(workspaceRoot, "apps/client");
  if (state.mode === "pre-scaffold") {
    if (existsSync(projectRoot)) {
      throw new Error(
        "fsd/project-state: apps/client가 생겼습니다. 첫 앱 PR에서 mode를 required로 바꾸세요.",
      );
    }
    return { skipped: true, reason: "앱 소스 미검사: apps/client가 없습니다 (pre-scaffold 모드)." };
  }
  return { skipped: false, ...(await checkProject(projectRoot)) };
}
