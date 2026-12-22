import React, { useEffect, useState, useRef } from "react";
import { createClient } from "@supabase/supabase-js";
import { Cloud, RefreshCw, LogOut, Layers } from "lucide-react";
import { initial, KEY, restore, starter, download } from "./store";
import { fresh } from "./engine";
const endpoint = import.meta.env.VITE_SUPABASE_URL,
  key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const client =
  endpoint && key
    ? createClient(endpoint, key, { auth: { detectSessionInUrl: false } })
    : null;
function Login() {
  const [message, msg] = useState(""),
    [busy, set] = useState(false);
  return (
    <main className="login">
      <section className="pad">
        <span className="logo">
          <Layers /> Studyloom
        </span>
        <h1>Welcome back</h1>
        <p>Sign in to continue your study plan on this device.</p>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            set(true);
            msg("");
            try {
              const { error } = await client.auth.signInWithPassword(
                Object.fromEntries(new FormData(e.currentTarget)),
              );
              if (error) throw error;
            } catch (err) {
              msg(err.message);
            } finally {
              set(false);
            }
          }}
        >
          <label>
            Email
            <input type="email" name="email" autoComplete="username" required />
          </label>
          <label>
            Password
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
          {message && (
            <p role="alert" className="warn">
              {message}
            </p>
          )}
          <button disabled={busy} className="primary">
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </section>
    </main>
  );
}
export function Account({ children }) {
  const [user, set] = useState(undefined);
  useEffect(() => {
    if (!client) return;
    const { data } = client.auth.onAuthStateChange((event, session) =>
      set(session?.user || null),
    );
    return () => data.subscription.unsubscribe();
  }, []);
  if (!client) return children(null);
  if (user === undefined)
    return <p className="login">Checking your account…</p>;
  if (!user) return <Login />;
  return (
    <Workspace key={user.id} user={user}>
      {children}
    </Workspace>
  );
}
function PasswordChange() {
  const dialog = useRef(null);
  const [message, report] = useState(""),
    [busy, setBusy] = useState(false);
  return (
    <>
      <button
        className="text"
        onClick={() => {
          report("");
          dialog.current.showModal();
        }}
      >
        Change password
      </button>
      <dialog
        aria-label="Change password"
        ref={dialog}
        onClose={() => dialog.current.querySelector("form").reset()}
        onCancel={(event) => {
          if (busy) event.preventDefault();
        }}
      >
        <form
          className="inside"
          method="dialog"
          onSubmit={async (event) => {
            event.preventDefault();
            const form = event.currentTarget,
              fields = new FormData(form);
            const password = fields.get("new"),
              current_password = fields.get("current");
            if (password !== fields.get("confirm"))
              return report("The new passwords do not match.");
            if (password === current_password)
              return report("Choose a different password.");
            setBusy(true);
            report("");
            try {
              const { error } = await client.auth.updateUser({
                current_password,
                password,
              });
              if (error) throw error;
              form.reset();
              report(
                "Password updated. Use the new password on your other devices.",
              );
            } catch {
              report(
                "Password update failed. Check your current password or sign in again and retry.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <h2>Change password</h2>
          <p>Use a unique password of at least 14 characters.</p>
          <label>
            Current password
            <input
              name="current"
              type="password"
              autoComplete="current-password"
              required
            />
          </label>
          <label>
            New password
            <input
              name="new"
              type="password"
              autoComplete="new-password"
              minLength={14}
              required
            />
          </label>
          <label>
            Confirm new password
            <input
              name="confirm"
              type="password"
              autoComplete="new-password"
              minLength={14}
              required
            />
          </label>
          <p role="status">{message}</p>
          <div className="buttons">
            <button type="submit" className="primary" disabled={busy}>
              Update password
            </button>
            <button
              type="button"
              className="outline"
              disabled={busy}
              onClick={() => dialog.current.close()}
            >
              Close
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}
function Workspace({ user, children }) {
  const uid = user.id,
    storage = "studyloom-cache:" + endpoint + ":" + uid;
  const [view, render] = useState({ status: "Connecting…", generation: 0 });
  const ref = useRef(null);
  useEffect(() => {
    let stopped = false,
      running = false,
      timer,
      conflict,
      cacheError = false,
      generation = 0,
      box = null,
      paused = false;
    const table = () => client.from("studyloom_progress");
    function show(status, extra = {}) {
      if (!stopped)
        render({
          status,
          generation,
          db: box?.db,
          conflict,
          cacheError,
          dirty: !!box?.mutation,
          ...extra,
        });
    }
    function cache() {
      try {
        localStorage.setItem(storage, JSON.stringify(box));
        cacheError = false;
      } catch {
        cacheError = true;
      }
    }
    function install(remote) {
      const db = restore(remote.payload);
      box = { db, rev: remote.revision };
      generation++;
      conflict = null;
      cache();
      show("Synced");
    }
    function edit(db) {
      box = { db, rev: box.rev, mutation: crypto.randomUUID() };
      cache();
      if (conflict) {
        show("Review conflict");
        return;
      }
      show(navigator.onLine ? "Saving…" : "Offline · pending");
      clearTimeout(timer);
      timer = setTimeout(sync, 550);
    }
    async function sync() {
      if (stopped || running || conflict || paused) return;
      if (!navigator.onLine) {
        show(box?.mutation ? "Offline · pending" : "Offline");
        return;
      }
      running = true;
      try {
        if (box?.mutation) {
          const sent = box;
          const values = {
            revision: sent.rev + 1,
            mutation: sent.mutation,
            payload: sent.db,
          };
          const op =
            sent.rev === 0
              ? table().insert({ ...values, user_id: uid })
              : table()
                  .update(values)
                  .eq("user_id", uid)
                  .eq("revision", sent.rev);
          const { data, error } = await op.select("revision").maybeSingle();
          if (stopped) return;
          if (error && error.code !== "23505") throw error;
          if (data) {
            box = {
              ...box,
              rev: data.revision,
              mutation: box === sent ? null : box.mutation,
            };
            cache();
            show(box.mutation ? "Saving…" : "Synced");
            return;
          }
        }
        if (!box?.mutation && document.querySelector("dialog[open]")) return;
        const { data, error } = await table()
          .select("revision,mutation,payload")
          .eq("user_id", uid)
          .gt("revision", box?.rev || 0)
          .maybeSingle();
        if (stopped) return;
        if (error) throw error;
        if (!data) {
          if (!box) {
            if (
              localStorage.getItem(KEY) ||
              localStorage.getItem("agent-studies-v1")
            ) {
              paused = true;
              show("First sign-in", { migration: true });
              return;
            }
            begin(false);
            return;
          }
          if (box.mutation) {
            show("Pending changes");
            return;
          }
          show("Synced");
          return;
        }
        if (data.mutation === box?.mutation) {
          box = { db: box.db, rev: data.revision };
          cache();
          show("Synced");
          return;
        }
        if (box?.mutation) {
          restore(data.payload);
          conflict = data;
          show("Review conflict");
          return;
        }
        if (document.querySelector("dialog[open]")) {
          show("Close the dialog to refresh");
          return;
        }
        install(data);
      } catch (e) {
        show(box?.mutation ? "Not synced" : "Connection failed", {
          error: e.message || "Check Supabase setup and network.",
        });
      } finally {
        running = false;
        if (!stopped && box?.mutation && !conflict) {
          clearTimeout(timer);
          timer = setTimeout(sync, 4000);
        }
      }
    }
    function begin(local) {
      paused = false;
      box = { rev: 0 };
      edit(
        local
          ? initial()
          : { format: "studyloom-1", plans: [fresh(starter)], active: 0 },
      );
    }
    async function logout() {
      if (running) {
        alert("Sync in progress. Try again in a moment.");
        return;
      }
      if (box?.mutation) {
        if (
          !confirm(
            "Unsynced edits will be removed from this browser. Download a backup and sign out?",
          )
        )
          return;
        download("studyloom-unsynced-backup", box.db);
      }
      paused = true;
      try {
        const { error } = await client.auth.signOut({ scope: "local" });
        if (error) throw error;
        localStorage.removeItem(storage);
      } catch (e) {
        paused = false;
        alert(e.message);
      }
    }
    function resolve(local) {
      if (!conflict) return;
      if (
        !confirm(
          local
            ? "Replace the cloud library with this device’s entire library?"
            : "Replace this device’s unsynced edits with the cloud library?",
        )
      )
        return;
      download("studyloom-displaced-backup", local ? conflict.payload : box.db);
      if (!local) {
        install(conflict);
        return;
      }
      box.rev = conflict.revision;
      conflict = null;
      edit(box.db);
    }
    ref.current = { sync, edit, logout, resolve, begin };
    try {
      const raw = JSON.parse(localStorage.getItem(storage));
      if (raw) {
        restore(raw.db);
        box = raw;
        show("Checking for changes…");
      }
    } catch {
      cacheError = true;
    }
    const wake = () => {
      if (!document.hidden) sync();
    };
    const interval = setInterval(wake, 20000);
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    sync();
    return () => {
      stopped = true;
      clearTimeout(timer);
      clearInterval(interval);
      window.removeEventListener("focus", wake);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [uid]);
  const controls = (
    <div className="account">
      <span>
        <Cloud /> {user.email}
      </span>
      <button
        className="text"
        onClick={() => ref.current.sync()}
        aria-label="Sync now"
        title="Sync now"
      >
        <RefreshCw />
        {view.status}
      </button>
      <PasswordChange />
      <button className="text" onClick={() => ref.current.logout()}>
        <LogOut />
        Sign out
      </button>
    </div>
  );
  const banner = (
    <>
      {controls}
      {view.error && (
        <p className="warn">{view.error} · Retry with the sync button.</p>
      )}
      {view.cacheError && (
        <p className="warn">
          Local storage unavailable. Keep this tab open until synced.
        </p>
      )}
      {view.conflict && (
        <section className="pad">
          <h3>Two devices changed this plan</h3>
          <p>
            Choose the entire library to keep. The other copy downloads as a
            backup. Changes are not merged.
          </p>
          <div className="links">
            <button
              className="outline"
              onClick={() => ref.current.resolve(false)}
            >
              Use cloud copy
            </button>
            <button
              className="outline"
              onClick={() => ref.current.resolve(true)}
            >
              Keep this device
            </button>
          </div>
        </section>
      )}
    </>
  );
  if (!view.db)
    return (
      <main className="wrap">
        {banner}
        {view.migration && (
          <section className="pad">
            <h2>Set up your cloud library</h2>
            <p>
              This browser has an older local plan. Only upload it if it belongs
              to you.
            </p>
            <div className="links">
              <button
                className="primary"
                onClick={() => ref.current.begin(true)}
              >
                Upload my local progress
              </button>
              <button
                className="outline"
                onClick={() => ref.current.begin(false)}
              >
                Start fresh
              </button>
            </div>
          </section>
        )}
      </main>
    );
  return children({
    generation: view.generation,
    db: view.db,
    save: (d) => ref.current.edit(d),
    banner,
    status: view.status,
  });
}
