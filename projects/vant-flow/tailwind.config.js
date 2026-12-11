/**
 * Tailwind for the library build. ng-packagr only looks for this file beside ng-package.json; without it the
 * `@apply` rules in component stylesheets shipped raw and never applied (for example the invalid-field red tint).
 * Utility classes themselves ship through the generated theme CSS (npm run theme:generate), not this config.
 */
module.exports = {
  presets: [require('./theme/tailwind-preset.cjs')],
  content: ['./src/**/*.{ts,html}'],
  corePlugins: { preflight: false }
};
