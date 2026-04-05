/**
 * Suggested GitHub URLs for the import field: popular open-source repos plus the author portfolio.
 * One entry is chosen at random on each full page load and on session reset — nothing is imported until the user submits.
 */
const OPEN_SOURCE_TOP_50 = [
  "https://github.com/facebook/react",
  "https://github.com/vuejs/vue",
  "https://github.com/vercel/next.js",
  "https://github.com/angular/angular",
  "https://github.com/sveltejs/svelte",
  "https://github.com/solidjs/solid",
  "https://github.com/remix-run/react-router",
  "https://github.com/TanStack/query",
  "https://github.com/microsoft/TypeScript",
  "https://github.com/nodejs/node",
  "https://github.com/denoland/deno",
  "https://github.com/oven-sh/bun",
  "https://github.com/golang/go",
  "https://github.com/rust-lang/rust",
  "https://github.com/ziglang/zig",
  "https://github.com/swiftlang/swift",
  "https://github.com/python/cpython",
  "https://github.com/django/django",
  "https://github.com/pallets/flask",
  "https://github.com/psf/requests",
  "https://github.com/pydantic/pydantic",
  "https://github.com/tensorflow/tensorflow",
  "https://github.com/pytorch/pytorch",
  "https://github.com/huggingface/transformers",
  "https://github.com/apache/spark",
  "https://github.com/apache/kafka",
  "https://github.com/kubernetes/kubernetes",
  "https://github.com/moby/moby",
  "https://github.com/grpc/grpc",
  "https://github.com/prometheus/prometheus",
  "https://github.com/grafana/grafana",
  "https://github.com/hashicorp/terraform",
  "https://github.com/ansible/ansible",
  "https://github.com/hashicorp/vault",
  "https://github.com/traefik/traefik",
  "https://github.com/caddyserver/caddy",
  "https://github.com/redis/redis",
  "https://github.com/mongodb/mongo",
  "https://github.com/prisma/prisma",
  "https://github.com/supabase/supabase",
  "https://github.com/strapi/strapi",
  "https://github.com/nestjs/nest",
  "https://github.com/expressjs/express",
  "https://github.com/fastify/fastify",
  "https://github.com/prettier/prettier",
  "https://github.com/eslint/eslint",
  "https://github.com/vitejs/vite",
  "https://github.com/webpack/webpack",
  "https://github.com/babel/babel",
  "https://github.com/lodash/lodash",
] as const;

/** Personal portfolio (default branch path). */
export const PORTFOLIO_GITHUB_URL = "https://github.com/mravariya/portfolio/tree/main" as const;

export const SAMPLE_GITHUB_POOL: readonly string[] = [...OPEN_SOURCE_TOP_50, PORTFOLIO_GITHUB_URL];

export function randomSampleGithubUrl(): string {
  const pool = SAMPLE_GITHUB_POOL;
  const i = Math.floor(Math.random() * pool.length);
  return pool[i]!;
}
