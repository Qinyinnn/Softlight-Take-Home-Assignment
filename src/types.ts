export type TaskInput = {
  id: string;
  app: string;
  goal: string;
  context?: Record<string, unknown>;
};

export type TaskStep = {
  id: string;
  description: string;
  target?: string;
  actionHints?: string[];
  requiresCapture?: boolean;
};

export type TaskPlan = {
  task: TaskInput;
  steps: TaskStep[];
};

export type CapturePayload = {
  taskId: string;
  stepId: string;
  label: string;
  url?: string;
  notes?: string;
};

export type CapturedState = CapturePayload & {
  path: string;
  timestamp: string;
};
