// Dev server: rebuilds dist/app.js when src changes and serves the folder.
// Run with: npm run dev
import * as esbuild from "esbuild";

// Build settings: start from src/main.ts, follow every import, and bundle it all into one file.
const ctx = await esbuild.context({
  entryPoints: ["src/main.ts"],
  bundle: true, // combine all the .ts files into one
  format: "iife", // wrap it so it runs straight away as a normal <script> tag
  target: "es2020", // JavaScript version the output is written for
  outfile: "dist/app.js", // the file index.html loads
});

// Rebuild automatically every time a source file is saved.
await ctx.watch();
// Serve this folder at http://127.0.0.1:5173 so the browser can open index.html.
const { port } = await ctx.serve({ servedir: ".", port: 5173, host: "127.0.0.1" });
console.log(`BetCheck running at http://127.0.0.1:${port}/index.html`);
