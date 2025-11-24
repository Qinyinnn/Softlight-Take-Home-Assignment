# Dataset Capture Workflow

Each capture run writes assets under `datasets/<taskId>`.

```
datasets/
  <taskId>/
    summary.json          # full plan, steps, and capture metadata
    <stepId>-<slug>-<ts>.png
    <stepId>-<slug>-<ts>.json
```

1. Provide a JSON task request (or rely on the default sample) when running `npm run dev`.
2. The planner emits ordered steps with `requiresCapture` toggles.
3. The navigator replays every step in Playwright. Whenever `requiresCapture` is true it calls `CaptureService.capture`, which writes both the PNG and a metadata JSON that stores URL, timestamp, and any notes.
4. After the run, `DatasetWriter.writeSummary` aggregates all captures plus task details into `summary.json` for that taskId.
5. To organize 3–5 workflows, run the agent per scenario (e.g., Linear project creation, Notion database filter) so each task gets its own folder. Add a short blurb per task into the summary under `task.context.description`.

This structure keeps raw screenshots and structured metadata side-by-side, making it easy to zip/share the `datasets` directory as part of the deliverable.
