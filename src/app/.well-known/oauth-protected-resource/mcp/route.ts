import { metadataCorsHandler, protectedResourceMetadataHandler } from "@clerk/mcp-tools/next";
import { mcpAuthOptions } from "@/lib/mcp";

const handler = protectedResourceMetadataHandler({ ...mcpAuthOptions, properties: { resource_name: "Urithiru" } });
const corsHandler = metadataCorsHandler();

export { handler as GET, corsHandler as OPTIONS };
