import { defineConfig } from "vitest/config";

// Supabase RLS tests run in Node against a real development project.
// They are separate from the unit tests so `npm test` never touches a database.
export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/rls/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 60_000,
    fileParallelism: false,
  },
});
