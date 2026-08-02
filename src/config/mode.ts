export type AppMode = 'local' | 'hosted';

const configuredMode = import.meta.env.VITE_MODE || import.meta.env.MODE;

export const APP_MODE: AppMode =
  configuredMode === 'hosted' ? 'hosted' : 'local';
export const isHostedMode = APP_MODE === 'hosted';
export const isLocalMode = APP_MODE !== 'hosted';
