#!/usr/bin/env bash
# Turns a looping video of a skin into the animated WebP the app plays (no new APK needed).
# Usage: scripts/make-live-skin.sh in.mp4 out.webp [width=540] [fps=15] [quality=60]
# Keep the loop 2 to 4 seconds long and the result under about 3 MB, or weak phones stutter.
set -euo pipefail
in=${1:?input video}; out=${2:?output .webp}; width=${3:-540}; fps=${4:-15}; q=${5:-60}
ffmpeg -loglevel error -y -i "$in" -an -vf "fps=$fps,scale=$width:-2:flags=lanczos" -c:v libwebp_anim -lossless 0 -q:v "$q" -compression_level 4 -loop 0 "$out"
echo "$out: $(( $(stat -c%s "$out" 2>/dev/null || stat -f%z "$out") / 1024 )) KB"
