import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from '@typescript-eslint/eslint-plugin';
import tsparser from '@typescript-eslint/parser';

/**
 * Deliberately small rule set: the goal is a useful CI gate, not a style rewrite.
 * Type-checking (tsc --noEmit) and the test suites cover the rest.
 */
export default [
  {
    ignores: [
      '**/node_modules/**',
      '**/.git/**',
      '**/dist/**',
      '**/build/**',
      '**/.next/**',
      '**/.expo/**',
      '**/web-build/**',
      'android/**',
      'ios/**',
      'apps/mobile/src/assets/localAssets.generated.ts',
      'apps/mobile/assets/**',
      'packages/shared/seed/**',
      '**/package-lock.json',
    ],
  },
  {
    files: ['**/*.ts', '**/*.tsx'],
    languageOptions: {
      parser: tsparser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
    plugins: {
      '@typescript-eslint': tseslint,
      'react-hooks': reactHooks,
    },
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      // An effect written without braces returns whatever it calls; React then runs that as the clean-up and the screen crashes.
      'no-restricted-syntax': ['error', { selector: "CallExpression[callee.name=/^use(Layout|Insertion|Focus)?Effect$/] > ArrowFunctionExpression.arguments:first-child[body.type!=/^(BlockStatement|ArrowFunctionExpression)$/]", message: 'Put the body of an effect in braces.' }],
    },
  },
  {
    files: ['**/*.mjs', '**/*.js', '**/*.cjs'],
    rules: {
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' }],
    },
  },
];
