import type { Article } from './article';
import { get, getAll } from './client';
import { gateName, Run, RunAnswer, runUrl } from './run';

/** The runs of a project that wait at a gate, or at one gate only. */
export async function waitingRuns(token: string, projectId: string, gate?: string): Promise<Run[]> {
  const query = { status: 'awaiting_approval' };
  const runs = await getAll<'runs', Run>(token, `/projects/${projectId}/runs`, 'runs', query);
  return runs.filter((run) => !gate || run.current_step === gate);
}

async function articleOf(token: string, run: Run): Promise<Article | null> {
  if (!run.article_id) return null;
  return (await get<{ article: Article }>(token, `/articles/${run.article_id}`)).article;
}

export async function waitTitle(token: string, run: Run): Promise<string> {
  const article = await articleOf(token, run);
  return article?.title ?? article?.primary_keyword ?? 'New article';
}

/** The step names the wait: after a rejection, the same gate opens again with a new step. */
export async function readWait(token: string, run: Run) {
  const { next_action: next } = await get<RunAnswer>(token, `/runs/${run.id}`);
  return { id: next.step_id ?? `${run.id}:${run.current_step}`, run, next };
}

export async function describeWait(token: string, { id, run, next }: Awaited<ReturnType<typeof readWait>>) {
  return {
    id,
    run_id: run.id,
    project_id: run.project_id,
    article_id: run.article_id,
    gate: run.current_step,
    gate_name: gateName(run.current_step),
    title: await waitTitle(token, run),
    next_action: next.kind,
    next_action_reason: next.reason,
    started_at: run.created_at,
    url: runUrl(run),
  };
}
