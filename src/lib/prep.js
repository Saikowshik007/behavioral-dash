import { z } from 'zod';

export const principles = [
  'Customer Obsession', 'Ownership', 'Invent and Simplify', 'Are Right, A Lot',
  'Learn and Be Curious', 'Hire and Develop the Best', 'Insist on the Highest Standards',
  'Think Big', 'Bias for Action', 'Frugality', 'Earn Trust', 'Dive Deep',
  'Have Backbone; Disagree and Commit', 'Deliver Results',
  'Strive to be Earth’s Best Employer', 'Success and Scale Bring Broad Responsibility',
];

export const storyFields = {
  situation: 'Situation', task: 'Your responsibility', action: 'What you did',
  result: 'What changed', lesson: 'What you learned', evidence: 'Metrics and evidence',
};

const detail = z.string().trim().max(4000);
export const storySchema = z.object({
  id: z.string().trim().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,99}$/),
  title: z.string().trim().min(1).max(160),
  company: z.string().trim().max(160),
  date: z.string().regex(/^(?:\d{4}-(?:0[1-9]|1[0-2]))?$/),
  tags: z.array(z.enum(principles)).max(principles.length),
  notes: z.string().trim().max(10000),
  sourceText: z.string().max(20000).default(''),
  situation: detail,
  task: detail,
  action: detail,
  result: detail,
  lesson: detail,
  evidence: detail,
  reviewed: z.boolean(),
});

const association = z.object({
  questionId: z.string().max(50),
  storyId: storySchema.shape.id,
  angle: z.string().max(500),
  rank: z.number().int().min(0).max(1000).default(0),
});

export const librarySchema = z.object({
  version: z.literal(1),
  stories: z.array(storySchema).max(500),
  associations: z.array(association).max(1000).default([]),
});

export const emptyLibrary = { version: 1, stories: [], associations: [] };

export const emptyStory = {
  title: '', company: '', date: '', tags: [], notes: '', sourceText: '', reviewed: false,
  ...Object.fromEntries(Object.keys(storyFields).map((key) => [key, ''])),
};

const q = (id, tag, text, gap = '') => ({ id: String(id), tag, text, gap });
export const questions = [
  q(11, 'Dive Deep', 'Tell me about a time you had to dive deep into a problem.'),
  q(4, 'Deliver Results', 'Describe a time you worked under a tight deadline.'),
  q(6, 'Invent and Simplify', 'Tell me about a time you simplified a complex process.'),
  q(1, 'Learn and Be Curious', 'Tell me about a time you failed at work. What did you learn?', 'What specifically failed, and what did you change afterward?'),
  q(2, 'Have Backbone; Disagree and Commit', 'Tell me about a time you disagreed with a manager or coworker.', 'What did the other person want, and how did the disagreement end?'),
  q(3, 'Customer Obsession', 'Tell me about a difficult customer situation. How did you handle it?', 'What did the customer need, and how did you learn about it?'),
  q(5, 'Ownership', 'Describe a time you took on work outside your responsibilities.'),
  q(7, 'Bias for Action', 'How did you make a decision with incomplete information?', 'What information was missing when you made the decision?'),
  q(8, 'Learn and Be Curious', 'Describe a time you received negative feedback.', 'What was the actual feedback, and what did you change in response?'),
  q(9, 'Deliver Results', 'Tell me about the accomplishment you’re proudest of.'),
  q(10, 'Bias for Action', 'Give me an example of a calculated risk you took.', 'What could have gone wrong, and how did you limit the downside?'),
  q(12, 'Learn and Be Curious', 'Describe a time you had to learn something completely new.'),
  q(13, 'Invent and Simplify', 'Tell me about a time you improved a process.'),
  q(14, 'Invent and Simplify', 'Give me an example of when you were innovative.'),
  q(15, 'Are Right, A Lot', 'Tell me about a time you had to make a tough decision.', 'What options did you weigh, and why did you choose that one?'),
  q(16, 'Deliver Results', 'Describe a time you exceeded expectations.'),
  q(17, 'Frugality', 'Tell me about a time you worked with limited resources.', 'Which resource was constrained, and what trade-off did you make?'),
  q(18, 'Earn Trust', 'Give me an example of when you influenced others.'),
  q(19, 'Deliver Results', 'Tell me about a time you delivered results despite obstacles.'),
  q(20, 'Bias for Action', 'Describe a time you had to deal with ambiguity.', 'What was unclear, and how did you create enough clarity to move forward?'),
  q(21, 'Learn and Be Curious', 'Tell me about a mistake you made.', 'What was your mistake, and what did you do differently afterward?'),
  q(22, 'Ownership', 'Give me an example of when you went above and beyond.'),
  q(23, 'Earn Trust', 'Tell me about a time you had to convince someone.', 'Who needed convincing, and what changed their mind?'),
  q(24, 'Invent and Simplify', 'Describe a problem you solved that initially seemed impossible.'),
  q(25, 'Bias for Action', 'Tell me about a time you had to prioritize competing demands.', 'What demands competed, and what did you choose to defer?'),
];

const significantWords = (value) => new Set(
  (value.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((word) => word.length >= 5),
);

export function rankStories(library, preset, prompt) {
  const linked = library.associations.filter(({ questionId }) => questionId === preset?.id)
    .sort((a, b) => a.rank - b.rank);
  const words = significantWords(prompt);
  return library.stories.map((story) => {
    const index = linked.findIndex(({ storyId }) => storyId === story.id);
    const angle = linked[index]?.angle ?? '';
    const tagMatch = preset && story.tags.includes(preset.tag);
    const content = significantWords([story.title, story.notes, story.sourceText, story.action, story.result, ...story.tags].join(' '));
    const overlap = [...words].filter((word) => content.has(word)).length;
    const score = (index === -1 ? 0 : 100 - index) + (tagMatch ? 15 : 0) + Math.min(overlap, 10);
    return { story, score, angle, reason: angle || (tagMatch ? 'Tagged ' + preset.tag : '') };
  }).sort((a, b) => b.score - a.score || Number(b.story.reviewed) - Number(a.story.reviewed));
}

export function hasCoreFacts(story) {
  return Boolean(story.situation && story.action && story.result && story.reviewed);
}

export function buildPracticeOutline(story, preset, angle) {
  if (preset?.gap) return { clarification: preset.gap };
  if (!hasCoreFacts(story)) {
    return { clarification: 'Review the story and confirm what happened, what you personally did, and what changed.' };
  }
  return {
    cues: Object.keys(storyFields).filter((key) => key !== 'evidence' && story[key])
      .map((key) => storyFields[key] + ' — ' + story[key]),
    followUps: ['What did you personally own?', 'How did you verify the result?'],
    angle,
  };
}
