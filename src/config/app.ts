/**
 * Runtime configuration from build-time env vars (see .env.example).
 * Only PUBLIC values belong here: everything in VITE_* ends up in the bundle.
 */
const env = import.meta.env;

export const appConfig = {
  esploraApiUrl: (env.VITE_ESPLORA_API_URL as string | undefined) || 'https://mempool.space/api',
  explorerUrl: (env.VITE_EXPLORER_URL as string | undefined) || 'https://mempool.space',
  providerName: (env.VITE_PROVIDER_NAME as string | undefined) || 'mempool.space',
  repoUrl: (env.VITE_REPO_URL as string | undefined) || 'https://github.com/Iridexx/Bitcoin_Quantum_Check',
};
