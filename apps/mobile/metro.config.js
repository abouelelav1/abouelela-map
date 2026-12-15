// Expo's default Metro config auto-detects npm workspaces (monorepo) since SDK 52.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite on web runs SQLite as WebAssembly and needs cross-origin isolation headers.
config.resolver.assetExts.push('wasm');
config.resolver.unstable_enablePackageExports = false;
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  return middleware(req, res, next);
};

// Drop-in images: rebuild the local asset manifest + ASSETS_NEEDED.md on every start, and keep
// watching assets/images during development so a copied image shows up without a restart.
try {
  const assets = require('./scripts/asset-manifest.cjs');
  const result = assets.generate();
  if (result.changed.length) console.log(`[assets] ${result.files.length} image(s) bundled; manifest updated`);
  const isCiBuild = Boolean(process.env.CI || process.env.EAS_BUILD);
  if (!isCiBuild) assets.watch();
} catch (error) {
  // Never block bundling: the committed manifest is still valid, images just won't hot-appear.
  console.warn(`[assets] manifest step skipped: ${error && error.message}`);
}

module.exports = config;
