// Mistakes, not formatting. `npm run lint`; types are checked by vue-tsc
// (`npm run typecheck`), CSS by stylelint.config.js.
import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import globals from 'globals'
import ts from 'typescript-eslint'

export default ts.config(
  { ignores: ['**/node_modules/', '**/dist/', '.claude/', 'example/', 'deck-check/', 'regress-out/', 'test/fixtures/'] },
  { linterOptions: { reportUnusedDisableDirectives: 'error' } },
  js.configs.recommended,
  ts.configs.recommended,
  vue.configs['flat/essential'],
  { files: ['**/*.vue'], languageOptions: { parserOptions: { parser: ts.parser } } },
  {
    rules: {
      'no-empty': ['error', { allowEmptyCatch: true }],
      // Slidev's and ECharts' untyped objects
      '@typescript-eslint/no-explicit-any': 'off',
      // the public names (<Chart>, <Badge>…)
      'vue/multi-word-component-names': 'off',
      // catches what "essential" leaves out
      'vue/no-unused-refs': 'error',
      'vue/no-unused-properties': 'error',
      'vue/no-undef-components': ['error', { ignorePatterns: ['SlidevVideo'] }],
      'vue/no-useless-v-bind': 'error',
      'eqeqeq': ['error', 'smart'],
    },
  },
  // `let nextId` is shared by the instances: a <script> of its own, which the
  // rule reads as one run
  { files: ['**/*.vue'], rules: { 'no-useless-assignment': 'off' } },
  // vue-tsc knows which types there are
  { files: ['**/*.vue'], rules: { 'no-undef': 'off' } },
  { languageOptions: { globals: { ...globals.browser, ...globals.node } } },
)
