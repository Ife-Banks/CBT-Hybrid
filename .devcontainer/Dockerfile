FROM node:24-bookworm-slim

RUN npm install --global pnpm@12.11.2 \
    && mkdir -p /workspace /home/node/.local/share/pnpm/store \
    && chown -R node:node /workspace /home/node/.local/share/pnpm

USER node
WORKDIR /workspace
