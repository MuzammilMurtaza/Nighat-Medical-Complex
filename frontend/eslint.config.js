import react from 'eslint-plugin-react';

export default [
  {ignores:['dist/**','legacy/**']},
  {files:['src/**/*.{js,jsx}'],languageOptions:{
    ecmaVersion:'latest',sourceType:'module',parserOptions:{ecmaFeatures:{jsx:true}},
    globals:Object.fromEntries(['document','window','navigator','localStorage','crypto','fetch','FormData','Response','Blob','URL','URLSearchParams','XMLHttpRequest','HTMLDialogElement','requestAnimationFrame','setTimeout','clearTimeout','setInterval','clearInterval'].map(key=>[key,'readonly']))
  },plugins:{react},rules:{
    'react/jsx-uses-react':'error','react/jsx-uses-vars':'error','react/jsx-no-undef':'error',
    'no-undef':'error','no-unused-vars':['error',{argsIgnorePattern:'^_',caughtErrors:'none'}],
    'no-unreachable':'error','no-dupe-keys':'error','eqeqeq':'error'
  }}
];

