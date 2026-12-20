import type { MDXComponents } from 'mdx/types';
import defaultMdxComponents from 'fumadocs-ui/mdx';

/**
 * Fumadocs MDX component defaults (tables, callouts, cards, code blocks).
 * Next.js + fumadocs-mdx pick this file up automatically for every MDX page.
 */
export function useMDXComponents(components: MDXComponents): MDXComponents {
  return {
    ...defaultMdxComponents,
    ...components,
  };
}
