FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx prisma generate && npx tsc -p .
ENV NODE_ENV=production
EXPOSE 4000
# SEED_DEMO=true стирает базу и создаёт демо-данные при каждом запуске
CMD ["sh", "-c", "npx prisma migrate deploy && if [ \"$SEED_DEMO\" = true ]; then node dist/seed/seed.js; fi && exec node dist/main.js"]
