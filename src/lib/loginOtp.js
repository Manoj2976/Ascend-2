// Pure helpers for the two-step sign-in flow, kept separate so they can be
// unit-tested without a browser. Step 1 (email + password) returns either a
// JWT (login OTP disabled on the backend) or { otpRequired: true } with no
// token; the JWT exists only after the emailed code validates in step 2.
export function loginNeedsOtp(response) {
  return Boolean(response?.otpRequired) && !response?.token;
}

export function loginIssuedToken(response) {
  return Boolean(response?.token);
}
