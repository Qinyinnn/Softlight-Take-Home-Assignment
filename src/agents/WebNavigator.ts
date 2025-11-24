import {
  chromium,
  firefox,
  webkit,
  type Browser,
  type Page,
} from 'playwright';
import { DEFAULT_BROWSER, LINEAR_PROJECTS_URL, NOTION_HOME_URL, BROWSER_STATE_DIR } from '../config.js';
import type { CapturePayload, CapturedState, TaskPlan, TaskStep, TaskInput } from '../types.js';
import { CaptureService } from '../utils/CaptureService.js';

export class WebNavigator {
  constructor(
    private captureService: CaptureService,
    private browserName: 'chromium' | 'firefox' | 'webkit' = DEFAULT_BROWSER,
  ) {}

  async run(plan: TaskPlan): Promise<CapturedState[]> {
    const context = await this.launchPersistentContext();
    const page = await context.newPage();

    const captures: CapturedState[] = [];
    try {
      for (const [index, step] of plan.steps.entries()) {
        await this.executeStep(page, step, index + 1, plan.task);
        if (step.requiresCapture) {
          const payload: CapturePayload = {
            taskId: plan.task.id,
            stepId: step.id,
            label: step.description,
          };
          const capture = await this.captureService.capture(page, payload);
          captures.push(capture);
        }
      }
    } finally {
      await context.close();
    }

    return captures;
  }

  private async executeStep(page: Page, step: TaskStep, sequence: number, task: TaskInput): Promise<void> {
    console.log(`[Navigator] Step ${sequence}: ${step.description}`);

    // 1. Analyze the step description to determine intent
    const intent = this.determineIntent(step.description, task.goal);
    
    // 2. Execute based on intent
    switch (intent.type) {
      case 'NAVIGATE_HOME':
        await this.handleNavigation(page, task.app);
        break;
      case 'INTERACT':
        await this.handleInteraction(page, intent.keywords);
        break;
      case 'VALIDATE':
        console.log('[Navigator] Capturing validation state...');
        await page.waitForTimeout(1000);
        break;
      default:
        console.log(`[Navigator] Generic step execution for: ${step.description}`);
        await page.waitForTimeout(1000);
    }
  }

  private determineIntent(description: string, goal: string): { type: 'NAVIGATE_HOME' | 'INTERACT' | 'VALIDATE' | 'UNKNOWN', keywords: string[] } {
    const lowerDesc = description.toLowerCase();
    
    if (lowerDesc.includes('open') && lowerDesc.includes('authenticate')) {
      return { type: 'NAVIGATE_HOME', keywords: [] };
    }
    
    if (lowerDesc.includes('navigate') || lowerDesc.includes('interaction') || lowerDesc.includes('click')) {
      // Extract keywords from the goal to guide interaction
      // e.g. "Create a new project" -> ["new project", "create project", "new", "create"]
      const keywords = this.extractKeywordsFromGoal(goal);
      return { type: 'INTERACT', keywords };
    }

    if (lowerDesc.includes('validate') || lowerDesc.includes('capture success')) {
      return { type: 'VALIDATE', keywords: [] };
    }

    return { type: 'UNKNOWN', keywords: [] };
  }

  private extractKeywordsFromGoal(goal: string): string[] {
    const lowerGoal = goal.toLowerCase();
    const keywords: string[] = [];

    // Simple heuristic to generate variations
    // In a real system, an LLM would generate these semantic variations
    if (lowerGoal.includes('create') || lowerGoal.includes('new')) {
      keywords.push('new', 'create', 'add', '+');
      
      // Add specific object if present
      if (lowerGoal.includes('project')) keywords.push('new project', 'create project');
      if (lowerGoal.includes('database')) keywords.push('new page', 'create page', 'database', 'table', 'board', 'new database', 'empty database');
      if (lowerGoal.includes('page')) keywords.push('new page', 'create page', 'page', 'empty page');
    }
    
    if (lowerGoal.includes('filter')) {
      keywords.push('filter', 'search', 'view');
      // If we need to filter a database, we might need to open one first
      if (lowerGoal.includes('database')) {
         keywords.push('database', 'table', 'board', 'list', 'tasks', 'projects'); 
      }
    }

    // Add the full goal words as fallback
    const words = lowerGoal.split(' ').filter(w => w.length > 3 && !['how', 'the', 'and'].includes(w));
    keywords.push(...words);

    // Sort keywords by length descending to prioritize specific matches
    return [...new Set(keywords)].sort((a, b) => b.length - a.length);
  }

