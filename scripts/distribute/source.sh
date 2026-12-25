# Use the current checkout's GitHub origin, or an explicit owner/repo.
# Never echo a remote URL, which may contain credentials.
distribution_source() {
  local slug="${SKILLS_REPOSITORY:-}" remote
  if [[ -z "$slug" ]]; then
    remote=$(git -C "$SCRIPT_DIR" config --get remote.origin.url 2>/dev/null || git -C "$SCRIPT_DIR" remote get-url origin) || return 1
    case "$remote" in
      https://github.com/*) slug=${remote#https://github.com/} ;;
      git@github.com:*) slug=${remote#git@github.com:} ;;
      ssh://git@github.com/*) slug=${remote#ssh://git@github.com/} ;;
    esac
    slug=${slug%.git}
  fi
  if [[ ! "$slug" =~ ^[a-zA-Z0-9][a-zA-Z0-9-]*/[a-zA-Z0-9_][a-zA-Z0-9_.-]*$ ]]; then
    printf 'Set SKILLS_REPOSITORY to a GitHub owner/repository.\n' >&2
    return 1
  fi
  printf '%s\n' "$slug"
}

# Preserve SSH transport from origin when SKILLS_REPOSITORY is not overridden;
# otherwise use HTTPS. Never echo a URL that may contain credentials.
distribution_clone_url() {
  local slug remote
  slug=$(distribution_source) || return 1
  if [[ -z "${SKILLS_REPOSITORY:-}" ]]; then
    remote=$(git -C "$SCRIPT_DIR" config --get remote.origin.url 2>/dev/null || git -C "$SCRIPT_DIR" remote get-url origin 2>/dev/null || true)
    case "$remote" in
      git@github.com:*|ssh://git@github.com/*)
        printf '%s\n' "$remote"
        return 0
        ;;
    esac
  fi
  printf 'https://github.com/%s.git\n' "$slug"
}
