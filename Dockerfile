FROM node:22.13.1-bookworm-slim

WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm install -g pnpm@12.30.1

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY apps/runner/package.json apps/runner/package.json
COPY apps/web/package.json apps/web/package.json
COPY fixtures/demo-app/package.json fixtures/demo-app/package.json
COPY packages/analysis/package.json packages/analysis/package.json
COPY packages/browser/package.json packages/browser/package.json
COPY packages/contracts/package.json packages/contracts/package.json
COPY packages/eval/package.json packages/eval/package.json
COPY packages/reporting/package.json packages/reporting/package.json
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm --filter @feqa/demo-app exec playwright install --with-deps chromium \
    && pnpm --filter '!@feqa/desktop' -r build
