// Starts the built MCP server over stdio and lists its tools through the official client.
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const transport = new StdioClientTransport({
  command: process.execPath,
  args: [join(root, "packages/mcp-server/dist/bin.js")],
  env: { ...process.env, NECRONOMICON_ROOT: root },
});
const client = new Client({ name: "necro-smoke", version: "0.0.0" });
await client.connect(transport);
const { tools } = await client.listTools();
const names = tools.map((t) => t.name).sort();
const drift = await client.callTool({ name: "check_drift", arguments: {} });
await client.close();

const expected = [
  "check_drift",
  "check_swarm",
  "exhume_repo",
  "generate_receipt",
  "mine_scars",
  "supersede_req",
  "verify_transmutation",
];
if (JSON.stringify(names) !== JSON.stringify(expected)) {
  console.error("unexpected tools", names);
  process.exit(1);
}
if (drift.isError) {
  console.error("check_drift failed", drift.content);
  process.exit(1);
}
console.log(`mcp ok: ${names.length} tools (${names.join(", ")})`);
