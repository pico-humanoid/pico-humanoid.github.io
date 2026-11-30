import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { docSources } from './data/docs';
import { repositoryDocsLoader } from './software/loader';

export const collections = {
  documents: defineCollection({
    loader: repositoryDocsLoader,
    schema: z.object({
      section: z.enum(docSources.map(source => source.section)),
      repository: z.string(),
      path: z.string(),
      href: z.string(),
      revision: z.string(),
      title: z.string(),
      html: z.string(),
      indexAfter: z.string().optional(),
      hasTitle: z.boolean(),
      headings: z.array(z.object({ depth: z.number(), slug: z.string(), text: z.string() })),
    }),
  }),
};
