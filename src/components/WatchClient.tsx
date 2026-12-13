"use client";

import { useState } from "react";
import Link from "next/link";
import { Flag, LayoutGrid, Scissors, Share2 } from "lucide-react";
import type {
  SportScoreIncident,
  SportScoreLineupPlayer,
  SportScoreStandingRow,
} from "@/lib/football-api/sportscore";
import { BroadcastPlayer, type TimelineMarker } from "./BroadcastPlayer";
import { LineupPitch } from "./LineupPitch";
import { useApp } from "./AppProvider";

interface ChatEntry {
  id: number;
  authorName: string;
  authorInitials: string;
  avatarColor: string;
  message: string;
}

interface WatchClientProps {
  match: {
    id: string;
    homeSlug: string;
    homeName: string;
    homeShort: string;
    homeLogo: string;
    homeColor: string;
    awaySlug: string;
    awayName: string;
    awayShort: string;
    awayLogo: string;
    awayColor: string;
    homeScore: number | null;
    awayScore: number | null;
    status: string;
    liveMinute: string | null;
    competitionSlug: string;
    competitionName: string;
    venue: string | null;
    referee: string | null;
    rightsHolder: string;
    heroImage: string;
    streamEmbedUrl: string | null;
  };
  incidents: SportScoreIncident[];
  stats: Array<{ name: string; home: string | number; away: string | number; pct: number }>;
  lineups: {
    home_formation?: string;
    away_formation?: string;
    home_xi?: SportScoreLineupPlayer[];
    away_xi?: SportScoreLineupPlayer[];
    home_subs?: SportScoreLineupPlayer[];
    away_subs?: SportScoreLineupPlayer[];
  } | null;
  standingsRows: SportScoreStandingRow[];
  initialChat: ChatEntry[];
  otherLive: Array<{
    id: string;
    homeName: string;
    awayName: string;
    homeScore: number | null;
    awayScore: number | null;
    liveMinute: string | null;
  }>;
  initialTab?: string;
}

