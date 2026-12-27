import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { api } from "./api";

const AccountContext = createContext(null);

/** Calls `run` now, then every few seconds while the page is on screen. */
export function usePolling(run, seconds, active = true) {
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    if (!active) return undefined;
    const tick = () => { if (!document.hidden) latest.current(); };
    tick();
    const timer = setInterval(tick, seconds * 1000);
    document.addEventListener("visibilitychange", tick);
    return () => { clearInterval(timer); document.removeEventListener("visibilitychange", tick); };
  }, [seconds, active]);
}

export function AccountProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined while we find out
  const [notifications, setNotifications] = useState([]);
  const [config, setConfig] = useState({ pollSeconds: 30, demo: false });

  useEffect(() => {
    api.config().then(setConfig).catch(() => {});
    api.me().then((result) => setUser(result.user)).catch(() => setUser(null));
  }, []);

  const loadNotifications = useCallback(async () => {
    try { setNotifications(await api.notifications()); } catch (problem) { if ([401, 403].includes(problem.status)) setUser(null); }
  }, []);
  usePolling(loadNotifications, Math.max(6, config.pollSeconds), Boolean(user));
  useEffect(() => { if (!user) setNotifications([]); }, [user]);

  const value = useMemo(() => ({
    user, setUser, notifications, loadNotifications, config,
    unread: notifications.filter((entry) => !entry.readAt).length,
    signOut: async () => { await api.logout().catch(() => {}); setUser(null); }
  }), [user, notifications, loadNotifications, config]);
  return <AccountContext.Provider value={value}>{children}</AccountContext.Provider>;
}
export const useAccount = () => useContext(AccountContext);
