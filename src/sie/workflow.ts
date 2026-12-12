import { WorkflowEntrypoint, type WorkflowEvent, type WorkflowStep } from 'cloudflare:workers';
import type { D1Database } from '@cloudflare/workers-types';
import { inspectCycleGate } from './store';

type Params = { cycleId: string };
type ArenaEnv = { ENVIRONMENT: string; SIE_SCOPE: string; DB: D1Database };

/** Control-plane inspection only. No provider adapter, registry or qualification. */
export class SieAutopilotWorkflow extends WorkflowEntrypoint<ArenaEnv, Params> {
  async run(event: WorkflowEvent<Params>, step: WorkflowStep) {
    if (this.env.ENVIRONMENT !== 'staging' || this.env.SIE_SCOPE !== 'arena-staging' ||
        event.workflowName !== 'parmar-ai-arena-staging-sie' || event.instanceId !== event.payload?.cycleId ||
        !/^(cron|manual)-[a-zA-Z0-9_-]{1,64}$/.test(event.instanceId)) {
      throw new Error('Invalid Arena Workflow invocation');
    }
    return step.do('inspect-cycle-v1', { retries: { limit: 2, delay: '1 second' }, timeout: '15 seconds' }, () =>
      inspectCycleGate(this.env.DB, event.instanceId, Date.now()));
  }
}
