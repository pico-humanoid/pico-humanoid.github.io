import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { softwareLoader } from './software/loader';

export const collections = {
  software: defineCollection({
    loader: softwareLoader,
    schema: z.object({
      path: z.string(),
      revision: z.string(),
      title: z.string(),
      html: z.string(),
      indexAfter: z.string().optional(),
      hasTitle: z.boolean(),
      headings: z.array(z.object({ depth: z.number(), slug: z.string(), text: z.string() })),
    }),
  }),
};
