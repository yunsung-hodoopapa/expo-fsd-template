import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { checkProject, checkWorkspace } from "./check-project.mjs";

const config = {
  compilerOptions: {
    strict: true,
    module: "ESNext",
    moduleResolution: "Bundler",
    jsx: "preserve",
    paths: {
      "@/*": ["./src/*"],
      "@private/*": ["./src/features/edit-document/model/*"],
    },
  },
  include: ["src"],
};
const validFiles = {
  "package.json": JSON.stringify({
    name: "architecture-fixture",
    private: true,
    dependencies: { "fixture-runtime": "1.0.0" },
  }),
  "tsconfig.base.json": JSON.stringify(config),
  "tsconfig.json": JSON.stringify({ extends: "./tsconfig.base.json" }),
  "node_modules/fixture-runtime/package.json": JSON.stringify({
    name: "fixture-runtime",
    version: "1.0.0",
    main: "index.js",
  }),
  "node_modules/fixture-runtime/index.js": "exports.runtime = 1;",
  "assets/sample.png": "fixture: only module resolution is tested",
  "src/app/_layout.tsx": 'export { Providers as default } from "@/application/providers";',
  "src/app/(drafts)/[draftId]/index.tsx": 'export { EditorPage as default } from "@/pages/editor";',
  "src/application/providers/index.tsx":
    'import { editDocument } from "@/features/edit-document"; export const Providers = () => editDocument;',
  "src/pages/editor/index.ts": 'export { EditorPage } from "./ui/editor";',
  "src/pages/editor/ui/editor.tsx":
    'import { editDocument } from "@/features/edit-document"; import { Button } from "@/shared/ui/button"; export const EditorPage = () => [editDocument, Button];',
  "src/pages/image-search/index.ts": 'export { ImageSearchPage } from "./ui/search";',
  "src/pages/image-search/ui/search.tsx":
    'import { chooseImage } from "@/features/choose-image"; import { editDocument } from "@/features/edit-document"; export const ImageSearchPage = () => [chooseImage, editDocument];',
  "src/features/edit-document/index.ts":
    'export { editDocument } from "./model/edit"; export type { Edit } from "./model/edit";',
  "src/features/edit-document/model/edit.ts":
    'import { document } from "@/entities/document"; export type Edit = string; export const editDocument = document;',
  "src/features/choose-image/index.ts": 'export { chooseImage } from "./model/choose";',
  "src/features/choose-image/model/choose.ts":
    'import { media } from "@/entities/media"; export const chooseImage = media;',
  "src/entities/document/index.ts": 'export { document } from "./model/document";',
  "src/entities/document/model/document.ts": "export const document = 1;",
  "src/entities/media/index.ts": 'export { media } from "./model/media";',
  "src/entities/media/model/media.ts": "export const media = 2;",
  "src/shared/lib/motion/index.ts": "export const duration = 100;",
  "src/shared/ui/button/index.tsx":
    'import { duration } from "@/shared/lib/motion"; import { runtime } from "fixture-runtime"; const asset = require("../../../../assets/sample.png"); export const Button = () => <view duration={duration} runtime={runtime} asset={asset} />;',
};

function write(root, files) {
  for (const [file, source] of Object.entries(files)) {
    const path = join(root, file);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, source);
  }
}

