// Expo's default Metro config auto-detects npm workspaces (monorepo) since SDK 52.
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// expo-sqlite on web runs SQLite as WebAssembly and needs cross-origin isolation headers.
config.resolver.assetExts.push('wasm');
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  return middleware(req, res, next);
};

// Rebuild the local asset manifest once on startup.
// Watching assets/images during dev is opt-in (EXPO_WATCH_ASSETS=1) because Windows file watchers
// can trigger repeated Metro HMR "(1 module)" rebuild loops.
try {
  const assets = require('./scripts/asset-manifest.cjs');
  const result = assets.generate();
  if (result.changed.length) console.log(`[assets] ${result.files.length} image(s) bundled; manifest updated`);
  if (process.env.EXPO_WATCH_ASSETS === '1' && !process.env.CI && !process.env.EAS_BUILD) {
    assets.watch();
  }
} catch (error) {
  console.warn(`[assets] manifest step skipped: ${error && error.message}`);
}

module.exports = config;
