// Lets Metro resolve the monorepo's shared domain package (packages/shared).
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");
const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, "../..");
const config = getDefaultConfig(projectRoot);
config.watchFolders = [path.join(monorepoRoot, "packages/shared")];
config.resolver.nodeModulesPaths = [path.join(projectRoot, "node_modules"), path.join(monorepoRoot, "node_modules")];
module.exports = config;
