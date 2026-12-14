// Keep this in step with Supabase Authentication > Rate Limits.
// This is a project-wide allowance, not a per-student quota.
const EMAILS_PER_HOUR = 30;

export function authCodeErrorMessage(error) {
  const code = error?.code;
  const message = typeof error?.message === "string" ? error.message : "";

  if (code === "user_not_found") {
    return "We couldn't find an account for this email. Check the address or create an account.";
  }

  if (code === "over_email_send_rate_limit") {
    const seconds = /(?:after|once every)\s+(\d+)\s+seconds?/i.exec(message);
    if (seconds) {
      return `Please wait ${Math.max(1, Number(seconds[1]))} seconds before requesting another code for this email.`;
    }
    if (/email rate limit exceeded/i.test(message)) {
      return `Our shared limit of ${EMAILS_PER_HOUR} authentication emails per hour has been reached. Please try again in about an hour.`;
    }
    return "This email has reached its code request limit. Please wait before trying again.";
  }

  if (code === "over_request_rate_limit") {
    return "Too many account requests from this connection. Please try again in 5 minutes.";
  }

  if (error?.status === 429) {
    return "Too many requests right now. Please wait a few minutes before trying again.";
  }

  if (code === "email_address_not_authorized") {
    return "We can't send codes to this address right now. Please contact ExamByte support.";
  }

  return "We couldn't send a code right now. Please try again later or contact ExamByte support.";
}
