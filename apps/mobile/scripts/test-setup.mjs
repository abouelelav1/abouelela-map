// Test preload (node --import): make `require('...png|jpg|webp')` behave like Metro, which turns
// bundled images into numeric asset ids. Lets unit tests import modules that reference images
// (the game icon registry, brand images) without a bundler.
import Module from 'node:module';

const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
const ids = new Map();

for (const ext of IMAGE_EXTENSIONS) {
  Module._extensions[ext] = (module, filename) => {
    if (!ids.has(filename)) ids.set(filename, ids.size + 1);
    module.exports = ids.get(filename);
  };
}
