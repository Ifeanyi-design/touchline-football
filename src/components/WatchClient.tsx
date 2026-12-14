"use client";

import { useState } from "react";
import Link from "next/link";
import { Flag, LayoutGrid, Scissors, Share2 } from "lucide-react";
import type {
  SportScoreIncident,
  SportScoreLineupPlayer,
  SportScoreStandingRow,
} from "@/lib/football-api/sportscore";
import { formatDateTime, formatTime, incidentMeta } from "@/lib/format";
import { BroadcastPlayer } from "./BroadcastPlayer";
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
    kickoffAt: string;
    competitionSlug: string;
    competitionName: string;
    venue: string | null;
    referee: string | null;
    rightsHolder: string;
    heroImage: string;
    streamEmbedUrl: string | null;
    streamSource: string | null;
    dataUpdatedAt: string;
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
    kickoffAt: string;
    status: string;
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

  const homeStanding = standingsRows.find((row) => row.team_slug === match.homeSlug);
  const awayStanding = standingsRows.find((row) => row.team_slug === match.awaySlug);
  const otherAreLive = otherLive.some((row) => row.status === "live");

  return (
    <main className="tl-main tl-watch-layout">
      <div style={{ display: "flex", flexDirection: "column", gap: 18, minWidth: 0 }}>
        <BroadcastPlayer
          matchId={match.id}
          title={`${match.homeName} v ${match.awayName}`}
          homeSlug={match.homeSlug}
          homeName={match.homeName}
          homeShort={match.homeShort}
          homeLogo={match.homeLogo}
          homeColor={match.homeColor}
          awaySlug={match.awaySlug}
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
          status={match.status}
          kickoffAt={match.kickoffAt}
          isReplay={match.status === "finished"}
          onOpenTab={setTab}
        />

        <div className="tl-match-head">
          <div style={{ minWidth: 0 }}>
            <h1 className="tl-h1" style={{ fontSize: "clamp(1.6rem, 3vw, 2.35rem)" }}>
              {match.homeName} v {match.awayName}
            </h1>
            <span style={{ color: "var(--text-muted)", fontSize: 15 }}>
              <Link href={`/competitions/${match.competitionSlug}`}>{match.competitionName}</Link>
              {match.venue ? ` · ${match.venue}` : ""}
              {match.status === "upcoming" ? ` · ${formatDateTime(match.kickoffAt)}` : ""}
            </span>
          </div>

          <div className="tl-match-actions">
            <button
              type="button"
              className="tl-btn tl-btn-secondary"
              style={{ minHeight: 44, padding: "0 16px" }}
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
              style={{ minHeight: 44, padding: "0 16px" }}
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
            <Link href="/multiview" className="tl-btn tl-btn-secondary" style={{ minHeight: 44, padding: "0 16px" }}>
              <LayoutGrid size={16} aria-hidden="true" />
              Multiview
            </Link>
            <button
              type="button"
              className="tl-btn tl-btn-ghost"
              style={{ minHeight: 44, padding: "0 14px" }}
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
              <p style={{ color: "var(--text-muted)", padding: "12px 0" }}>
                {match.status === "upcoming"
                  ? "Goals, cards and substitutions will appear here once the match kicks off."
                  : "The data provider has not published incidents for this match."}
              </p>
            ) : (
              [...incidents].reverse().map((ev, idx) => {
                const meta = incidentMeta(ev.type, ev.is_goal, ev.is_card);
                const teamName = ev.side === "home" ? match.homeName : match.awayName;
                const score =
                  typeof ev.home_score === "number" && typeof ev.away_score === "number"
                    ? `${ev.home_score}–${ev.away_score}`
                    : null;

                return (
                  <div
                    key={`${ev.time}-${ev.type}-${ev.player ?? ""}-${ev.side}-${idx}`}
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
                        minWidth: 44,
                        flexShrink: 0,
                      }}
                    >
                      {ev.time}&apos;
                    </strong>
                    <span
                      aria-hidden="true"
                      style={{
                        width: meta.code.length > 1 ? 38 : 28,
                        height: 28,
                        borderRadius: 9,
                        background: meta.color,
                        color: "#0B0F0E",
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontWeight: 800,
                        fontSize: 11,
                        flexShrink: 0,
                      }}
                    >
                      {meta.code}
                    </span>
                    <div style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                      <strong>
                        {meta.label} · {teamName}
                        {score ? ` (${score})` : ""}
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
            {stats.length === 0 ? (
              <p style={{ margin: 0, color: "var(--text-muted)" }}>
                Match statistics are not available from the data provider for this fixture.
              </p>
            ) : (
              <>
                <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 700, gap: 12 }}>
                  <span style={{ color: "var(--sky)" }}>{match.homeName}</span>
                  <span style={{ color: "var(--gold)", textAlign: "right" }}>{match.awayName}</span>
                </div>
                {stats.map((stat) => (
                  <div key={stat.name}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
                      <strong style={{ fontFamily: "var(--font-display)", fontSize: 21 }}>{stat.home}</strong>
                      <span style={{ color: "var(--text-muted)", fontSize: 14, textAlign: "center" }}>
                        {stat.name}
                      </span>
                      <strong style={{ fontFamily: "var(--font-display)", fontSize: 21 }}>{stat.away}</strong>
                    </div>
                    <div style={{ display: "flex", gap: 4, height: 8, marginTop: 6 }}>
                      <span style={{ width: `${stat.pct}%`, background: "var(--sky)", borderRadius: 4 }} />
                      <span style={{ flex: 1, background: "var(--gold)", borderRadius: 4 }} />
                    </div>
                  </div>
                ))}
              </>
            )}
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
              {match.competitionName.toUpperCase()} SNAPSHOT
            </strong>
            {homeStanding && (
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 14px", borderRadius: 12, background: "var(--surface-2)" }}>
                <span>
                  #{homeStanding.pos} · {homeStanding.team}
                </span>
                <strong>{homeStanding.pts} pts</strong>
              </div>
            )}
            {awayStanding && (
              <div style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "10px 14px", borderRadius: 12, background: "var(--surface-2)" }}>
                <span>
                  #{awayStanding.pos} · {awayStanding.team}
                </span>
                <strong>{awayStanding.pts} pts</strong>
              </div>
            )}
            {!homeStanding && !awayStanding && (
              <span style={{ color: "var(--text-muted)" }}>
                No league table is published for this competition. Open the competition page for standings, scorers
                and brackets where available.
              </span>
            )}
            <div>
              <Link href={`/competitions/${match.competitionSlug}`} className="tl-btn tl-btn-secondary">
                Open competition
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
              <strong>Kick-off:</strong> {formatDateTime(match.kickoffAt)}
            </span>
            <span>
              <strong>Venue:</strong> {match.venue ?? "Not announced"}
            </span>
            <span>
              <strong>Referee:</strong> {match.referee ?? "Not announced"}
            </span>
            <span>
              <strong>Video:</strong>{" "}
              {match.streamEmbedUrl
                ? `Embedded feed via ${match.streamSource ?? "partner"}`
                : "No live video for this fixture — follow the score and timeline"}
            </span>
            <span style={{ color: "var(--text-muted)", fontSize: 14 }}>
              Rights: {match.rightsHolder} · Data updated {formatDateTime(match.dataUpdatedAt)}
            </span>
          </div>
        )}
      </div>

      <aside style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <section className="tl-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 14 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
            <h2 className="tl-h2" style={{ fontSize: 23 }}>
              MATCH CHAT
            </h2>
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
                No messages yet — kick off the conversation.
              </span>
            ) : (
              chatList.map((c) => (
                <div key={c.id} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                  <span
                    aria-hidden="true"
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
                  <div style={{ flex: 1, fontSize: 14, lineHeight: 1.35, minWidth: 0 }}>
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
                    style={{ background: "none", border: 0, color: "var(--text-subtle)", cursor: "pointer", padding: 6 }}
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
                aria-label="Chat message"
                maxLength={280}
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                style={{ minHeight: 44 }}
              />
              <button
                type="submit"
                disabled={sending || chatInput.trim() === ""}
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
              <span style={{ fontSize: 14 }}>Create a free account to send messages and vote in polls.</span>
              <Link href="/auth" className="tl-btn tl-btn-primary" style={{ width: "100%" }}>
                Join the chat
              </Link>
            </div>
          )}
        </section>

        <section className="tl-card" style={{ padding: 18, display: "flex", flexDirection: "column", gap: 10 }}>
          <h2 className="tl-h2" style={{ fontSize: 23 }}>
            {otherAreLive ? "OTHER LIVE GAMES" : "UP NEXT"}
          </h2>
          {otherLive.length === 0 ? (
            <span style={{ color: "var(--text-muted)", fontSize: 14 }}>Nothing else scheduled right now.</span>
          ) : (
            otherLive.map((g) => (
              <Link
                key={g.id}
                href={g.status === "upcoming" ? `/match/${g.id}` : `/watch/${g.id}`}
                className="tl-card-hover"
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 10,
                  minHeight: 48,
                  padding: "8px 14px",
                  borderRadius: 14,
                  background: "var(--surface-2)",
                  color: "var(--text)",
                }}
              >
                <span style={{ fontSize: 14, minWidth: 0 }}>
                  {g.status === "live" ? (
                    <b style={{ color: "var(--coral)", marginRight: 6 }}>{g.liveMinute ?? "LIVE"}</b>
                  ) : null}
                  {g.homeName} v {g.awayName}
                </span>
                <b style={{ flexShrink: 0 }}>
                  {g.status === "upcoming"
                    ? formatTime(g.kickoffAt)
                    : `${g.homeScore ?? 0}–${g.awayScore ?? 0}`}
                </b>
              </Link>
            ))
          )}
          <Link href="/multiview" style={{ fontWeight: 700, fontSize: 14, paddingTop: 4 }}>
            Open multiview
          </Link>
        </section>
      </aside>
    </main>
  );
}
