#!/usr/bin/env bash
# Get a Claude Code cloud session ready to build the site.
# Runs at session start (see .claude/settings.json) and does nothing on a local computer.
# Cloud machines (Ubuntu 24.04, x64) ship Ruby 3.1-3.3; this site needs the version in .ruby-version.
set -uo pipefail

[ "${CLAUDE_CODE_REMOTE:-}" = "true" ] || exit 0

cd "${CLAUDE_PROJECT_DIR:-$(dirname "$0")/../..}" || exit 0

# When .ruby-version changes, update the checksum: it is the "digest" of the
# ruby-<version>-ubuntu-24.04-x64.tar.gz asset at github.com/ruby/ruby-builder/releases.
RUBY_SHA256="a11b84469b76a38175bce72176f66389fc05b87a3e7545329e8685b01dcb2176"
RUBY_VERSION_WANTED="$(tr -d '[:space:]' < .ruby-version)"

# The prebuilt Ruby only works from this exact path.
RUBY_HOME="/opt/hostedtoolcache/Ruby/$RUBY_VERSION_WANTED"
RUBY_BIN="$RUBY_HOME/x64/bin"
LOG="${TMPDIR:-/tmp}/cloud-setup.log"
: > "$LOG"

# Anything printed here is read by Claude at the start of the session.
fail() {
	echo "Cloud setup failed: $1. The site cannot be built until this is fixed. Log: $LOG"
	tail -n 15 "$LOG"
	exit 0
}

SUDO=""
[ "$(id -u)" -eq 0 ] || SUDO="sudo"

if [ ! -x "$RUBY_BIN/ruby" ]; then
	archive="$(mktemp)"
	url="https://github.com/ruby/ruby-builder/releases/download/ruby-$RUBY_VERSION_WANTED/ruby-$RUBY_VERSION_WANTED-ubuntu-24.04-x64.tar.gz"
	curl -fsSL --retry 3 "$url" -o "$archive" >>"$LOG" 2>&1 || fail "could not download Ruby $RUBY_VERSION_WANTED"
	echo "$RUBY_SHA256  $archive" | sha256sum -c - >>"$LOG" 2>&1 || fail "the Ruby download does not match its checksum"
	{ $SUDO mkdir -p "$RUBY_HOME" && $SUDO tar xzf "$archive" -C "$RUBY_HOME" && $SUDO chown -R "$(id -u)" "$RUBY_HOME"; } >>"$LOG" 2>&1 || fail "could not unpack Ruby"
	rm -f "$archive"
fi

export PATH="$RUBY_BIN:$PATH"
if [ -n "${CLAUDE_ENV_FILE:-}" ]; then
	echo "export PATH=\"$RUBY_BIN:\$PATH\"" >> "$CLAUDE_ENV_FILE"
fi

ruby -v >>"$LOG" 2>&1 || fail "Ruby $RUBY_VERSION_WANTED does not run on this machine"
bundle check >>"$LOG" 2>&1 || bundle install --jobs 4 >>"$LOG" 2>&1 || fail "bundle install did not finish"

echo "Cloud setup done: Ruby $RUBY_VERSION_WANTED and the site's gems are ready. Build with: bundle exec jekyll build"
