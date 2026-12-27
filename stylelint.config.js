// Correctness, not formatting: values and names the browser would drop, and
// the theme's own rules (tokens, DEV.md). `npm run lint`; see also eslint.config.js.

// something glued to the end of a var(): `var(--ease)-out` parses, and is
// dropped only once the variable is filled in (#205)
const GLUED_VAR = '/var\\([^()]*(?:\\([^()]*\\)[^()]*)*\\)[\\w-]/'

// a colour (not black or white, also see-through), or a one-shot time, that isn't a var() fallback
const LITERAL_COLOR = '/(?<!var\\(--[\\w-]+,.*)(?:#(?!(?:fff|000)(?:fff|000)?\\b)[0-9a-f]{3,8}\\b|\\b(?:rgb|hsl)a?\\((?!\\s*(?:0[, ]+0[, ]+0|255[, ]+255[, ]+255)\\b)[\\d.])/i'
const LITERAL_TIME = '/^(?!.*\\binfinite\\b).*(?<!var\\([^()]*(?:\\([^()]*\\)[^()]*)*)(?<![\\w.-])(?!0m?s|0\\.01ms)[0-9.]+m?s\\b/'

/** @type {import('stylelint').Config} */
export default {
  extends: ['stylelint-config-recommended', 'stylelint-config-recommended-vue'],
  reportNeedlessDisables: true,
  reportInvalidScopeDisables: true,
  reportDescriptionlessDisables: true,
  rules: {
    'declaration-property-value-disallowed-list': { '/.*/': [GLUED_VAR] },
    'declaration-property-value-no-unknown': true,
    // states and variants are written after what they build on, not by weight
    'no-descending-specificity': null,
    // Tailwind's @apply takes class names
    'at-rule-prelude-no-invalid': [true, { ignoreAtRules: ['apply'] }],
  },
  overrides: [{
    // Theme tokens (DEV.md): timing and colors a deck can change. A literal is
    // fine as a var() fallback; pure black and white are for text on a picture
    // or a fixed colour. Anything else says why in a disable comment.
    files: ['components/**/*.vue', 'layouts/**/*.vue', '*.vue', 'styles/animations.css', 'styles/blocks.css', 'styles/content.css', 'styles/main.css'],
    rules: {
      'color-named': 'never',
      'declaration-property-value-disallowed-list': {
        '/.*/': [GLUED_VAR],
        '/^(?!--)/': [LITERAL_COLOR], // (a --variable is where a colour gets its name)
        '/^(transition|animation)/': [LITERAL_TIME],
      },
    },
  }],
}
