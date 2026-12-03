FROM mcr.microsoft.com/playwright:v1.65.2-noble
WORKDIR /app
COPY package.json tsconfig.json ./
COPY src ./src
RUN npm install && npm run build
ENV PORT=8790
ENV DATA_DIR=/data/browser-profiles
EXPOSE 8790
CMD ["node", "dist/index.js"]
