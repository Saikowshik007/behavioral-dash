import samples from './legacy-sample-fingerprints.json';
import { emptyStory, storySchema } from './prep';

const sampleAnswers = new Set(samples);
const fields = ['situation', 'task', 'action', 'result', 'generic'];

async function fingerprint(values) {
  const bytes = new TextEncoder().encode(JSON.stringify(values));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('');
}

export async function convertPreviousAnswers(questionData) {
  const drafts = new Map();
  for (const [question, answer] of Object.entries(questionData)) {
    const values = fields.map((field) => typeof answer?.[field] === 'string' ? answer[field].trim() : '');
    if (!values.some(Boolean)) continue;
    const hash = await fingerprint(values);
    if (sampleAnswers.has(hash)) continue;
    const draft = drafts.get(hash) ?? { prompts: [], values };
    draft.prompts.push(question);
    drafts.set(hash, draft);
  }

  const stories = [];
  let skipped = 0;
  for (const [hash, { prompts, values }] of drafts) {
    const [situation, task, action, result, generic] = values;
    const notes = [generic, ...prompts.map((prompt) => 'Original prompt: ' + prompt)].filter(Boolean).join('\n\n');
    const parsed = storySchema.safeParse({
      ...emptyStory, id: 'previous-' + hash, title: prompts[0].trim().slice(0, 160) || 'Previous interview answer',
      notes, situation, task, action, result,
    });
    if (parsed.success) stories.push(parsed.data);
    else skipped += 1;
  }
  return { version: 1, stories, associations: [], skipped };
}
