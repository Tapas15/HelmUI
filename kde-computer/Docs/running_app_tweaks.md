# Runtime tweaks / known fixes

## KDE "not authorised to execute" / Plasma desktop workspace prompt

**Symptoms**
- KDE/Plasma shows an authorization prompt like "not authorised to execute this file" or Plasma desktop workspace execution error.
- Sometimes appears with `Unable to make the service VLC media player executable, aborting execution. No such file or directory.`

**Observed cause (this project)**
- A stale KDE autostart entry reappeared at `/config/.config/autostart/autostart.desktop` with:
  - `Exec=bash /config/.config/openbox/autostart`
  - `X-KDE-AutostartScript=true`
- KDE session restore tried to reopen a previously opened workflow `flow.mp4` (`/config/.config/session/dolphin_dolphin_dolphin`), triggering VLC. The `vlc` player package was not installed (only VLC libs/plugins were present), causing the VLC executable error.

**Manual fix (running container)**
```bash
# Disable bad KDE autostart entry
docker exec debian-kde bash -lc "mv /config/.config/autostart/autostart.desktop /config/.config/autostart/autostart.desktop.bak2 || true"

# Prevent KDE session restore from reopening old apps
docker exec debian-kde bash -lc "mkdir -p /config/.config && printf '[General]\nloginMode=emptySession\n' > /config/.config/ksmserverrc; rm -f /config/.config/session/*"

# Install VLC player if you want MP4 playback in desktop
docker exec debian-kde bash -lc "apt-get update && apt-get install -y --no-install-recommends vlc"
```

Then refresh the web desktop or restart the container:

```bash
docker restart debian-kde
```

## Docker image prevention (implemented in Dockerfile)

To prevent recurrence on fresh/rebuilt containers, the image now includes:

- `vlc` package install in `debian-kde.Dockerfile`.
- `/custom-cont-init.d/99-fix-kde-session` (linuxserver `custom-cont-init.d` hook) which on startup:
  - disables `/config/.config/autostart/autostart.desktop` if present,
  - sets KDE session restore to `loginMode=emptySession`,
  - clears `/config/.config/session/*`,
  - ensures `/config/.config` ownership for `abc:abc`.
