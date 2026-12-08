#!/usr/bin/env bash
# One-off MongoDB backup (plan 0001 D-34): a gzipped mongodump archive, made
# with the official mongo image so the host needs only Docker.
#
#   MONGODB_URI='mongodb://…/lms?replicaSet=rs0' scripts/backup.sh [out-dir] [keep]
#
# out-dir defaults to ./backups, keep (newest archives kept) to 14.
# For daily backups prefer Dokploy's database backups (docs/backups.md).
set -euo pipefail

: "${MONGODB_URI:?Set MONGODB_URI (the same value the app uses)}"
OUT_DIR="${1:-./backups}"
KEEP="${2:-14}"
IMAGE="${MONGO_TOOLS_IMAGE:-mongo:7}"

mkdir -p "$OUT_DIR"
OUT_DIR="$(cd "$OUT_DIR" && pwd)"
NAME="lms-$(date -u +%Y%m%dT%H%M%SZ).archive.gz"

# A database on this machine is "localhost" to us but not to the container.
URI="${MONGODB_URI//127.0.0.1/host.docker.internal}"
URI="${URI//localhost/host.docker.internal}"
if [[ "$URI" != "$MONGODB_URI" && "$URI" != *directConnection=* ]]; then
  # A local replica set advertises 127.0.0.1, which the container can't reach: talk to it directly.
  [[ "$URI" == *\?* ]] && URI="$URI&directConnection=true" || URI="$URI?directConnection=true"
fi

echo "Dumping to $OUT_DIR/$NAME"
docker run --rm --add-host=host.docker.internal:host-gateway -v "$OUT_DIR:/backup" "$IMAGE" \
  mongodump --uri="$URI" --archive="/backup/$NAME" --gzip --quiet

SIZE=$(du -h "$OUT_DIR/$NAME" | cut -f1)
echo "Done: $NAME ($SIZE)"

# Keep the newest $KEEP archives.
ls -1t "$OUT_DIR"/lms-*.archive.gz | tail -n +"$((KEEP + 1))" | while read -r old; do
  echo "Removing old backup $(basename "$old")"
  rm -f -- "$old"
done
