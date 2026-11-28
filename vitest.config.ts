import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "scripts/**/*.test.ts"],
    environment: "node",
    // Node's experimental built-in localStorage warns on any access unless a
    // backing file is configured. Tests stub storage explicitly, so turn it off.
    execArgv: ["--no-experimental-webstorage"],
  },
});
