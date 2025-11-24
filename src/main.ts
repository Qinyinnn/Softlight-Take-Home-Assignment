import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { TaskPlanner } from './tasks/TaskPlanner.js';
import { WebNavigator } from './agents/WebNavigator.js';
import { CaptureService } from './utils/CaptureService.js';
import { DatasetWriter } from './utils/DatasetWriter.js';
import type { TaskInput } from './types.js';

async function main(): Promise<void> {
	const task = await loadTaskInput();
	console.log(`Inbound task: ${task.goal} (${task.id})`);

	const planner = new TaskPlanner();
	const plan = await planner.plan(task);
	console.log(`Generated ${plan.steps.length} steps for ${task.app}`);

	const captureService = new CaptureService();
	const navigator = new WebNavigator(captureService);
	const captures = await navigator.run(plan);

	const datasetWriter = new DatasetWriter();
	await datasetWriter.writeSummary(plan, captures);

	console.log(`Captured ${captures.length} UI states for task ${task.id}`);
}

async function loadTaskInput(): Promise<TaskInput> {
	const fileArg = process.argv[2];
	if (fileArg) {
		const content = await readFile(fileArg, 'utf-8');
		return JSON.parse(content) as TaskInput;
	}

	return { // return placeholder task input when no file is provided
		id: randomUUID(),
		app: 'Linear',
		goal: 'Create a new project',
		context: {
			notes: 'Placeholder input used when no JSON file is supplied.',
		},
	};
}

main().catch((error) => {
	console.error('Agent bootstrap failed:', error);
	process.exitCode = 1;
});
