import globals from 'globals';
export default [
  {ignores:['dist/**','dist-single/**','node_modules/**','tests/out/**','public/sw.js']},
  {files:['src/**/*.js','tests/**/*.mjs','*.js'],languageOptions:{ecmaVersion:2022,sourceType:'module',globals:{...globals.browser,...globals.node,__HMS_VERSION__:'readonly'}},
   rules:{'no-undef':'error','no-unused-vars':['warn',{args:'none',caughtErrors:'none',varsIgnorePattern:'^_'}],'no-dupe-keys':'error','no-duplicate-case':'error','no-unreachable':'error',
     'no-func-assign':'error','no-const-assign':'error','no-self-assign':'error','no-self-compare':'error','no-redeclare':'error','no-shadow-restricted-names':'error','no-sparse-arrays':'error',
     'use-isnan':'error','valid-typeof':'error','no-unsafe-finally':'error','no-cond-assign':['error','except-parens'],'no-empty-pattern':'error','no-dupe-args':'error','no-import-assign':'error','getter-return':'error','no-setter-return':'error','no-loss-of-precision':'error'}},
  {files:['public/sw.js'],languageOptions:{globals:{...globals.serviceworker}}}];
