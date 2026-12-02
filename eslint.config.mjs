import eslintReact from '@eslint-react/eslint-plugin'
import nextPlugin from '@next/eslint-plugin-next'
import stylistic from '@stylistic/eslint-plugin'
import vitest from '@vitest/eslint-plugin'
import { flatConfigs as importX } from 'eslint-plugin-import-x'
import jsxA11y from 'eslint-plugin-jsx-a11y'
import perfectionist from 'eslint-plugin-perfectionist'
import reactHooks from 'eslint-plugin-react-hooks'
import testingLibrary from 'eslint-plugin-testing-library'
import unusedImports from 'eslint-plugin-unused-imports'
import { defineConfig, globalIgnores } from 'eslint/config'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores([
    '.next',
    'coverage',
    'eslint.config.mjs',
    'next-env.d.ts',
    'next.config.js',
    'public',
    'reports',
    'src/generated',
  ]),
  nextPlugin.configs['core-web-vitals'],
  reactHooks.configs.flat.recommended,
  tseslint.configs.all,
  eslintReact.configs['all-type-checked'],
  importX.recommended,
  importX.typescript,
  jsxA11y.flatConfigs.strict,
  {
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.json'],
        tsconfigRootDir: import.meta.dirname,
      },
    },
    plugins: {
      '@stylistic': stylistic,
      perfectionist,
      'unused-imports': unusedImports,
    },
    rules: {
      'default-case': 'error',
      eqeqeq: 'error',
      'id-match': 'error',
      'no-console': 'error',
      'no-param-reassign': 'error',
      'prefer-const': 'error',
      yoda: 'error',

      // Formatting rules, deprecated in ESLint core and maintained in @stylistic (same options)
      '@stylistic/arrow-parens': 'error',
      '@stylistic/arrow-spacing': 'error',
      '@stylistic/brace-style': 'error',
      '@stylistic/comma-dangle': [
        'error',
        {
          arrays: 'always-multiline',
          enums: 'always-multiline',
          imports: 'always-multiline',
          objects: 'always-multiline',
        },
      ],
      '@stylistic/comma-spacing': 'error',
      '@stylistic/eol-last': 'error',
      // Also indents JSX, which react/jsx-indent used to check
      '@stylistic/indent': ['error', 2, { SwitchCase: 1 }],
      '@stylistic/jsx-quotes': 'error',
      '@stylistic/keyword-spacing': 'error',
      // Replaces array-bracket-newline, array-bracket-spacing, array-element-newline, function-paren-newline, object-curly-newline,
      // object-curly-spacing and object-property-newline, deprecated in @stylistic 6. Its default keeps their settings: no spaces inside [] and (),
      // spaces inside {}, items all on one line or one per line. Generics (<>) were not checked before.
      '@stylistic/list-style': ['error', { overrides: { '<>': 'off', '{}': { singleLine: { spacing: 'always' } } } }],
      '@stylistic/max-len': [
        'error',
        {
          code: 160,
          ignoreRegExpLiterals: true,
          ignoreStrings: true,
          ignoreTemplateLiterals: true,
          ignoreUrls: true,
        },
      ],
      '@stylistic/no-multiple-empty-lines': 'error',
      // Also between JSX props, which react/jsx-props-no-multi-spaces used to check
      '@stylistic/no-multi-spaces': 'error',
      '@stylistic/no-tabs': 'error',
      '@stylistic/no-trailing-spaces': 'error',
      '@stylistic/no-whitespace-before-property': 'error',
      '@stylistic/quote-props': ['error', 'as-needed'],
      '@stylistic/quotes': ['error', 'single', { avoidEscape: true }],
      '@stylistic/semi': ['error', 'never'],
      '@stylistic/space-before-blocks': 'error',
      '@stylistic/space-infix-ops': 'error',

      // JSX formatting rules of eslint-plugin-react (react/all), maintained in @stylistic with the same defaults
      '@stylistic/jsx-child-element-spacing': 'error',
      '@stylistic/jsx-closing-bracket-location': 'error',
      '@stylistic/jsx-closing-tag-location': 'error',
      '@stylistic/jsx-curly-newline': 'error',
      '@stylistic/jsx-curly-spacing': 'error',
      '@stylistic/jsx-equals-spacing': 'error',
      '@stylistic/jsx-first-prop-new-line': 'error',
      '@stylistic/jsx-indent-props': ['error', 2],
      '@stylistic/jsx-max-props-per-line': 'error',
      '@stylistic/jsx-one-expression-per-line': 'error',
      '@stylistic/jsx-pascal-case': 'error',
      '@stylistic/jsx-self-closing-comp': 'error',
      '@stylistic/jsx-shorthand-fragment': 'error',
      '@stylistic/jsx-tag-spacing': 'error',
      '@stylistic/jsx-wrap-multilines': 'error',

      // Rules of eslint-plugin-react without an equivalent in another plugin, written as selectors
      'no-restricted-syntax': [
        'error',
        {
          message: 'Write the value of boolean attributes: disabled={true} (react/jsx-boolean-value).',
          selector: 'JSXAttribute[value=null]:not([name.name="aria-hidden"])',
        },
        {
          message: 'Use the shorthand aria-hidden (react/jsx-boolean-value).',
          selector: 'JSXAttribute[name.name="aria-hidden"][value.expression.value=true]',
        },
        {
          message: 'Do not spread props, pass them explicitly (react/jsx-props-no-spreading).',
          selector: 'JSXSpreadAttribute',
        },
        {
          message: 'Escape quotes in JSX text: &apos; or &quot; (react/no-unescaped-entities).',
          selector: 'JSXText[raw=/["\']/]',
        },
        {
          message: 'A checked input needs onChange or readOnly (react/checked-requires-onchange-or-readonly).',
          selector: 'JSXOpeningElement[name.name="input"]:has(JSXAttribute[name.name="checked"]):not(:has(JSXAttribute[name.name=/^(onChange|readOnly)$/]))',
        },
        {
          message: 'Use either checked or defaultChecked (react/checked-requires-onchange-or-readonly).',
          selector: 'JSXOpeningElement[name.name="input"]:has(JSXAttribute[name.name="checked"]):has(JSXAttribute[name.name="defaultChecked"])',
        },
        {
          message: 'Declare components with a function declaration (react/function-component-definition).',
          selector: 'VariableDeclarator[id.name=/^[A-Z]/] > :matches(ArrowFunctionExpression, FunctionExpression)',
        },
        {
          message: 'Destructure props (react/destructuring-assignment).',
          selector: 'MemberExpression[object.name="props"]',
        },
      ],
      // eslint-plugin-react also reported a fragment wrapping a single expression
      '@eslint-react/jsx-no-useless-fragment': ['error', { allowEmptyFragment: false, allowExpressions: false }],

      'import-x/newline-after-import': 'error',
      'import-x/no-extraneous-dependencies': 'error',
      'import-x/no-mutable-exports': 'error',
      'import-x/order': [
        'warn',
        {
          alphabetize: { caseInsensitive: true, order: 'asc' },
          groups: [['builtin', 'external'], ['internal', 'parent', 'sibling', 'index', 'object', 'type']],
          'newlines-between': 'always',
        },
      ],

      // Replaces react/jsx-sort-props
      'perfectionist/sort-jsx-props': ['error', { ignoreCase: false, type: 'alphabetical' }],
      // The core rule eslint-plugin-sort-keys-fix was copied from: same order (character codes), without the autofix
      'sort-keys': 'error',

      '@typescript-eslint/array-type': ['error', { default: 'generic', readonly: 'generic' }],
      '@typescript-eslint/ban-ts-comment': 'off',
      '@typescript-eslint/consistent-type-imports': 'off',
      '@typescript-eslint/explicit-function-return-type': 'off',
      '@typescript-eslint/explicit-member-accessibility': 'off',
      // Explicit option: on ESLint 10 the wrapped core rule no longer receives its "always" default and reports nothing
      '@typescript-eslint/init-declarations': ['error', 'always'],
      '@typescript-eslint/naming-convention': 'off',
      '@typescript-eslint/max-params': 'off',
      '@typescript-eslint/no-magic-numbers': 'off',
      '@typescript-eslint/no-misused-promises': ['error', { checksVoidReturn: false }],
      '@typescript-eslint/no-shadow': 'off',
      '@typescript-eslint/no-use-before-define': 'off',
      '@typescript-eslint/prefer-destructuring': 'off',
      '@typescript-eslint/prefer-readonly-parameter-types': 'off',
      'unused-imports/no-unused-imports': 'error',

      // Copies of the eslint-plugin-react-hooks rules already enabled above, kept from the React team's plugin
      '@eslint-react/error-boundaries': 'off',
      '@eslint-react/exhaustive-deps': 'off',
      '@eslint-react/globals': 'off',
      '@eslint-react/immutability': 'off',
      '@eslint-react/purity': 'off',
      '@eslint-react/refs': 'off',
      '@eslint-react/rules-of-hooks': 'off',
      '@eslint-react/set-state-in-effect': 'off',
      '@eslint-react/set-state-in-render': 'off',
      '@eslint-react/static-components': 'off',
      '@eslint-react/unsupported-syntax': 'off',
      '@eslint-react/use-memo': 'off',

      // Rules added by the tooling upgrade (typescript-eslint 8, react-hooks 7, @eslint-react) that the existing code breaks: off to keep the rule
      // set of ESLint 8, each one to adopt in its own change. The new rules not listed here already pass and stay on.
      '@typescript-eslint/no-unsafe-enum-assignment': 'off',
      '@typescript-eslint/no-unsafe-type-assertion': 'off',
      '@typescript-eslint/strict-void-return': 'off',
      '@eslint-react/naming-convention-id-name': 'off',
      '@eslint-react/naming-convention-ref-name': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
  {
    extends: [vitest.configs.all],
    files: ['**/*.test.ts', '**/*.test.tsx'],
    rules: {
      '@typescript-eslint/unbound-method': 'off',
      'vitest/max-expects': 'off',
      'vitest/no-conditional-expect': 'off',
      'vitest/no-hooks': 'off',
      'vitest/prefer-expect-assertions': 'off',
      // The tests use the globals enabled in vitest.config.ts
      'vitest/prefer-importing-vitest-globals': 'off',
      'vitest/require-hook': 'off',
      // Added or widened by @vitest/eslint-plugin 1 and broken by the existing tests: same treatment as above
      'vitest/padding-around-all': 'off',
      'vitest/padding-around-expect-groups': 'off',
      'vitest/prefer-called-times': 'off',
      'vitest/prefer-called-with': 'off',
      'vitest/prefer-import-in-mock': 'off',
    },
  },
  {
    extends: [testingLibrary.configs['flat/react']],
    files: ['**/*.test.tsx'],
  },
])
