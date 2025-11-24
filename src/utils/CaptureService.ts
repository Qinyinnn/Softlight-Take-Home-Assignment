import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Page } from 'playwright';
import { DATASET_ROOT } from '../config.js';
import type { CapturePayload, CapturedState } from '../types.js';

export class CaptureService {
  constructor(private rootDir = DATASET_ROOT) {}

  async capture(page: Page, payload: CapturePayload): Promise<CapturedState> {
    const folder = path.join(this.rootDir, payload.taskId);
    await fs.mkdir(folder, { recursive: true });

    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const fileName = `${payload.stepId}-${this.slugify(payload.label)}-${timestamp}.png`;
    const filePath = path.join(folder, fileName);

    await page.screenshot({ path: filePath, fullPage: true });

    const capture: CapturedState = {
      ...payload,
      path: filePath,
      timestamp: new Date().toISOString(),
      url: payload.url ?? page.url(),
    };

    const metaPath = `${filePath.replace(/\.png$/, '')}.json`;
    await fs.writeFile(metaPath, JSON.stringify(capture, null, 2), 'utf-8');

    return capture;
  }

  /**
   * Make a string URL-safe and filesystem-safe
   */
  private slugify(input: string): string { 
    return input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40);
  }
}
