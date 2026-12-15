import { withClerkMcpAuth } from "@clerk/mcp-tools/next";
import { createMcpHandler } from "mcp-handler";
import { mcpAuthOptions } from "@/lib/mcp";
import { registerTools } from "@/lib/mcp-server";

export const maxDuration = 60;

const handler = createMcpHandler(registerTools, {
  serverInfo: { name: "urithiru", version: "1.0.0" },
  maxSubscriptions: 0,
});
const authHandler = withClerkMcpAuth(handler, mcpAuthOptions);

export { authHandler as GET, authHandler as POST, authHandler as DELETE };
