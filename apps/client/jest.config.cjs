const expo = require("jest-expo/jest-preset");

module.exports = {
  preset: "jest-expo",
  moduleNameMapper: { "^@/(.*)$": "<rootDir>/src/$1" },
  // Ky는 ESM으로 배포되므로 앱 코드처럼 Babel로 변환한다.
  transformIgnorePatterns: expo.transformIgnorePatterns.map((pattern) =>
    pattern.replace("/node_modules/", "/node_modules/(?!ky/)"),
  ),
};
