import type { McpAuthOptions } from "@clerk/mcp-tools/next";

export const mcpAuthOptions = {
  resourceUrl: new URL("/mcp", process.env.APP_URL || "http://localhost:3018").href,
  requiredScopes: ["profile", "email"],
  discoverable: false,
} satisfies McpAuthOptions;
