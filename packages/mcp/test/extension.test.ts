import { readFileSync } from 'node:fs';
import { delimiter } from 'node:path';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { FrameTV, MemoryTokenStore } from 'swiftframe-core';
import { describe, expect, it } from 'vitest';
import { readConfig } from '../src/config.js';
import { createServer } from '../src/server.js';

const manifest = JSON.parse(readFileSync(new URL('../manifest.json', import.meta.url), 'utf8'));

describe('readConfig', () => {
  it('reads settings from the environment', () => {
    const config = readConfig({
      SWIFTFRAME_HOST: ' 192.168.1.50 ',
      SWIFTFRAME_MAC: 'AA:BB:CC:DD:EE:FF',
      SWIFTFRAME_UPLOAD_DIRS: ['/a', '/b'].join(delimiter),
      SWIFTFRAME_DEBUG: '1',
    });

    expect(config).toMatchObject({ host: '192.168.1.50', mac: 'AA:BB:CC:DD:EE:FF', clientName: 'Claude', uploadDirs: ['/a', '/b'], verbose: true });
    expect(config.tokenFile).toMatch(/\.swiftframe.192\.168\.1\.50\.token$/);
  });

  it('takes upload folders from --upload-dir arguments', () => {
    expect(readConfig({ SWIFTFRAME_HOST: 'tv' }, ['--upload-dir', '/a', '/b c']).uploadDirs).toEqual(['/a', '/b c']);
  });

  it('treats settings the extension user left empty as unset', () => {
    const config = readConfig(
      {
        SWIFTFRAME_HOST: 'tv',
        SWIFTFRAME_MAC: '${user_config.mac}',
        SWIFTFRAME_CLIENT_NAME: '${user_config.client_name}',
        SWIFTFRAME_DEBUG: 'false',
      },
      ['--upload-dir', '${user_config.upload_dirs}'],
    );

    expect(config).toMatchObject({ mac: undefined, clientName: 'Claude', uploadDirs: undefined, verbose: false });
    expect(readConfig({ SWIFTFRAME_HOST: 'tv', SWIFTFRAME_DEBUG: 'true' }).verbose).toBe(true);
  });
});

describe('Claude Desktop extension manifest', () => {
  it('lists exactly the tools the server offers', async () => {
    const frame = new FrameTV({ host: '127.0.0.1', tokenStore: new MemoryTokenStore() });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await createServer(frame).connect(serverTransport);

    const client = new Client({ name: 'test', version: '0' });
    await client.connect(clientTransport);
    const { tools } = await client.listTools();
    await client.close();
    frame.stop();

    expect(manifest.tools.map((tool: { name: string }) => tool.name).sort()).toEqual(tools.map((tool) => tool.name).sort());
  });

  it('passes every setting to the server', () => {
    const launch = JSON.stringify(manifest.server.mcp_config);

    for (const key of Object.keys(manifest.user_config)) {
      expect(launch).toContain(`\${user_config.${key}}`);
    }
  });
});
