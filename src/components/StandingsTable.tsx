import Link from "next/link";
import type { SportScoreStandingRow } from "@/lib/football-api/sportscore";
import { ClubBadge } from "./ClubBadge";

interface StandingsTableProps {
  title?: string;
  rows: SportScoreStandingRow[];
  compact?: boolean;
  fullLinkHref?: string;
}

export function StandingsTable({
  title = "LEAGUE TABLE",
  rows,
  compact = false,
  fullLinkHref,
}: StandingsTableProps) {
  const displayRows = compact ? rows.slice(0, 6) : rows;
  const captionId = `table-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;

  return (
    <div className="tl-card tl-card-pad" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 12 }}>
        <h2 id={captionId} className="tl-h2" style={{ fontSize: 26 }}>
          {title}
        </h2>
        {fullLinkHref && (
          <Link href={fullLinkHref} style={{ fontSize: 14, fontWeight: 700 }}>
            Full table
          </Link>
        )}
      </div>

      <div
        tabIndex={0}
        role="region"
        aria-labelledby={captionId}
        className="tl-table-wrap"
      >
        <table className="tl-table" style={{ minWidth: compact ? 440 : 620 }}>
          <thead>
            <tr>
              <th>#</th>
              <th>Club</th>
              <th>P</th>
              {!compact && (
                <>
                  <th>W</th>
                  <th>D</th>
                  <th>L</th>
                </>
              )}
              <th>GD</th>
              <th>Pts</th>
              <th>Form</th>
            </tr>
          </thead>
          <tbody>
            {displayRows.map((r) => {
              const isTop = r.pos <= 4;
              const formLetters = (r.form ?? "").slice(-5).split("");
              return (
                <tr key={`${r.pos}-${r.team_slug}`}>
                  <td>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        justifyContent: "center",
                        width: 26,
                        height: 26,
                        borderRadius: 8,
                        background: isTop ? "var(--lime)" : "var(--surface-3)",
                        color: isTop ? "#0B0F0E" : "var(--text)",
                        fontWeight: 800,
                        fontSize: 13,
                      }}
                    >
                      {r.pos}
                    </span>
                  </td>
                  <td>
                    <Link
                      href={`/teams/${r.team_slug}`}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 10,
                        color: "var(--text)",
                        fontWeight: 600,
                      }}
                    >
                      <ClubBadge name={r.team} logo={r.team_logo} size={24} />
                      <span>{r.team}</span>
                    </Link>
                  </td>
                  <td>{r.p}</td>
                  {!compact && (
                    <>
                      <td>{r.w}</td>
                      <td>{r.d}</td>
                      <td>{r.l}</td>
                    </>
                  )}
                  <td style={{ color: r.gd >= 0 ? "var(--mint)" : "var(--coral-soft)" }}>
                    {r.gd > 0 ? `+${r.gd}` : r.gd}
                  </td>
                  <td style={{ fontWeight: 800 }}>{r.pts}</td>
                  <td>
                    <span style={{ display: "inline-flex", gap: 4 }}>
                      {formLetters.map((ch, idx) => (
                        <span
                          key={idx}
                          title={ch === "W" ? "Win" : ch === "D" ? "Draw" : "Loss"}
                          style={{
                            width: 10,
                            height: 10,
                            borderRadius: "50%",
                            background:
                              ch === "W"
                                ? "var(--lime)"
                                : ch === "D"
                                ? "#8A9892"
                                : "#FF8B73",
                          }}
                        />
                      ))}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div style={{ fontSize: 12, color: "var(--text-subtle)", display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <span>Live standings</span>
        <span>
          Data from{" "}
          <a href="https://sportscore.com/" rel="dofollow">
            SportScore
          </a>
        </span>
      </div>
    </div>
  );
}
