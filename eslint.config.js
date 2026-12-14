// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*'],
    rules: {
      // tsc résout ce module correctement ; le résolveur import le manque par faux positif.
      'import/no-unresolved': ['error', { ignore: ['^@react-native-community/slider$'] }],
    },
  },
]);