async function fixture(overrides, run) {
  const root = mkdtempSync(join(tmpdir(), "blog-maker-architecture-"));
  try {
    write(root, { ...validFiles, ...overrides });
    return await run(root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

async function rejectsEdge({ from, to, rule, source, files = {} }) {
  await fixture({ ...files, [from]: source ?? `export * from "${to}";` }, async (root) => {
    const result = await checkProject(root);
    assert.ok(
      result.violations.some(
        (violation) => violation.rule.startsWith(rule) && violation.from.startsWith(from),
      ),
      JSON.stringify(result.violations),
    );
    if (to?.startsWith("src/")) {
      assert.ok(
        result.violations.some(
          (violation) => violation.rule.startsWith(rule) && violation.to === to,
        ),
        JSON.stringify(result.violations),
      );
    }
  });
}

test("valid Expo/FSD graph: actual edges, aliases from extends, assets and external dependency", async () => {
  await fixture({}, async (root) => {
    const result = await checkProject(root);
    assert.deepEqual(result.violations, []);
    assert.ok(result.files >= 15);
    assert.deepEqual(
      result.graphs.map((graph) => graph.platform),
      ["ios", "android"],
    );
    for (const graph of result.graphs) {
      assert.ok(
        graph.modules.reduce((count, module) => count + module.dependencies.length, 0) >= 15,
      );
      assert.ok(
        graph.modules.some((module) => module.source === "src/app/(drafts)/[draftId]/index.tsx"),
      );
      assert.ok(
        graph.modules.some((module) =>
          module.dependencies.some((dependency) => dependency.resolved === "assets/sample.png"),
        ),
      );
    }
  });
});

test("every upward layer edge and both App directories are rejected", async () => {
  const cases = [
    ["shared/lib/motion/index.ts", "entities/document", "shared"],
    ["entities/document/model/document.ts", "features/edit-document", "entities"],
    ["features/edit-document/model/edit.ts", "pages/editor", "features"],
    ["pages/editor/ui/editor.tsx", "app/_layout", "pages"],
    ["pages/editor/ui/editor.tsx", "application/providers", "pages"],
  ];
  for (const [from, to, layer] of cases) {
    await rejectsEdge({ from: `src/${from}`, to: `@/${to}`, rule: `fsd/upward-${layer}` });
  }
});

test("same-layer slices stay isolated, including similar slice names", async () => {
  for (const [from, to] of [
    ["pages/editor/ui/editor.tsx", "pages/image-search"],
    ["features/choose-image/model/choose.ts", "features/edit-document"],
    ["entities/document/model/document.ts", "entities/media"],
  ]) {
    await rejectsEdge({ from: `src/${from}`, to: `@/${to}`, rule: "fsd/same-layer" });
  }
  await rejectsEdge({
    from: "src/features/edit/model/edit.ts",
    to: "@/features/edit-document",
    rule: "fsd/same-layer",
    files: { "src/features/edit/index.ts": 'export * from "./model/edit";' },
  });
});

test("public API enforcement resolves alias, relative and alternate tsconfig paths", async () => {
  for (const specifier of [
    "@/features/edit-document/model/edit",
    "../../../features/edit-document/model/edit",
    "@private/edit",
  ]) {
    await rejectsEdge({
      from: "src/pages/editor/ui/editor.tsx",
      to: "src/features/edit-document/model/edit.ts",
      rule: "fsd/public-api-",
      source: `export * from "${specifier}";`,
    });
  }
  await fixture(
    { "src/pages/editor/ui/editor.tsx": 'export * from "@/features/edit-document/index";' },
    async (root) => {
      assert.deepEqual((await checkProject(root)).violations, []);
    },
  );
});

test("type-only imports, reexports, dynamic literals and require keep their edges", async () => {
  const templates = [
    'import type { Edit } from "$"; export type Value = Edit;',
    'export type { Edit } from "$";',
    'export { editDocument } from "$";',
    'export * from "$";',
    'export const load = () => import("$");',
    "export const load = () => import(`$`);",
    'export type Value = import("$").Edit;',
    'export const load = () => require("$");',
    "export const load = () => require(`$`);",
  ];
  for (const template of templates) {
    await rejectsEdge({
      from: "src/pages/editor/ui/editor.tsx",
      to: "src/features/edit-document/model/edit.ts",
      rule: "fsd/public-api-",
      source: template.replace("$", "@/features/edit-document/model/edit"),
    });
  }
  await fixture(
    {
      "src/pages/editor/ui/editor.tsx": templates
        .map((template, index) =>
          template
            .replaceAll("Value", `Value${index}`)
            .replaceAll("load", `load${index}`)
            .replace("$", "@/features/edit-document"),
        )
        .join("\n"),
    },
    async (root) => {
      assert.deepEqual((await checkProject(root)).violations, []);
    },
  );
});

test("slice internals use relative paths and never their own public barrel", async () => {
  await rejectsEdge({
    from: "src/features/edit-document/model/other.ts",
    to: "../index",
    rule: "fsd/own-barrel",
  });
  await rejectsEdge({
    from: "src/features/edit-document/model/other.ts",
    to: "@private/edit",
    rule: "fsd/internal-relative",
  });
  await fixture(
    { "src/features/edit-document/model/other.ts": 'export * from "./edit";' },
    async (root) => {
      assert.deepEqual((await checkProject(root)).violations, []);
    },
  );
});

test("nonliteral module paths and syntax errors fail without executing source", async () => {
  for (const source of [
    "const path = 'x'; export const load = () => import(path);",
    "const path = 'x'; export const load = () => import('./' + path);",
    "const path = 'x'; export const load = () => require(path);",
  ]) {
    await rejectsEdge({
      from: "src/shared/lib/motion/index.ts",
      source,
      rule: "fsd/static-module-path",
    });
  }
  await rejectsEdge({
    from: "src/shared/lib/motion/index.ts",
    source: "export const = ;",
    rule: "fsd/syntax",
  });
});

test("iOS, Android and native variants are scanned; platform public indexes remain public", async () => {
  for (const platform of ["ios", "android", "native"]) {
    await rejectsEdge({
      from: `src/entities/document/model/document.${platform}.ts`,
      to: "@/features/edit-document",
      rule: "fsd/upward-entities",
    });
  }
  await rejectsEdge({
    from: "src/entities/document/model/old.android.archive/escape.ios.ts",
    to: "@/features/edit-document",
    rule: "fsd/upward-entities",
  });
  await fixture(
    {
      "src/features/edit-document/index.ios.ts": 'export * from "./model/edit";',
      "src/features/edit-document/index.android.ts": 'export * from "./model/edit";',
      "src/features/edit-document/model/edit.ios.ts":
        "export const editDocument = 'ios'; export type Edit = string;",
      "src/features/edit-document/model/edit.android.ts":
        "export const editDocument = 'android'; export type Edit = string;",
    },
    async (root) => {
      const result = await checkProject(root);
      assert.deepEqual(result.violations, []);
      for (const graph of result.graphs) {
        const dependencies = graph.modules.find(
          (module) => module.source === "src/pages/editor/ui/editor.tsx",
        ).dependencies;
        assert.ok(
          dependencies.some(
            (dependency) =>
              dependency.resolved === `src/features/edit-document/index.${graph.platform}.ts`,
          ),
        );
      }
    },
  );
});

test("cycles fail within a slice, across Shared modules and for type-only edges", async () => {
  for (const prefix of ["features/edit-document/model", "shared/lib/motion"]) {
    await rejectsEdge({
      from: `src/${prefix}/a.ts`,
      to: `src/${prefix}/b.ts`,
      source: 'export * from "./b";',
      rule: "fsd/cycle",
      files: { [`src/${prefix}/b.ts`]: 'export * from "./a";' },
    });
  }
  await rejectsEdge({
    from: "src/shared/lib/motion/a.ts",
    to: "src/shared/lib/motion/b.ts",
    source: 'import type { B } from "./b"; export type A = B;',
    rule: "fsd/cycle",
    files: { "src/shared/lib/motion/b.ts": 'import type { A } from "./a"; export type B = A;' },
  });
});

test("unreferenced unknown folders, global barrels and route support code fail", async () => {
  for (const from of [
    "src/utils/escape.ts",
    "src/widgets/editor/ui/editor.tsx",
    "src/features/index.ts",
    "src/features/edit-document.ts",
    "src/shared/index.ts",
  ]) {
    await rejectsEdge({ from, source: "export const value = 1;", rule: "fsd/structure" });
  }
  for (const from of [
    "src/app/editor.test.tsx",
    "src/app/providers/context.tsx",
    "src/app/model.ts",
  ]) {
    await rejectsEdge({ from, source: "export default 1;", rule: "fsd/routes-only" });
  }
  await rejectsEdge({
    from: "src/app/only.ios.tsx",
    source: "export default 1;",
    rule: "fsd/route-fallback",
  });
  await rejectsEdge({
    from: "src/shared/lib/motion/index.ts",
    source: 'import value from "@/utils/settings.json"; export { value };',
    rule: "fsd/unknown-source",
    files: { "src/utils/settings.json": "{}" },
  });
});

test("unresolved internal/external paths and local code outside src fail", async () => {
  for (const to of ["@/features/missing", "./missing", "missing-package-architecture-test"]) {
    await rejectsEdge({ from: "src/shared/lib/motion/index.ts", to, rule: "fsd/unresolved" });
  }
  await rejectsEdge({
    from: "src/shared/lib/motion/index.ts",
    source: 'export * from "../../../../outside";',
    rule: "fsd/source-escape",
    files: { "outside.ts": "export const value = 1;" },
  });
  await fixture(
    {
      "tsconfig.json": JSON.stringify({ compilerOptions: { module: "ESNext" }, include: ["src"] }),
    },
    async (root) => {
      assert.ok(
        (await checkProject(root)).violations.some(
          (violation) => violation.rule === "fsd/unresolved",
        ),
      );
    },
  );
  await fixture({ "tsconfig.json": "{" }, async (root) => {
    await assert.rejects(checkProject(root));
  });
});

test("pre-scaffold is explicit; first app requires transition; required never accepts empty/missing source", async () => {
  const root = mkdtempSync(join(tmpdir(), "blog-maker-architecture-state-"));
  const statePath = "scripts/architecture/project-state.json";
  try {
    await assert.rejects(checkWorkspace(root), /ENOENT/);
    write(root, { [statePath]: JSON.stringify({ mode: "pre-scaffold" }) });
    assert.equal((await checkWorkspace(root)).skipped, true);
    mkdirSync(join(root, "apps/client"), { recursive: true });
    await assert.rejects(checkWorkspace(root), /fsd\/project-state/);
    write(root, { [statePath]: JSON.stringify({ mode: "required" }) });
    await assert.rejects(checkWorkspace(root), /fsd\/source-missing/);
    mkdirSync(join(root, "apps/client/src"));
    await assert.rejects(checkWorkspace(root), /fsd\/config/);
    write(root, { "apps/client/tsconfig.json": JSON.stringify(config) });
    await assert.rejects(checkWorkspace(root), /fsd\/source-empty/);
    write(join(root, "apps/client"), validFiles);
    const valid = await checkWorkspace(root);
    assert.equal(valid.skipped, false);
    assert.deepEqual(valid.violations, []);
    write(join(root, "apps/client"), {
      "src/shared/lib/motion/index.ts": 'export * from "@/pages/editor";',
    });
    assert.ok(
      (await checkWorkspace(root)).violations.some(
        (violation) => violation.rule === "fsd/upward-shared",
      ),
    );
    rmSync(join(root, "apps/client/src"), { recursive: true });
    await assert.rejects(checkWorkspace(root), /fsd\/source-missing/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
