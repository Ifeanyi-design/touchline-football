"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { SessionUser } from "@/lib/auth";

export interface FollowEntry {
  id: number;
  entityType: string;
  entitySlug: string;
  entityName: string;
  entityMeta: string;
}

export interface ToastItem {
  id: string;
  text: string;
  tone?: "lime" | "coral" | "sky";
}

export type ModalKind =
  | { type: "share"; title: string; path: string }
  | { type: "clip"; matchId: string; title: string }
  | { type: "quality" }
  | { type: "audio" }
  | { type: "remind"; matchId: string; title: string; kickoffIso?: string; competition?: string }
  | { type: "report"; kind: "chat_report" | "stream_problem"; targetLabel: string; matchId?: string }
  | { type: "cast" }
  | { type: "multiviewLayout"; current: string; onSelect: (layout: string) => void }
  | { type: "authGate"; reason?: string }
  | { type: "premiumGate" }
  | null;

interface AppContextValue {
  user: SessionUser | null;
  setUser: (u: SessionUser | null) => void;
  refreshUser: () => Promise<void>;
  follows: FollowEntry[];
  isFollowing: (entityType: string, entitySlug: string) => boolean;
  toggleFollow: (entry: Omit<FollowEntry, "id">) => Promise<boolean>;
  unreadNotifications: number;
  refreshCounts: () => Promise<void>;
  spoilerFree: boolean;
  dataSaver: boolean;
  quality: string;
  commentaryLang: string;
  captionsEnabled: boolean;
  setPlayerPreference: (patch: {
    spoilerFree?: boolean;
    dataSaver?: boolean;
    quality?: string;
    commentaryLang?: string;
    captionsEnabled?: boolean;
  }) => Promise<void>;
  toasts: ToastItem[];
  showToast: (text: string, tone?: "lime" | "coral" | "sky") => void;
  dismissToast: (id: string) => void;
  modal: ModalKind;
  openModal: (modal: ModalKind) => void;
  closeModal: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  initialUser,
  children,
}: {
  initialUser: SessionUser | null;
  children: ReactNode;
}) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [follows, setFollows] = useState<FollowEntry[]>([]);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [spoilerFree, setSpoilerFree] = useState(initialUser?.spoilerFree ?? true);
  const [dataSaver, setDataSaver] = useState(initialUser?.dataSaver ?? true);
  const [quality, setQuality] = useState("Auto");
  const [commentaryLang, setCommentaryLang] = useState(
    initialUser?.commentaryLang ?? "English"
  );
  const [captionsEnabled, setCaptionsEnabled] = useState(
    initialUser?.captionsEnabled ?? false
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [modal, setModal] = useState<ModalKind>(null);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (text: string, tone: "lime" | "coral" | "sky" = "lime") => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4000);
    },
    []
  );

  const refreshCounts = useCallback(async () => {
    if (!user) {
      setFollows([]);
      setUnreadNotifications(0);
      return;
    }
    try {
      const [fRes, lRes] = await Promise.all([
        fetch("/api/follows"),
        fetch("/api/library"),
      ]);
      if (fRes.ok) {
        const fJson = await fRes.json();
        setFollows(fJson.follows ?? []);
      }
      if (lRes.ok) {
        const lJson = await lRes.json();
        const notifs = (lJson.notifications ?? []) as Array<{ isRead: boolean }>;
        setUnreadNotifications(notifs.filter((n) => !n.isRead).length);
      }
    } catch {
      // ignore transient client refresh errors
    }
  }, [user]);

  const refreshUser = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (res.ok) {
        const json = await res.json();
        setUser(json.user ?? null);
        if (json.user) {
          setSpoilerFree(json.user.spoilerFree);
          setDataSaver(json.user.dataSaver);
          setCommentaryLang(json.user.commentaryLang);
          setCaptionsEnabled(json.user.captionsEnabled);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!user) {
        await Promise.resolve();
        if (active) {
          setFollows([]);
          setUnreadNotifications(0);
        }
        return;
      }
      try {
        const [fRes, lRes] = await Promise.all([
          fetch("/api/follows"),
          fetch("/api/library"),
        ]);
        if (!active) return;
        if (fRes.ok) {
          const fJson = await fRes.json();
          if (active) setFollows(fJson.follows ?? []);
        }
        if (lRes.ok) {
          const lJson = await lRes.json();
          const notifs = (lJson.notifications ?? []) as Array<{ isRead: boolean }>;
          if (active) setUnreadNotifications(notifs.filter((n) => !n.isRead).length);
        }
      } catch {
        // ignore transient client refresh errors
      }
    })();
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active || initialUser) return;
      try {
        const saved = localStorage.getItem("touchline_prefs_v1");
        if (saved) {
          const p = JSON.parse(saved);
          if (typeof p.spoilerFree === "boolean") setSpoilerFree(p.spoilerFree);
          if (typeof p.dataSaver === "boolean") setDataSaver(p.dataSaver);
          if (typeof p.quality === "string") setQuality(p.quality);
          if (typeof p.commentaryLang === "string") setCommentaryLang(p.commentaryLang);
        }
      } catch {
        // ignore
      }
    });
    return () => {
      active = false;
    };
  }, [initialUser]);

  const setPlayerPreference = useCallback(
    async (patch: {
      spoilerFree?: boolean;
      dataSaver?: boolean;
      quality?: string;
      commentaryLang?: string;
      captionsEnabled?: boolean;
    }) => {
      const next = {
        spoilerFree: patch.spoilerFree ?? spoilerFree,
        dataSaver: patch.dataSaver ?? dataSaver,
        quality: patch.quality ?? quality,
        commentaryLang: patch.commentaryLang ?? commentaryLang,
        captionsEnabled: patch.captionsEnabled ?? captionsEnabled,
      };
      setSpoilerFree(next.spoilerFree);
      setDataSaver(next.dataSaver);
      setQuality(next.quality);
      setCommentaryLang(next.commentaryLang);
      setCaptionsEnabled(next.captionsEnabled);

      try {
        localStorage.setItem("touchline_prefs_v1", JSON.stringify(next));
      } catch {
        // ignore
      }

      if (user) {
        await fetch("/api/user/settings", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            spoilerFree: next.spoilerFree,
            dataSaver: next.dataSaver,
            commentaryLang: next.commentaryLang,
            captionsEnabled: next.captionsEnabled,
          }),
        });
      }
    },
    [user, spoilerFree, dataSaver, quality, commentaryLang, captionsEnabled]
  );

  const isFollowing = useCallback(
    (entityType: string, entitySlug: string) =>
      follows.some(
        (f) => f.entityType === entityType && f.entitySlug === entitySlug
      ),
    [follows]
  );

  const toggleFollow = useCallback(
    async (entry: Omit<FollowEntry, "id">) => {
      if (!user) {
        setModal({
          type: "authGate",
          reason: `Create a free account to follow ${entry.entityName} and get matchday alerts.`,
        });
        return false;
      }
      const currently = isFollowing(entry.entityType, entry.entitySlug);
      if (currently) {
        const res = await fetch(
          `/api/follows?entityType=${encodeURIComponent(entry.entityType)}&entitySlug=${encodeURIComponent(entry.entitySlug)}`,
          { method: "DELETE" }
        );
        if (res.ok) {
          const json = await res.json();
          setFollows(json.follows ?? []);
          showToast(`Unfollowed ${entry.entityName}`);
          return false;
        }
      } else {
        const res = await fetch("/api/follows", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(entry),
        });
        if (res.ok) {
          const json = await res.json();
          setFollows(json.follows ?? []);
          showToast(`Following ${entry.entityName}`);
          return true;
        }
      }
      return currently;
    },
    [user, isFollowing, showToast]
  );

  return (
    <AppContext.Provider
      value={{
        user,
        setUser,
        refreshUser,
        follows,
        isFollowing,
        toggleFollow,
        unreadNotifications,
        refreshCounts,
        spoilerFree,
        dataSaver,
        quality,
        commentaryLang,
        captionsEnabled,
        setPlayerPreference,
        toasts,
        showToast,
        dismissToast,
        modal,
        openModal: setModal,
        closeModal: () => setModal(null),
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
