#!/usr/bin/env bash
# Pack the renderer .rock.
#
# rockcraft only sees the directory holding rockcraft.yaml, and the
# renderer's sources live one level up, so stage exactly what the parts
# need into a temporary project and pack that.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="$(dirname "${here}")"
stage="$(mktemp -d)"
trap 'rm -rf "${stage}"' EXIT

cp "${here}/rockcraft.yaml" "${stage}/"
cp "${root}/package.json" "${root}/package-lock.json" "${stage}/"
cp -r "${root}/renderer" "${stage}/renderer"
find "${stage}/renderer" -name __pycache__ -type d -prune -exec rm -rf {} +

cd "${stage}"
rockcraft pack "$@"
mv ./*.rock "${root}/"
