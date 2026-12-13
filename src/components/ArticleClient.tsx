"use client";

import { useState } from "react";
import Link from "next/link";
import { Bookmark, Share2 } from "lucide-react";
import { useApp } from "./AppProvider";

interface CommentRow {
  id: number;
  authorName: string;
  body: string;
}

export function ArticleClient({
  slug,
  title,
  tag,
  initialComments,
}: {
  slug: string;
  title: string;
  tag: string;
  initialComments: CommentRow[];
}) {
  const { user, openModal, showToast, refreshCounts } = useApp();
  const [comments, setComments] = useState<CommentRow[]>(initialComments);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);

  async function saveArticle() {
    if (!user) {
      openModal({
        type: "authGate",
        reason: "Create a free account to save articles to Your Library.",
      });
      return;
    }
    const res = await fetch("/api/library", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "saved",
        targetType: "article",
        targetId: slug,
        title,
        meta: `${tag} · News`,
        href: `/news/${slug}`,
      }),
    });
    if (res.ok) {
      await refreshCounts();
      showToast("Article saved");
    }
  }

  async function handleComment(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      openModal({ type: "authGate", reason: "Sign in to comment on stories." });
      return;
    }
    if (!body.trim()) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/articles/${slug}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: body.trim() }),
      });
      const json = await res.json();
      if (!res.ok) {
        showToast(json.error ?? "Failed to post comment", "coral");
        return;
      }
      setComments((prev) => [json.comment, ...prev]);
      setBody("");
      showToast("Comment posted");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <button
          type="button"
          className="tl-btn tl-btn-secondary"
          onClick={() => openModal({ type: "share", title, path: `/news/${slug}` })}
        >
          <Share2 size={16} />
          Share
        </button>
        <button type="button" className="tl-btn tl-btn-secondary" onClick={saveArticle}>
          <Bookmark size={16} />
          Save for later
        </button>
      </div>

      <section style={{ borderTop: "1px solid var(--border)", paddingTop: 22, display: "flex", flexDirection: "column", gap: 14 }}>
        <h2 className="tl-h2" style={{ fontSize: 26 }}>
          COMMENTS ({comments.length})
        </h2>

        {user ? (
          <form onSubmit={handleComment} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
            <input
              type="text"
              className="tl-input"
              placeholder="Share your take on the match..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              style={{ flex: "1 1 260px" }}
            />
            <button type="submit" disabled={busy} className="tl-btn tl-btn-primary">
              {busy ? "Posting…" : "Post comment"}
            </button>
          </form>
        ) : (
          <p style={{ margin: 0, color: "var(--text-muted)" }}>
            <Link href="/auth">Create a free account</Link> to join the conversation.
          </p>
        )}

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {comments.map((c) => (
            <div
              key={c.id}
              style={{
                padding: "12px 16px",
                borderRadius: 14,
                background: "var(--surface)",
                border: "1px solid var(--border)",
              }}
            >
              <strong style={{ color: "var(--lime)", marginRight: 8 }}>{c.authorName}</strong>
              <span style={{ color: "var(--text)" }}>{c.body}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
