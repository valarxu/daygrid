FROM node:24-alpine
WORKDIR /app
RUN mkdir /data && chown node:node /data
COPY auth.mjs server.mjs ./
USER node
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:3000/api/health || exit 1
CMD ["node","server.mjs"]
