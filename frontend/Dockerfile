# =====================================================================
# frontend
#
# The Vite dev server, deliberately. This is a local-development and
# demonstration project: the dev server gives hot reload, readable stack
# traces and no build step on `docker compose up`.
#
# A production build is one command away and the second stage below shows
# it - `docker build --target production .` serves the built bundle with
# `vite preview` instead.
# =====================================================================

FROM node:20-alpine AS base
WORKDIR /app

# Dependencies first, so a source change does not reinstall them.
COPY package.json package-lock.json* ./
RUN npm install --no-audit --no-fund

COPY . .

# ---------- development (default) ----------
FROM base AS development
ARG VITE_API_URL=http://localhost:8000/api
ENV VITE_API_URL=$VITE_API_URL
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173"]

# ---------- production bundle ----------
FROM base AS production
ARG VITE_API_URL=http://localhost:8000/api
ENV VITE_API_URL=$VITE_API_URL
RUN npm run build
EXPOSE 5173
CMD ["npm", "run", "preview", "--", "--host", "0.0.0.0", "--port", "5173"]
