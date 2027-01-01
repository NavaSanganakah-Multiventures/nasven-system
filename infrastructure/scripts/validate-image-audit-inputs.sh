# Sourced by the manual inspection job. Emit only fixed diagnostics in public logs.
validate_audit_inputs() {
    local field
    for field in HOST PORT LOGIN APP_DIR PIN; do
        printf -v "$field" '%s' "${!field-}"
        # GitHub UI pastes may include CRLF. Reject embedded whitespace.
        printf -v "$field" '%s' "${!field%$'\n'}"
        printf -v "$field" '%s' "${!field%$'\r'}"
    done
    [[ "$HOST" =~ ^[a-zA-Z0-9][a-zA-Z0-9.-]*$ ]] || { echo '::error::Invalid VPS_HOST format'; return 1; }
    [[ "$PORT" =~ ^[0-9]{1,5}$ ]] && (( 10#$PORT >= 1 && 10#$PORT <= 65535 )) ||
        { echo '::error::Invalid VPS_PORT'; return 1; }
    PORT=$((10#$PORT))
    [[ "$LOGIN" =~ ^[a-zA-Z_][a-zA-Z0-9_-]*$ ]] || { echo '::error::Invalid VPS_USERNAME'; return 1; }
    # SSH runs from the login home. Resolve home-relative paths there.
    if [[ "$APP_DIR" == '~/'* ]]; then
        APP_DIR=${APP_DIR#\~/}
        # A home-relative input must remain relative after normalization.
        [[ "$APP_DIR" != /* ]] || { echo '::error::Invalid VPS_APP_DIR'; return 1; }
    elif [[ "$APP_DIR" != /* ]]; then
        echo '::error::Invalid VPS_APP_DIR'; return 1
    fi
    [[ "$APP_DIR" =~ ^[a-zA-Z0-9_./][a-zA-Z0-9_./-]*$ && "/$APP_DIR/" != */../* ]] ||
        { echo '::error::Invalid VPS_APP_DIR'; return 1; }
    [[ -n "$PIN" ]] || { echo '::error::Missing VPS_HOST_KEY_FINGERPRINT'; return 1; }
    KEY=${KEY:-}
    KEY=${KEY//$'\r\n'/$'\n'}
    while [[ "$KEY" == *$'\n' || "$KEY" == *$'\r' ]]; do KEY=${KEY%?}; done
    [[ -n "$KEY" ]] || { echo '::error::Missing VPS_SSH_KEY'; return 1; }
}
