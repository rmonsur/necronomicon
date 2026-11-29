#!/usr/bin/env node
import { resolve } from "node:path";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { createServer } from "./server.js";

const root = resolve(process.env["NECRONOMICON_ROOT"] ?? process.cwd());
const server = createServer({ root, today: () => new Date().toISOString().slice(0, 10) });
await server.connect(new StdioServerTransport());
