import preact from "@preact/preset-vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [preact()],
  // Percorsi relativi: l'app vive in stefanopirone.github.io/agora/.
  base: "./",
  server: { host: true },
});
