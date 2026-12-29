FROM node:22.22-alpine AS builder

WORKDIR /app
ENV PNPM_MAX_WORKERS=1 RAYON_NUM_THREADS=2

RUN corepack enable && corepack prepare pnpm@11.19.0 --activate

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN NODE_OPTIONS=--max-old-space-size=256 pnpm install --frozen-lockfile --child-concurrency=1 --network-concurrency=1

COPY . .
RUN NODE_OPTIONS=--max-old-space-size=768 pnpm run build

FROM nginx:1.30-alpine AS runtime

COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=3s --start-period=10s --retries=3 \
  CMD wget -q --spider http://127.0.0.1/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]
