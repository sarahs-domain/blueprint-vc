import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    // Database tests need a running local Supabase: `npm run test:db`.
    include: ["src/**/*.test.ts", "supabase/functions/**/*.test.ts"],
  },
});
