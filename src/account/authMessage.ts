const MESSAGES: Record<string, string> = {
  invalid_credentials: 'That email and password don’t match. Check both and try again.',
  user_already_exists: 'There is already an account for that email. Sign in instead.',
  email_address_invalid: 'That email address doesn’t work. Check it and try again.',
  email_address_not_authorized: 'We can’t send email to that address yet. Ask the person who runs Kin for a new password.',
  weak_password: 'That password is too easy to guess. Try a longer one.',
  same_password: 'That is already your password. Choose a new one.',
  over_email_send_rate_limit: 'Too many emails were sent. Wait a while, then try again.',
  over_request_rate_limit: 'Too many tries. Wait a few minutes, then try again.',
  signup_disabled: 'New accounts are closed at the moment.',
  user_banned: 'This account can’t sign in.',
  session_not_found: 'The link ran out. Ask for a new one.',
}

/** What to tell someone when signing in, signing up or changing a password fails. */
export function authMessage({ code, name }: { code?: string; name?: string }): string {
  if (code && Object.hasOwn(MESSAGES, code)) return MESSAGES[code]
  if (name === 'AuthRetryableFetchError') return 'We can’t reach the server. Check your connection and try again.'
  if (name === 'AuthSessionMissingError') return MESSAGES.session_not_found
  return 'Something went wrong. Try again.'
}
