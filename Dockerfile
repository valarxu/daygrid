FROM nginx:stable-alpine@sha256:83cc137be6094da4a311e2882a048eb15d463ff06250f4c05dd611d27468bdce
COPY deploy/container.conf /etc/nginx/nginx.conf
COPY index.html style.css app.js merge.js sync.js icons.js landscape.js pixel-scenes.js scenes.js almanac.js manifest.webmanifest sw.js apple-touch-icon.png /srv/daygrid/
COPY assets/ /srv/daygrid/assets/
USER nginx
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=4s --start-period=5s --retries=3 CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1
ENTRYPOINT ["nginx", "-g", "daemon off;"]
