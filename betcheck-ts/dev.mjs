// Dev server: rebuilds dist/app.js when src changes and serves the folder.
import * as esbuild from "esbuild";

const ctx = await esbuild.context({
  entryPoints: ["src/main.ts"],
  bundle: true,
  format: "iife",
  target: "es2020",
  outfile: "dist/app.js",
});

await ctx.watch();
const { port } = await ctx.serve({ servedir: ".", port: 5173, host: "127.0.0.1" });
console.log(`BetCheck running at http://127.0.0.1:${port}/index.html`);
