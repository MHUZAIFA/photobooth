import { copyFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";

// Portrait mode's engine is served from our own origin, because the CSP allows no third-party scripts.
// It's copied from node_modules on every install, so it always matches the installed package.
const from = join(process.cwd(), "node_modules", "@mediapipe", "tasks-vision", "wasm");
const to = join(process.cwd(), "public", "mediapipe", "wasm");
mkdirSync(to, { recursive: true });
for (const file of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) copyFileSync(join(from, file), join(to, file));
