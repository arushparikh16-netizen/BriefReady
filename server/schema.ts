import { z } from 'zod';

export const AnalyseBodySchema = z.object({
  text: z.string().min(1).max(4000),
  doc: z.enum(['request', 'reply']).optional(),
  projectType: z.enum(['website', 'app', 'design', 'content', 'general']).optional(),
});
