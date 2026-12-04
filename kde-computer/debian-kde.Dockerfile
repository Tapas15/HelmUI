# Standalone Debian KDE desktop (browser-accessible via Selkies/Webtop)
# No Sandbar agent/services - just the desktop you can control with mouse/keyboard.

FROM lscr.io/linuxserver/webtop:debian-kde

# Desktop control dependencies + common utilities
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        curl git wget nano python3 xdotool scrot ffmpeg vlc ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Custom control API (installed at build time; started by s6 at container boot)
COPY debian/control-api.py /usr/local/bin/control-api.py
COPY debian/s6-services/control-api /custom-services.d/control-api
COPY debian/custom-cont-init.d/99-fix-kde-session /custom-cont-init.d/99-fix-kde-session
COPY debian/custom-cont-init.d/98-install-tool-memory /custom-cont-init.d/98-install-tool-memory
COPY Docs/Tool.md /usr/share/kde-control/Tool.md
COPY debian/tool-memory.py /usr/local/bin/tool-memory
RUN chmod 0755 /usr/local/bin/control-api.py /custom-services.d/control-api /custom-cont-init.d/99-fix-kde-session /custom-cont-init.d/98-install-tool-memory /usr/local/bin/tool-memory

# Selkies web desktop (3000/3001) + control API (8080)
EXPOSE 3000 3001 8080

# Persistent home/config volume (lsio convention)
VOLUME /config
