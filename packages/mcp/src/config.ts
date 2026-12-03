import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';

export interface Config {
  host: string | undefined;
  mac: string | undefined;
  clientName: string;
  tokenFile: string;
  /** Undefined means uploads may come from any folder. */
  uploadDirs: string[] | undefined;
  verbose: boolean;
}

/**
 * A setting counts as unset when it is blank, or when it is still a `${user_config.x}` placeholder:
 * Claude Desktop leaves the placeholder in place for an optional extension setting the user left empty.
 */
const value = (raw: string | undefined): string | undefined => {
  const trimmed = raw?.trim();
  return trimmed && !/^\$\{[^}]*\}$/.test(trimmed) ? trimmed : undefined;
};

/**
 * Read settings from the environment, plus upload folders from `--upload-dir <folder>...` arguments.
 * The arguments exist for the Claude Desktop extension, which can pass a list of folders only that way.
 */
export function readConfig(env: NodeJS.ProcessEnv, argv: string[] = []): Config {
  const host = value(env.SWIFTFRAME_HOST);

  const uploadDirs = (env.SWIFTFRAME_UPLOAD_DIRS?.split(delimiter) ?? []).flatMap((dir) => value(dir) ?? []);
  let inUploadDirs = false;

  for (const arg of argv) {
    if (arg.startsWith('--')) {
      inUploadDirs = arg === '--upload-dir';
    } else if (inUploadDirs) {
      const dir = value(arg);

      if (dir) {
        uploadDirs.push(dir);
      }
    }
  }

  const debug = value(env.SWIFTFRAME_DEBUG)?.toLowerCase();

  return {
    host,
    mac: value(env.SWIFTFRAME_MAC),
    clientName: value(env.SWIFTFRAME_CLIENT_NAME) ?? 'Claude',
    tokenFile:
      value(env.SWIFTFRAME_TOKEN_FILE) ??
      join(homedir(), '.swiftframe', `${(host ?? 'tv').replace(/[^a-zA-Z0-9.-]/g, '_')}.token`),
    uploadDirs: uploadDirs.length > 0 ? uploadDirs : undefined,
    verbose: debug === '1' || debug === 'true',
  };
}
