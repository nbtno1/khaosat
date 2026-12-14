#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
exec node --env-file-if-exists=.env.production scripts/snapshot.cjs backup
