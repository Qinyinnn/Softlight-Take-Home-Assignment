import path from 'node:path';

export const DATASET_ROOT = path.resolve(process.cwd(), 'datasets');
export const BROWSER_STATE_DIR = path.resolve(process.cwd(), '.browser-state');
export const DEFAULT_BROWSER: 'chromium' | 'firefox' | 'webkit' =
  (process.env.BROWSER as 'chromium' | 'firefox' | 'webkit') ?? 'chromium';
export const MAX_STEPS = Number(process.env.MAX_STEPS ?? 10);

export const LINEAR_BASE_URL = 'https://linear.app/softlight-jessica';
export const LINEAR_PROJECTS_URL = `${LINEAR_BASE_URL}/projects/all`;

export const NOTION_BASE_URL = 'https://www.notion.so';
export const NOTION_HOME_URL = NOTION_BASE_URL;
