#!/usr/bin/env bash
# Restore the Ubuntu archive as an apt source when the runner image lacks it.
# Some GitHub-hosted ubuntu-26.04 runners (image 20261207) start with only the
# packages.microsoft.com source, so `playwright install --with-deps` cannot
# find its font packages and fails with "Unable to locate package". When an
# Ubuntu archive source is already configured this does nothing.
# Usage: bash scripts/ci/ubuntu-apt-sources.sh   (APT_ROOT=<dir> for tests)
set -eu
root="${APT_ROOT:-}"
apt_dir="$root/etc/apt"
if grep -rqsE 'archive\.ubuntu\.com|ports\.ubuntu\.com|apt-mirrors\.txt' \
    "$apt_dir/sources.list" "$apt_dir/sources.list.d" 2>/dev/null; then
  exit 0
fi
codename="$(. "$root/etc/os-release" && echo "${VERSION_CODENAME:-${UBUNTU_CODENAME:-}}")"
[ -n "$codename" ] || { echo "::error::cannot read the Ubuntu codename"; exit 1; }
keyring=/usr/share/keyrings/ubuntu-archive-keyring.gpg
file="$apt_dir/sources.list.d/openfund-ubuntu.sources"
echo "::warning::no Ubuntu archive apt source on this runner; adding $file for $codename"
content="Types: deb
URIs: http://archive.ubuntu.com/ubuntu
Suites: $codename $codename-updates $codename-backports
Components: main universe
Signed-By: $keyring

Types: deb
URIs: http://security.ubuntu.com/ubuntu
Suites: $codename-security
Components: main universe
Signed-By: $keyring
"
if [ -n "$root" ]; then
  mkdir -p "$(dirname "$file")"; printf '%s' "$content" > "$file"
else
  printf '%s' "$content" | sudo tee "$file" > /dev/null
fi
