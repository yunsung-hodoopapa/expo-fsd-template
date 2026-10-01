export const platforms = ["ios", "android"];
export const sourcePattern = /\.(?:[cm]?[jt]sx?)$/;
export const publicIndexPattern = /^index(?:\.(?:ios|android|native))?\.(?:ts|tsx|mjs|js|jsx|cjs)$/;
const slicedLayers = ["pages", "features", "entities"];
const layers = ["app", "application", ...slicedLayers, "shared"];
const sourceExtensions = ["ts", "tsx", "mjs", "js", "jsx", "json", "cjs"];

export function sliceOf(file) {
  const [, layer, slice] = file.split("/");
  return slicedLayers.includes(layer) ? `src/${layer}/${slice}` : null;
}

export function structureViolations(files) {
  const violations = [];
  const slices = new Set();
  for (const file of files) {
    const [, layer, ...parts] = file.split("/");
    const fail = (rule, message) => violations.push({ rule, from: file, message });
    if (!layers.includes(layer)) {
      fail("fsd/structure", "허용된 FSD 레이어 안에 소스를 배치하세요.");
      continue;
    }
    if (/\.(?:web|tvos|macos|windows)\.[^.]+$|\.(?:mts|cts)$/.test(file)) {
      fail("fsd/source-format", "지원 플랫폼·확장자를 추가할 때 검사 정책도 갱신하세요.");
    }
    if (slicedLayers.includes(layer)) {
      if (parts.length < 2 || !/^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/.test(parts[0])) {
        fail("fsd/structure", "Pages·Features·Entities는 slice 디렉터리가 필요합니다.");
      } else {
        slices.add(sliceOf(file));
        if (parts.length === 2 && !publicIndexPattern.test(parts[1])) {
          fail("fsd/structure", "slice 루트에는 public index만 두고 구현은 segment에 두세요.");
        }
      }
    } else if (layer === "shared" && parts.length < 2) {
      fail("fsd/structure", "Shared 전체 barrel 없이 작은 segment 진입점을 사용하세요.");
    }
    if (layer === "app") {
      if (
        /(?:^|\/)(?:__tests__|__mocks__|providers|bootstrap|components|hooks|utils)(?:\/|\.)/.test(
          file,
        ) ||
        /\.(?:test|spec)\./.test(file) ||
        !/\.(?:tsx|jsx)$/.test(file)
      ) {
        fail(
          "fsd/routes-only",
          "src/app에는 route/layout만 두고 테스트·지원 코드는 밖으로 옮기세요.",
        );
      }
      const generic = file.replace(/\.(ios|android|native)(?=\.[^.]+$)/, "");
      if (generic !== file && !files.includes(generic)) {
        fail("fsd/route-fallback", "플랫폼 라우트에는 같은 확장자의 공통 라우트도 필요합니다.");
      }
    }
  }
  for (const slice of slices) {
    if (
      !files.some(
        (file) =>
          file.startsWith(`${slice}/`) && publicIndexPattern.test(file.slice(slice.length + 1)),
      )
    ) {
      violations.push({
        rule: "fsd/public-api-missing",
        from: slice,
        message: "slice public index가 필요합니다.",
      });
    }
  }
  return violations;
}

export function makeCruiseOptions(files, platform) {
  const slicedPath = "^src/(pages|features|entities)/([^/]+)/";
  const publicSuffix = "index(?:\\.(?:ios|android|native))?\\.(?:ts|tsx|mjs|js|jsx|cjs)$";
  const forbidden = [
    { name: "fsd/unresolved", severity: "error", from: {}, to: { couldNotResolve: true } },
    { name: "fsd/cycle", severity: "error", from: { path: "^src/" }, to: { circular: true } },
    {
      name: "fsd/unknown-source",
      severity: "error",
      from: {},
      to: { path: "^src/", pathNot: `^src/(?:${layers.join("|")})/` },
    },
    {
      name: "fsd/same-layer",
      severity: "error",
      from: { path: slicedPath },
      to: { path: "^src/$1/", pathNot: "^src/$1/$2/" },
    },
    {
      name: "fsd/own-barrel",
      severity: "error",
      from: { path: slicedPath },
      to: { path: `^src/$1/$2/${publicSuffix}` },
    },
    {
      name: "fsd/source-escape",
      severity: "error",
      from: { path: "^src/" },
      to: {
        dependencyTypes: ["local", "aliased"],
        pathNot: "^src/|(^|/)node_modules/|^assets/.*\\.(?:png|jpe?g|webp|gif|avif|svg|ttf|otf)$",
      },
    },
  ];
  const ordered = ["(?:app|application)", "pages", "features", "entities", "shared"];
  for (let index = 1; index < ordered.length; index += 1) {
    forbidden.push({
      name: `fsd/upward-${ordered[index]}`,
      severity: "error",
      from: { path: `^src/${ordered[index]}/` },
      to: { path: `^src/(?:${ordered.slice(0, index).join("|")})/` },
    });
  }
  for (const slice of new Set(files.map(sliceOf).filter(Boolean))) {
    forbidden.push({
      name: `fsd/public-api-${slice.slice(4).replaceAll("/", "-")}`,
      severity: "error",
      from: { pathNot: `^${slice}/` },
      to: { path: `^${slice}/`, pathNot: `^${slice}/${publicSuffix}` },
    });
  }
  return {
    validate: true,
    ruleSet: { forbidden },
    outputType: "json",
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
    doNotFollow: { path: "(^|/)node_modules/" },
    enhancedResolveOptions: {
      extensions: [
        ...sourceExtensions.flatMap((extension) =>
          ["json", "cjs"].includes(extension)
            ? [`.${extension}`]
            : [`.${platform}.${extension}`, `.native.${extension}`, `.${extension}`],
        ),
        ".d.ts",
      ],
      mainFields: ["react-native", "browser", "main", "types", "typings"],
      exportsFields: ["exports"],
      conditionNames: ["react-native", "import", "require", "default"],
    },
  };
}

// Raw specifiers come from dependency-cruiser; resolution stays in that tool.
export function spellingViolations(modules) {
  return modules.flatMap((module) => {
    const slice = sliceOf(module.source);
    if (!slice) return [];
    return module.dependencies
      .filter(
        (dependency) =>
          sliceOf(dependency.resolved) === slice && !/^\.\.?\//.test(dependency.module),
      )
      .map((dependency) => ({
        rule: "fsd/internal-relative",
        from: module.source,
        to: dependency.resolved,
        message: "같은 slice 내부 참조는 상대 경로를 사용하세요.",
      }));
  });
}
