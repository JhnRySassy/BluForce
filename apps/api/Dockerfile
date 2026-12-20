# Build from the repository root:  docker build -f apps/api/Dockerfile -t bluforce-api .
FROM node:22-alpine AS build
WORKDIR /repo
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/shared packages/shared
COPY apps/api apps/api
COPY apps/admin/package.json apps/admin/package.json
RUN npm ci --ignore-scripts --workspace @bluforce/shared --workspace @bluforce/api --include-workspace-root \
 && npm run build -w @bluforce/shared && npm run build -w @bluforce/api

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /repo/apps/api/package.json ./
# @bluforce/shared is bundled into dist/ by tsup (noExternal) and is not on the npm registry, so drop it
# (and devDependencies) from package.json first; otherwise npm tries to download it and the build fails with E404.
RUN node -e "const fs=require('fs');const p=require('./package.json');for(const n of Object.keys(p.dependencies||{}))if(n.startsWith('@bluforce/'))delete p.dependencies[n];delete p.devDependencies;fs.writeFileSync('package.json',JSON.stringify(p,null,2))" \
 && npm install --omit=dev --ignore-scripts --no-audit --no-fund
COPY --from=build /repo/apps/api/dist ./dist
USER node
EXPOSE 4000
HEALTHCHECK CMD wget -qO- http://localhost:4000/health || exit 1
CMD ["node", "dist/server.js"]
