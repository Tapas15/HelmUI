FROM mcr.microsoft.com/playwright:v1.65.2-noble
WORKDIR /app
COPY package.json tsconfig.json ./
COPY src ./src
RUN npm install && npm run build
ENV PORT=8790
ENV DATA_DIR=/data/browser-profiles
ENV HEADLESS=false
ENV DISPLAY=:99
EXPOSE 8790
CMD ["sh", "-c", "if [ \"$HEADLESS\" = \"false\" ]; then Xvfb :99 -screen 0 1280x800x24 -nolisten tcp & export DISPLAY=:99; fi; exec node dist/index.js"]
