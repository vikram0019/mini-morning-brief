# Web image. Build context: repository root.
FROM node:22-slim
WORKDIR /app

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace web --no-audit --no-fund

COPY apps/web apps/web
# Inlined into the browser bundle, so it must be an address the browser can reach.
ARG NEXT_PUBLIC_API_URL=http://localhost:4000
ENV NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL NEXT_TELEMETRY_DISABLED=1
RUN npm run build --workspace web

ENV NODE_ENV=production
RUN chown -R node:node apps/web/.next
USER node
CMD ["npm", "run", "start", "--workspace", "web"]
