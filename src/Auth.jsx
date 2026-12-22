import React, { useState } from "react";
import {
  Layers,
  ArrowRight,
  Eye,
  EyeOff,
  MailCheck,
  LockKeyhole,
  Mail,
  ArrowLeft,
} from "lucide-react";

const screens = {
  login: ["Welcome back", "Sign in to pick up where you left off.", "Sign in"],
  signup: [
    "Create your account",
    "Organize your courses and track your progress across devices.",
    "Create account",
  ],
  forgot: [
    "Forgot your password?",
    "Enter your account email and we’ll send you a link to reset your password.",
    "Send reset link",
  ],
  reset: [
    "Choose a new password",
    "Use a unique password you haven't used before.",
    "Save new password",
  ],
};

function Password({ confirm, login }) {
  const [shown, show] = useState(false);
  const id = confirm ? "confirm" : "password";
  return (
    <div>
      <label htmlFor={id}>
        {confirm ? "Confirm password" : login ? "Password" : "New password"}
      </label>
      <div className="field">
        <LockKeyhole />
        <input
          id={id}
          name={id}
          autoComplete={login ? "current-password" : "new-password"}
          type={shown ? "text" : "password"}
          required
          minLength={login ? 1 : 14}
          placeholder={
            login
              ? "Enter your password"
              : confirm
                ? "Repeat your password"
                : "At least 14 characters"
          }
        />
        <button
          type="button"
          aria-label={
            (shown ? "Hide " : "Show ") +
            (confirm ? "confirmation" : "typed characters")
          }
          aria-pressed={shown}
          onClick={() => show(!shown)}
        >
          {shown ? <EyeOff /> : <Eye />}
        </button>
      </div>
    </div>
  );
}

