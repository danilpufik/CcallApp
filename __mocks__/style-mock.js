// Jest stub for CSS side-effect imports (e.g. `import '@/global.css'` in
// theme.ts) — only needed because theme.test.ts is the first test to import
// theme.ts directly; nothing destructures from this module, so an empty
// export is enough.
module.exports = {};
