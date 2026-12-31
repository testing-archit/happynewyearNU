# Built on a Mac or by GitHub, never on the small server. What runs is only JavaScript, so it builds at full speed for any machine.
FROM --platform=$BUILDPLATFORM node:24-alpine AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
COPY package*.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production HOSTNAME=0.0.0.0 PORT=4180 NEXT_TELEMETRY_DISABLED=1
COPY --from=build /app/.next/standalone ./
USER node
EXPOSE 4180
CMD ["node", "--max-old-space-size=80", "server.js"]