  private async handleNavigation(page: Page, appName: string): Promise<void> {
    let url = '';
    if (appName.toLowerCase().includes('linear')) {
      url = LINEAR_PROJECTS_URL;
    } else if (appName.toLowerCase().includes('notion')) {
      url = NOTION_HOME_URL;
    } else {
      console.log(`[Navigator] Unknown app ${appName}, defaulting to Google`);
      url = 'https://google.com';
    }

    console.log(`[Navigator] Navigating to ${url}...`);
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
    
    // Check for authentication status
    console.log('[Navigator] Checking authentication status...');
    
    // Give user 2 minutes to manually authenticate if needed
    const maxWaitTime = 120000;
    const startTime = Date.now();
    
    while (Date.now() - startTime < maxWaitTime) {
      const currentUrl = page.url();
      
      // Heuristic: If we are on a login page, we need to wait
      const isLoginPage = currentUrl.includes('login') || 
                          currentUrl.includes('signin') || 
                          (await page.locator('input[type="password"]').count() > 0);

      // Heuristic: If we are on the app's main domain and NOT on a login page, we assume success
      // For Linear: linear.app/[team]/...
      // For Notion: notion.so/[workspace]...
      if (!isLoginPage && (currentUrl.includes('linear.app') || currentUrl.includes('notion.so'))) {
         console.log('[Navigator] authenticated or public page detected.');
         break;
      }
      
      if (Date.now() - startTime > 5000 && (Date.now() - startTime) % 10000 < 1000) {
          console.log('[Navigator] Still waiting for authentication... Please log in manually.');
      }
      
      await page.waitForTimeout(2000);
    }
    
    console.log('[Navigator] Proceeding with task...');
    await page.waitForTimeout(2000); 
  }

  private async handleInteraction(page: Page, keywords: string[]): Promise<void> {
    console.log(`[Navigator] Looking for elements matching: ${keywords.join(', ')}`);
    
    // Try to find a button or link that matches one of the keywords
    for (const keyword of keywords) {
      try {
        // Try exact text match first
        const exactMatch = page.getByRole('button', { name: keyword, exact: true }).or(page.getByRole('link', { name: keyword, exact: true }));
        if (await exactMatch.count() > 0 && await exactMatch.first().isVisible()) {
            console.log(`[Navigator] Found exact match for "${keyword}"`);
            await exactMatch.first().click();
            await page.waitForTimeout(2000);
            await this.handleSecondaryInteraction(page, keywords);
            return;
        }

        // Try partial text match
        const partialMatch = page.getByText(keyword);
        if (await partialMatch.count() > 0) {
             // Filter for interactive elements
             const count = await partialMatch.count();
             for (let i = 0; i < count; i++) {
                 const el = partialMatch.nth(i);
                 if (await el.isVisible()) {
                     // Check if it looks clickable (simple heuristic)
                     const tagName = await el.evaluate(e => e.tagName.toLowerCase());
                     if (['button', 'a', 'input', 'div', 'span'].includes(tagName)) {
                         console.log(`[Navigator] Found partial match for "${keyword}"`);
                         await el.click({ timeout: 1000 }).catch(() => {}); // Ignore click errors
                         await page.waitForTimeout(2000);
                         await this.handleSecondaryInteraction(page, keywords);
                         return;
                     }
                 }
             }
        }
      } catch (e) {
        // Ignore errors and try next keyword
      }
    }
    
    console.log('[Navigator] No matching element found for keywords.');
  }

  private async handleSecondaryInteraction(page: Page, keywords: string[]): Promise<void> {
    // Look for secondary options that might appear after the initial click
    // e.g. "Empty page", "Table", "Database", "Board"
    const secondaryTerms = ['empty', 'blank', 'table', 'database', 'board', 'list', 'calendar', 'gallery', 'timeline', 'filter', 'add filter'];
    
    const secondaryKeywords = keywords.filter(k => 
        secondaryTerms.some(term => k.toLowerCase().includes(term))
    );
    
    // If the goal is filtering, explicitly look for the filter button as a secondary action
    if (keywords.some(k => k.includes('filter'))) {
        secondaryKeywords.push('filter', 'add filter');
    }

    for (const keyword of secondaryKeywords) {
        try {
            const el = page.getByText(keyword);
            if (await el.count() > 0 && await el.first().isVisible()) {
                console.log(`[Navigator] Found secondary match for "${keyword}"`);
                await el.first().click();
                await page.waitForTimeout(1000);
                return;
            }
        } catch (e) {}
    }
  }






  private launchBrowser(): Promise<Browser> {
    switch (this.browserName) {
      case 'firefox':
        return firefox.launch({ headless: false });
      case 'webkit':
        return webkit.launch({ headless: false });
      default:
        return chromium.launch({ headless: false });
    }
  }

  private async launchPersistentContext() {
    const contextOptions = {
      headless: false,
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      viewport: { width: 1280, height: 720 },
    };

    switch (this.browserName) {
      case 'firefox':
        return firefox.launchPersistentContext(BROWSER_STATE_DIR, contextOptions);
      case 'webkit':
        return webkit.launchPersistentContext(BROWSER_STATE_DIR, contextOptions);
      default:
        return chromium.launchPersistentContext(BROWSER_STATE_DIR, contextOptions);
    }
  }
}
