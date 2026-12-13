# Use the current checkout's GitHub origin, or an explicit owner/repo.
# Never echo a remote URL, which may contain credentials.
distribution_source() {
  local slug="${SKILLS_REPOSITORY:-}" remote
  if [[ -z "$slug" ]]; then
    remote=$(git -C "$SCRIPT_DIR" remote get-url origin) || return 1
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
