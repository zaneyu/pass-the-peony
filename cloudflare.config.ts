import { bindings, defineConfig, exports } from "cf/config";

export default defineConfig({
  worker: {
    name: "pass-the-peony",
    compatibilityDate: "2026-09-01",
    entrypoint: "src/worker/index.ts",
    observability: { enabled: true },
    assets: { notFoundHandling: "single-page-application", runWorkerFirst: ["/api/*"] },
    env: { ASSETS: bindings.assets() },
    exports: {
      Room: exports.durableObject({ storage: "sqlite" }),
      Daily: exports.durableObject({ storage: "sqlite" }),
    },
  },
});
