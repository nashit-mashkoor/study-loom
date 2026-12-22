// Never include a match or the bundle in an error message.
export function checkClient(html) {
  const forbidden = [
    /sb_secret_[\w-]{10,}/,
    /sbp_[a-zA-Z0-9]{24,}/,
    /postgres(?:ql)?:\/\/[^\s"'<>/]+:[^\s"'<>]+@/i,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    /eyJ[\w-]{8,}\.eyJ[\w-]{8,}\.[\w-]{8,}/,
  ];
  if (forbidden.some((pattern) => pattern.test(html)))
    throw Error(
      "Potential private credential in browser build. Deployment blocked.",
    );
}
