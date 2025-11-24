import { promises as fs } from 'node:fs';
import path from 'node:path';
import { DATASET_ROOT } from '../config.js';
import type { CapturedState, TaskPlan } from '../types.js';

export class DatasetWriter {
  constructor(private rootDir = DATASET_ROOT) {}

  async writeSummary(plan: TaskPlan, captures: CapturedState[]): Promise<void> {
    const folder = path.join(this.rootDir, plan.task.id);
    await fs.mkdir(folder, { recursive: true });

    const summary = {
      task: plan.task,
      steps: plan.steps,
      captures,
      capturedAt: new Date().toISOString(),
    };

    const filePath = path.join(folder, 'summary.json');
    await fs.writeFile(filePath, JSON.stringify(summary, null, 2), 'utf-8');
  }
}
