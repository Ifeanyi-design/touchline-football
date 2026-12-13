"use client";

import { useApp } from "./AppProvider";

export function FollowButton({
  entityType,
  entitySlug,
  entityName,
  entityMeta,
}: {
  entityType: "team" | "competition" | "player";
  entitySlug: string;
  entityName: string;
  entityMeta: string;
}) {
  const { isFollowing, toggleFollow } = useApp();
  const following = isFollowing(entityType, entitySlug);

  return (
    <button
      type="button"
      className={following ? "tl-btn tl-btn-secondary" : "tl-btn tl-btn-primary"}
      onClick={() =>
        toggleFollow({
          entityType,
          entitySlug,
          entityName,
          entityMeta,
        })
      }
    >
      {following ? `Following ${entityName}` : `Follow ${entityType === "team" ? "club" : entityType}`}
    </button>
  );
}
