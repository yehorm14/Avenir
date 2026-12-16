#!/usr/bin/env bash
# Install Avenir's Python dependencies from the committed lock (uv.lock), hash-checked, then the project itself.
# Usage: scripts/install-python-deps.sh PYTHON [EXTRA...]   e.g. scripts/install-python-deps.sh .venv/bin/python dev data
# uv is used only to export the lock to a hashed requirements file; pip does the install.
set -euo pipefail
UV_VERSION="0.11.32"
python="${1:?usage: scripts/install-python-deps.sh PYTHON [EXTRA...]}"
shift
cd "$(dirname "$0")/.."

uv_cmd=()
if command -v uv >/dev/null 2>&1 && [[ "$(uv --version | awk '{print $2}')" == "$UV_VERSION" ]]; then
  uv_cmd=(uv)
else
  "$python" -m pip install --quiet "uv==$UV_VERSION"
  uv_cmd=("$python" -m uv)
fi

extras=()
for extra in "$@"; do extras+=(--extra "$extra"); done
requirements="$(mktemp)"
trap 'rm -f "$requirements"' EXIT
"${uv_cmd[@]}" export --frozen --no-emit-project --format requirements-txt "${extras[@]}" --output-file "$requirements" >/dev/null
"$python" -m pip install --require-hashes -r "$requirements"
"$python" -m pip install --no-deps -e .
