# Receita do contêiner do servidor. A mesma imagem roda no ambiente local,
# na máquina única do desenho barato e no Fargate do desenho completo.
FROM node:24-alpine AS base
RUN corepack enable
WORKDIR /repo

FROM base AS construir
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter @atlas/api
COPY apps/api apps/api
RUN pnpm --filter @atlas/api construir \
 && pnpm --filter @atlas/api deploy --prod --legacy /saida

FROM node:24-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --from=construir /saida/package.json ./
COPY --from=construir /saida/node_modules ./node_modules
COPY --from=construir /repo/apps/api/dist ./dist
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=3s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/saude').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "dist/servidor.js"]
