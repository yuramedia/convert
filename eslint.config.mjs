import { defineConfig, globalIgnores } from "eslint/config"
import js from "@eslint/js"
import globals from "globals"

const eslintConfig = defineConfig([
    js.configs.recommended,
    globalIgnores(["dist/**", "build/**"]),
    {
        // Node-only scripts (Astro/Vite config, this config file)
        files: ["**/*.mjs"],
        languageOptions: { globals: globals.node }
    },
    {
        // Service worker runs in a worker scope, not Node
        files: ["public/sw.js"],
        languageOptions: { globals: globals.serviceworker }
    }
])

export default eslintConfig