export default function Auth({ client, page, invalid, finish }) {
  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(""),
    [error, setError] = useState(
      invalid
        ? "This email link is invalid or has expired. Request a new one."
        : "",
    );
  const [title, description, action] = screens[page];
  const login = page === "login",
    signup = page === "signup",
    reset = page === "reset",
    forgot = page === "forgot";
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const { email, password, confirm } = Object.fromEntries(
      new FormData(event.currentTarget),
    );
    if ((reset || signup) && password !== confirm)
      return setError("The passwords don’t match.");
    setBusy(true);
    setError("");
    const redirectTo = location.origin + "/";
    try {
      const { data, error: failure } = await (login
        ? client.auth.signInWithPassword({ email, password })
        : signup
          ? client.auth.signUp({
              email,
              password,
              options: { emailRedirectTo: redirectTo },
            })
          : forgot
            ? client.auth.resetPasswordForEmail(email, { redirectTo })
            : client.auth.updateUser({ password }));
      if (failure) {
        if (failure.status === 429)
          return setError(
            "Too many requests. Please wait a few minutes and try again.",
          );
        if (failure.code === "email_not_confirmed")
          return setError("Confirm your email before signing in.");
        if (failure.code === "weak_password")
          return setError(
            "Choose a stronger password with letters, numbers and symbols.",
          );
        return setError(
          login
            ? "Check your email and password and try again."
            : reset
              ? "Couldn’t update your password. Request a new link and try again."
              : forgot
                ? "Couldn’t send the email. Try again later."
                : "Couldn’t create your account. Try signing in or resetting your password.",
        );
      }
      if (reset) finish();
      if (forgot)
        setNotice(
          "If there’s an account for this email, a reset link is on its way. Open it to choose a new password.",
        );
      if (signup && !data.session)
        setNotice(
          "Check your inbox for a confirmation link. If you already have an account, sign in or reset your password.",
        );
    } catch {
      setError(
        "Couldn’t reach Studyloom. Check your connection and try again.",
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="authShell">
      <div className="authArt">
        <div className="wordmark">
          <Layers /> Studyloom
        </div>
        <div className="intro">
          <h2>
            One place for
            <br />
            every course.
          </h2>
          <p>
            Bring lectures, assignments and projects together in a daily study
            plan.
          </p>
        </div>
        <Landscape />
      </div>
      <div className="authPane">
        <div className="authForm">
          {notice ? (
            <div role="status">
              <MailCheck className="mailIcon" />
              <h1>Check your email</h1>
              <p>{notice}</p>
              <button className="outline" onClick={() => setNotice("")}>
                Try another email
              </button>
            </div>
          ) : (
            <>
              <h1>{title}</h1>
              <p>{description}</p>
              <form onSubmit={submit}>
                {!reset && (
                  <div>
                    <label htmlFor="email">Email</label>
                    <div className="field">
                      <Mail />
                      <input
                        name="email"
                        id="email"
                        placeholder="you@example.com"
                        type="email"
                        autoComplete="username"
                        required
                      />
                    </div>
                  </div>
                )}
                {!forgot && <Password login={login} />}
                {(reset || signup) && <Password confirm />}
                {login && (
                  <a className="forgot" href="/forgot-password">
                    Forgot password?
                  </a>
                )}
                {error && (
                  <div role="alert">
                    {error}{" "}
                    {reset && <a href="/forgot-password">Request link</a>}
                  </div>
                )}
                <button className="primary" disabled={busy}>
                  {busy ? "Please wait…" : action}
                  <ArrowRight />
                </button>
              </form>
            </>
          )}
          <div className="authFoot">
            {login ? (
              <>
                New to Studyloom? <a href="/signup">Sign up</a>
              </>
            ) : reset ? (
              <button
                className="text"
                onClick={async () => {
                  await client.auth.signOut({ scope: "local" });
                  location.replace("/");
                }}
              >
                Cancel and sign out
              </button>
            ) : (
              <a href="/">
                <ArrowLeft /> Back to sign in
              </a>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}

export function Landscape() {
  return (
    <svg className="landscape" viewBox="0 0 720 500" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x2="0" y2="1">
          <stop stopColor="#123c3b" />
          <stop offset=".54" stopColor="#6aaca1" />
          <stop offset=".78" stopColor="#ffdea0" />
        </linearGradient>
        <path
          id="fir"
          d="M0 0l-10 24h5l-11 21h8l-13 24h18v10h6V69h18L8 45h8L5 24h5Z"
        />
      </defs>
      <path fill="url(#sky)" d="M0 0h720v500H0z" />
      <circle cx="480" cy="237" r="75" fill="#ffdc94" />
      <g stroke="#ffe5af" fill="none" opacity=".5">
        {[91, 110, 135].map((r) => (
          <circle key={r} cx="480" cy="237" r={r} />
        ))}
      </g>
      <path
        fill="#94bca8"
        d="M0 258L105 200 230 256 275 230 380 285 512 238 540 247 720 151V500H0"
      />
      <path
        fill="#488980"
        d="M0 190L80 222 110 212 260 275 380 320 555 262 606 267 720 226V500H0"
      />
      <path fill="#28655f" d="M0 312Q140 235 326 325T720 260V500H0" />
      <path fill="#153f40" d="M0 269Q127 338 328 347T720 402V500H0" />
      <path
        fill="#f4c67b"
        d="M379 349Q548 370 363 398T337 500H214Q110 437 345 394T379 349"
      />
      <g fill="#0c3031">
        {Array.from({ length: 55 }, (_, i) => {
          let x = i * 13.6,
            y = x < 300 ? 285 + x * 0.36 : 480 - (x - 320) * 0.38;
          return (
            <use
              key={i}
              href="#fir"
              transform={
                "translate(" +
                x +
                " " +
                y +
                ") scale(" +
                (0.25 + (((i * 23) % 11) * 0.012 * Math.abs(x - 350)) / 36) +
                ") translate(0 -65)"
              }
            />
          );
        })}
      </g>
      <path
        fill="#0c3031"
        d="M0 283Q180 330 216 500H0M720 311Q456 361 345 500H720"
      />
      <path
        stroke="#123c3b"
        strokeWidth="3"
        fill="none"
        d="M207 142q12 0 18 9 8-12 19-12m14-22q8 0 14 7 6-9 14-9m-6 47q7 0 11 6 5-8 11-8"
      />
    </svg>
  );
}