export function WatchClient({
  match,
  incidents,
  stats,
  lineups,
  standingsRows,
  initialChat,
  otherLive,
  initialTab = "Timeline",
}: WatchClientProps) {
  const tabs = ["Timeline", "Stats", "Line-ups", "Table", "Info"];
  const [tab, setTab] = useState(tabs.includes(initialTab) ? initialTab : "Timeline");
  const [chatList, setChatList] = useState<ChatEntry[]>(initialChat);
  const [chatInput, setChatInput] = useState("");
  const [sending, setSending] = useState(false);

  const { user, openModal, showToast } = useApp();

  const markers: TimelineMarker[] = incidents.slice(0, 12).map((ev) => ({
    min: `${ev.time}'`,
    pct: Math.min(97, Math.max(4, (ev.time / 95) * 100)),
    label: `${ev.type}: ${ev.player || (ev.side === "home" ? match.homeName : match.awayName)}`,
    isGoal: Boolean(ev.is_goal),
  }));

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      openModal({
        type: "authGate",
        reason: "Create a free account to send messages in live match chat.",
      });
      return;
    }
    const msg = chatInput.trim();
    if (!msg) return;

    setSending(true);
    try {
      const res = await fetch(`/api/matches/${match.id}/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: msg }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error ?? "Failed to send message", "coral");
        return;
      }
      setChatList((prev) => [...prev, json.message]);
      setChatInput("");
    } finally {
      setSending(false);
    }
  }

  const homeStanding = standingsRows.find((r) => r.team_slug === match.homeSlug);
  const awayStanding = standingsRows.find((r) => r.team_slug === match.awaySlug);

  return (
    <main className="tl-main tl-watch-layout">
      {/* Left main stream + Match Centre */}
      <div style={{ display: "flex", flexDirection: "column", gap: 18, minWidth: 0 }}>
        <BroadcastPlayer
          matchId={match.id}
          title={`${match.homeName} v ${match.awayName}`}
          homeName={match.homeName}
          homeShort={match.homeShort}
          homeLogo={match.homeLogo}
          homeColor={match.homeColor}
          awayName={match.awayName}
          awayShort={match.awayShort}
          awayLogo={match.awayLogo}
          awayColor={match.awayColor}
          homeScore={match.homeScore}
          awayScore={match.awayScore}
          liveMinute={match.liveMinute}
          competitionName={match.competitionName}
          heroImage={match.heroImage}
          streamEmbedUrl={match.streamEmbedUrl}
          isReplay={match.status === "finished"}
          markers={markers}
        />

        {/* Match Header & Actions */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 14,
          }}
        >
          <div>
            <h1 className="tl-h1" style={{ fontSize: "clamp(1.75rem, 3vw, 2.35rem)" }}>
              {match.homeName.toUpperCase()} v {match.awayName.toUpperCase()}
            </h1>
            <span style={{ color: "var(--text-muted)", fontSize: 15 }}>
              <Link href={`/competitions/${match.competitionSlug}`}>
                {match.competitionName}
              </Link>
              {match.venue ? ` · ${match.venue}` : ""}
            </span>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <button
              type="button"
              className="tl-btn tl-btn-secondary"
              style={{ minHeight: 42, padding: "0 16px" }}
              onClick={() =>
                openModal({
                  type: "clip",
                  matchId: match.id,
                  title: `${match.homeShort} v ${match.awayShort}`,
                })
              }
            >
              <Scissors size={16} aria-hidden="true" />
              Make a clip
            </button>
            <button
              type="button"
              className="tl-btn tl-btn-secondary"
              style={{ minHeight: 42, padding: "0 16px" }}
              onClick={() =>
                openModal({
                  type: "share",
                  title: `${match.homeName} v ${match.awayName}`,
                  path: `/watch/${match.id}`,
                })
              }
            >
              <Share2 size={16} aria-hidden="true" />
              Share
            </button>
            <Link
              href="/multiview"
              className="tl-btn tl-btn-secondary"
              style={{ minHeight: 42, padding: "0 16px" }}
            >
              <LayoutGrid size={16} aria-hidden="true" />
              Multiview
            </Link>
            <button
              type="button"
              className="tl-btn tl-btn-ghost"
              style={{ minHeight: 42, padding: "0 14px" }}
              onClick={() =>
                openModal({
                  type: "report",
                  kind: "stream_problem",
                  targetLabel: `${match.homeName} v ${match.awayName} stream`,
                  matchId: match.id,
                })
              }
            >
              <Flag size={16} aria-hidden="true" />
              Report
            </button>
          </div>
        </div>

        {/* Match Centre Pill Tabs */}
        <div className="tl-pill-tabs" role="tablist" aria-label="Match centre">
          {tabs.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={tab === t}
              className="tl-pill-tab"
              onClick={() => setTab(t)}
            >
              {t}
            </button>
          ))}
        </div>

        {tab === "Timeline" && (
          <div className="tl-card" style={{ padding: "8px 20px" }}>
            {incidents.length === 0 ? (
              <p style={{ color: "var(--text-muted)" }}>
                Match incidents (goals, cards, substitutions) will appear here live as they happen.
              </p>
            ) : (
              [...incidents].reverse().map((ev, idx) => {
                const badgeColor = ev.is_goal
                  ? "var(--lime)"
                  : ev.type.toLowerCase().includes("red")
                  ? "var(--coral)"
                  : ev.is_card
                  ? "var(--gold)"
                  : "var(--sky)";
                const badgeCode = ev.is_goal
                  ? "G"
                  : ev.type.toLowerCase().includes("red")
                  ? "R"
                  : ev.is_card
                  ? "Y"
                  : "S";
                const teamName = ev.side === "home" ? match.homeName : match.awayName;
                return (
                  <div
                    key={`${ev.time}-${idx}`}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 14,
                      padding: "13px 0",
                      borderTop: idx > 0 ? "1px solid #1E2823" : undefined,
                    }}
                  >
                    <strong
                      style={{
                        fontFamily: "var(--font-display)",
                        fontSize: 22,
                        color: "var(--text-muted)",
                        minWidth: 42,
                      }}
                    >
                      {ev.time}&apos;
                    </strong>
                    <span
                      style={{
                        width: 28,
                        height: 28,
                        borderRadius: 9,
                        background: badgeColor,
                        color: "#0B0F0E",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: 800,
                        fontSize: 13,
                        flexShrink: 0,
                      }}
                    >
                      {badgeCode}
                    </span>
                    <div style={{ display: "flex", flexDirection: "column" }}>
                      <strong>
                        {ev.type} · {teamName}
                        {typeof ev.home_score === "number" && typeof ev.away_score === "number"
                          ? ` (${ev.home_score}–${ev.away_score})`
                          : ""}
                      </strong>
                      {ev.player && (
                        <span style={{ fontSize: 13, color: "var(--text-muted)" }}>
                          {ev.player}
                          {ev.assist ? ` · Assist: ${ev.assist}` : ""}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === "Stats" && (
          <div className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700 }}>
              <span style={{ color: "var(--sky)" }}>{match.homeName}</span>
              <span style={{ color: "var(--gold)" }}>{match.awayName}</span>
            </div>
            {stats.map((s) => (
              <div key={s.name}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                  <strong style={{ fontFamily: "var(--font-display)", fontSize: 21 }}>{s.home}</strong>
                  <span style={{ color: "var(--text-muted)", fontSize: 14 }}>{s.name}</span>
                  <strong style={{ fontFamily: "var(--font-display)", fontSize: 21 }}>{s.away}</strong>
                </div>
                <div style={{ display: "flex", gap: 4, height: 8, marginTop: 6 }}>
                  <span style={{ width: `${s.pct}%`, background: "var(--sky)", borderRadius: 4 }} />
                  <span style={{ flex: 1, background: "var(--gold)", borderRadius: 4 }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "Line-ups" && (
          <LineupPitch
            homeName={match.homeName}
            awayName={match.awayName}
            homeFormation={lineups?.home_formation}
            awayFormation={lineups?.away_formation}
            homeColor={match.homeColor}
            awayColor={match.awayColor}
            homeXi={lineups?.home_xi}
            awayXi={lineups?.away_xi}
            homeSubs={lineups?.home_subs}
            awaySubs={lineups?.away_subs}
          />
        )}

        {tab === "Table" && (
          <div className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <strong style={{ fontFamily: "var(--font-display)", fontSize: 24 }}>
              LIVE STANDINGS SNAPSHOT
            </strong>
            {homeStanding && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px", borderRadius: 12, background: "var(--surface-2)" }}>
                <span>#{homeStanding.pos} · {homeStanding.team}</span>
                <strong>{homeStanding.pts} pts</strong>
              </div>
            )}
            {awayStanding && (
              <div style={{ display: "flex", justifyContent: "space-between", padding: "10px 14px", borderRadius: 12, background: "var(--surface-2)" }}>
                <span>#{awayStanding.pos} · {awayStanding.team}</span>
                <strong>{awayStanding.pts} pts</strong>
              </div>
            )}
            {!homeStanding && !awayStanding && (
              <span style={{ color: "var(--text-muted)" }}>
                Open the competition page for the complete group and league standings.
              </span>
            )}
            <div>
              <Link href={`/competitions/${match.competitionSlug}`} className="tl-btn tl-btn-secondary">
                Open full table
              </Link>
            </div>
          </div>
        )}

        {tab === "Info" && (
          <div className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            <span>
              <strong>Competition:</strong> {match.competitionName}
            </span>
            <span>
              <strong>Venue:</strong> {match.venue ?? "Stadium TBA"}
            </span>
            <span>
              <strong>Referee:</strong> {match.referee ?? "Match Official Confirmed"}
            </span>
            <span>
              <strong>Commentary:</strong> English, Pidgin, Hausa, Yoruba, Igbo, Crowd only
            </span>
            <span style={{ color: "var(--text-muted)" }}>
              Rights status: {match.rightsHolder}
            </span>
          </div>
        )}
      </div>

      {/* Right sidebar: Match Chat + Other Live Games */}
      <aside style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <section className="tl-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h2 className="tl-h2" style={{ fontSize: 23 }}>MATCH CHAT</h2>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
              {user ? `Signed in as ${user.displayName}` : "Read-only for guests"}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 12,
              maxHeight: 340,
              overflowY: "auto",
              paddingRight: 4,
            }}
          >
            {chatList.length === 0 ? (
              <span style={{ color: "var(--text-muted)", fontSize: 14 }}>
                No messages yet — kick off the conversation!
              </span>
            ) : (
              chatList.map((c) => (
                <div key={c.id} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <span
                    style={{
                      flex: "0 0 30px",
                      height: 30,
                      borderRadius: "50%",
                      background: c.avatarColor,
                      color: "#0B0F0E",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 800,
                      fontSize: 12,
                    }}
                  >
                    {c.authorInitials}
                  </span>
                  <div style={{ flex: 1, fontSize: 14, lineHeight: 1.35 }}>
                    <strong style={{ color: "#DDE5E1" }}>{c.authorName}</strong>
                    <br />
                    <span style={{ color: "var(--text-muted)" }}>{c.message}</span>
                  </div>
                  <button
                    type="button"
                    aria-label={`Report message from ${c.authorName}`}
                    onClick={() =>
                      openModal({
                        type: "report",
                        kind: "chat_report",
                        targetLabel: `"${c.message}"`,
                        matchId: match.id,
                      })
                    }
                    style={{
                      background: "none",
                      border: 0,
                      color: "var(--text-subtle)",
                      cursor: "pointer",
                      padding: 4,
                    }}
                  >
                    <Flag size={13} aria-hidden="true" />
                  </button>
                </div>
              ))
            )}
          </div>

          {user ? (
            <form onSubmit={handleSendChat} style={{ display: "flex", gap: 8 }}>
              <input
                type="text"
                className="tl-input"
                placeholder="Say something…"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                style={{ minHeight: 44 }}
              />
              <button
                type="submit"
                disabled={sending}
                className="tl-btn tl-btn-primary"
                style={{ minHeight: 44, padding: "0 16px" }}
              >
                Send
              </button>
            </form>
          ) : (
            <div
              style={{
                border: "1px dashed #5C7A32",
                borderRadius: 16,
                padding: 14,
                display: "flex",
                flexDirection: "column",
                gap: 10,
                background: "#141B15",
              }}
            >
              <span style={{ fontSize: 14 }}>
                Create a free account to send messages and vote in polls.
              </span>
              <Link href="/auth" className="tl-btn tl-btn-primary" style={{ width: "100%" }}>
                Join the chat
              </Link>
            </div>
          )}
        </section>

        <section className="tl-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 className="tl-h2" style={{ fontSize: 23 }}>OTHER LIVE GAMES</h2>
          {otherLive.map((g) => (
            <Link
              key={g.id}
              href={`/watch/${g.id}`}
              className="tl-card-hover"
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                minHeight: 48,
                padding: "8px 14px",
                borderRadius: 14,
                background: "var(--surface-2)",
                color: "var(--text)",
              }}
            >
              <span style={{ fontSize: 14 }}>
                <b style={{ color: "var(--coral)", marginRight: 6 }}>{g.liveMinute ?? "LIVE"}</b>
                {g.homeName} v {g.awayName}
              </span>
              <b>
                {g.homeScore ?? 0}–{g.awayScore ?? 0}
              </b>
            </Link>
          ))}
          <Link href="/multiview" style={{ fontWeight: 700, fontSize: 14, paddingTop: 4 }}>
            Watch together in multiview
          </Link>
        </section>
      </aside>
    </main>
  );
}
