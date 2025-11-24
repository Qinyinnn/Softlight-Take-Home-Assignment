import { randomUUID } from 'node:crypto';
import type { TaskInput, TaskPlan, TaskStep } from '../types.js';

export class TaskPlanner {
  async plan(task: TaskInput): Promise<TaskPlan> {
    const steps = this.deriveGenericSteps(task).slice(0, 5);
    return { task, steps };
  }

  private deriveGenericSteps(task: TaskInput): TaskStep[] {
    const base: TaskStep[] = [
      {
        id: randomUUID(),
        description: `Open ${task.app} and authenticate if needed`,
        requiresCapture: true,
      },
      {
        id: randomUUID(),
        description: `Navigate toward the area related to: ${task.goal}`,
        requiresCapture: true,
      },
      {
        id: randomUUID(),
        description: 'Perform the key interaction (click, fill, drag, etc.)',
        requiresCapture: true,
      },
      {
        id: randomUUID(),
        description: 'Validate the result and capture success state',
        requiresCapture: true,
      },
    ];

    if (task.context?.['extraStep']) {
      base.push({
        id: randomUUID(),
        description: String(task.context['extraStep']),
        requiresCapture: true,
      });
    }

    return base;
  }
}
