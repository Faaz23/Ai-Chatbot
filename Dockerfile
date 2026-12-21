FROM node:24-bookworm-slim AS frontend
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY app ./app
COPY next.config.mjs tsconfig.json postcss.config.mjs ./
RUN npm run build
FROM python:3.12-slim
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY backend ./backend
COPY --from=frontend /app/out ./out
RUN useradd -m studycompass && mkdir -p /app/.studycompass && chown studycompass:studycompass /app/.studycompass
USER studycompass
EXPOSE 8000
CMD ["python","-m","uvicorn","backend.app:app","--host","0.0.0.0","--port","8000"]
