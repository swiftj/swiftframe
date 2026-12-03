#!/usr/bin/env node
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { FileTokenStore, FrameTV, type Logger } from 'swiftframe-core';
import { readConfig } from './config.js';
import { createServer } from './server.js';

const { host, mac, clientName, tokenFile, uploadDirs, verbose } = readConfig(process.env, process.argv.slice(2));

if (!host) {
  console.error('swiftframe-mcp: set SWIFTFRAME_HOST to the IP address of your TV.');
  process.exit(1);
}

// stdout carries the MCP protocol, so all logging goes to stderr.
const logger: Logger = {
  debug: (message) => verbose && console.error(`[debug] ${message}`),
  info: (message) => console.error(`[info] ${message}`),
  warn: (message) => console.error(`[warn] ${message}`),
  error: (message) => console.error(`[error] ${message}`),
};

const tv = new FrameTV({ host, mac, clientName, tokenStore: new FileTokenStore(tokenFile), logger });

const server = createServer(tv, { uploadDirs });

const shutdown = () => {
  tv.stop();
  process.exit(0);
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

await server.connect(new StdioServerTransport());
logger.info(`swiftframe-mcp ready for the TV at ${host}`);
