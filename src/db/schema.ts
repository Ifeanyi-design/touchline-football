import {
  pgTable,
  serial,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  displayName: text("display_name").notNull(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  initials: text("initials").notNull(),
  role: text("role").notNull().default("member"), // 'member' | 'admin'
  plan: text("plan").notNull().default("free"), // 'free' | 'premium'
  status: text("status").notNull().default("active"), // 'active' | 'muted' | 'suspended'
  favoriteClub: text("favorite_club").default("arsenal"),
  dataSaver: boolean("data_saver").notNull().default(true),
  spoilerFree: boolean("spoiler_free").notNull().default(true),
  commentaryLang: text("commentary_lang").notNull().default("English"),
  captionsEnabled: boolean("captions_enabled").notNull().default(false),
  goalAlerts: boolean("goal_alerts").notNull().default(true),
  kickoffReminders: boolean("kickoff_reminders").notNull().default(true),
  emailSummary: boolean("email_summary").notNull().default(false),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const sessions = pgTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    deviceLabel: text("device_label").notNull().default("Web browser"),
    expiresAt: timestamp("expires_at").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("sessions_user_idx").on(table.userId, table.expiresAt)]
);

export const competitions = pgTable("competitions", {
  slug: text("slug").primaryKey(),
  shortCode: text("short_code").notNull(),
  name: text("name").notNull(),
  country: text("country").notNull(),
  logo: text("logo").notNull().default(""),
  accentColor: text("accent_color").notNull().default("#C8F23C"),
  category: text("category").notNull().default("Domestic League"),
  metaText: text("meta_text").notNull().default(""),
  hasBracket: boolean("has_bracket").notNull().default(false),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const teams = pgTable("teams", {
  slug: text("slug").primaryKey(),
  name: text("name").notNull(),
  shortCode: text("short_code").notNull(),
  logo: text("logo").notNull().default(""),
  country: text("country").notNull().default(""),
  primaryColor: text("primary_color").notNull().default("#6FB7FF"),
  competitionSlug: text("competition_slug"),
  founded: text("founded"),
  venue: text("venue"),
  squadJson: jsonb("squad_json").$type<unknown[]>().default([]),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const matches = pgTable(
  "matches",
  {
    id: text("id").primaryKey(),
    homeSlug: text("home_slug").notNull(),
    homeName: text("home_name").notNull(),
    homeShort: text("home_short").notNull(),
    homeLogo: text("home_logo").notNull().default(""),
    homeColor: text("home_color").notNull().default("#6FB7FF"),
    awaySlug: text("away_slug").notNull(),
    awayName: text("away_name").notNull(),
    awayShort: text("away_short").notNull(),
    awayLogo: text("away_logo").notNull().default(""),
    awayColor: text("away_color").notNull().default("#FFC857"),
    homeScore: integer("home_score"),
    awayScore: integer("away_score"),
    status: text("status").notNull(), // 'live' | 'upcoming' | 'finished'
    statusText: text("status_text").notNull(),
    liveMinute: text("live_minute"),
    kickoffAt: timestamp("kickoff_at").notNull(),
    competitionSlug: text("competition_slug").notNull(),
    competitionName: text("competition_name").notNull(),
    competitionLogo: text("competition_logo").notNull().default(""),
    round: text("round"),
    venue: text("venue"),
    referee: text("referee"),
    accessTier: text("access_tier").notNull().default("free"), // 'free' | 'account' | 'premium'
    streamable: boolean("streamable").notNull().default(true),
    streamSource: text("stream_source"),
    streamEmbedUrl: text("stream_embed_url"),
    streamHealth: text("stream_health"),
    bitrateMbps: text("bitrate_mbps"),
    viewersCount: integer("viewers_count").notNull().default(0),
    rightsHolder: text("rights_holder").notNull().default("Licensed Match Feed"),
    rightsCleared: boolean("rights_cleared").notNull().default(true),
    allowedRegions: text("allowed_regions").notNull().default("Global"),
    featuredRank: integer("featured_rank").notNull().default(100),
    heroImage: text("hero_image").notNull().default("/images/hero-stadium.jpg"),
    detailJson: jsonb("detail_json").$type<Record<string, unknown> | null>(),
    detailSyncedAt: timestamp("detail_synced_at"),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("matches_status_kickoff_idx").on(table.status, table.kickoffAt),
    index("matches_kickoff_idx").on(table.kickoffAt),
    index("matches_competition_kickoff_idx").on(table.competitionSlug, table.kickoffAt),
    index("matches_featured_idx").on(table.featuredRank),
  ]
);

export const standingsCache = pgTable("standings_cache", {
  competitionSlug: text("competition_slug").primaryKey(),
  competitionName: text("competition_name").notNull(),
  competitionLogo: text("competition_logo").notNull().default(""),
  tablesJson: jsonb("tables_json").$type<unknown[]>().notNull(),
  topScorersJson: jsonb("top_scorers_json").$type<unknown[]>().notNull().default([]),
  bracketJson: jsonb("bracket_json").$type<unknown | null>(),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

export const videos = pgTable("videos", {
  slug: text("slug").primaryKey(),
  title: text("title").notNull(),
  category: text("category").notNull(), // 'Highlights' | 'Full match' | 'Show' | 'Documentary'
  duration: text("duration").notNull(),
  thumbnail: text("thumbnail").notNull(),
  matchId: text("match_id"),
  competitionSlug: text("competition_slug"),
  homeName: text("home_name"),
  awayName: text("away_name"),
  scoreLine: text("score_line"),
  metaText: text("meta_text").notNull(),
  momentsJson: jsonb("moments_json")
    .$type<Array<{ min: string; pct: number; text: string }>>()
    .notNull()
    .default([]),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const articles = pgTable("articles", {
  slug: text("slug").primaryKey(),
  tag: text("tag").notNull(),
  title: text("title").notNull(),
  summary: text("summary").notNull(),
  author: text("author").notNull(),
  readTime: text("read_time").notNull(),
  image: text("image").notNull(),
  matchId: text("match_id"),
  competitionSlug: text("competition_slug"),
  teamSlug: text("team_slug"),
  bodyJson: jsonb("body_json")
    .$type<{
      paragraphs: string[];
      subheading: string;
      subParagraphs: string[];
    }>()
    .notNull(),
  publishedAt: timestamp("published_at").defaultNow().notNull(),
});

export const articleComments = pgTable(
  "article_comments",
  {
    id: serial("id").primaryKey(),
    articleSlug: text("article_slug").notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull(),
    body: text("body").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("article_comments_slug_idx").on(table.articleSlug, table.createdAt)]
);

export const chatMessages = pgTable(
  "chat_messages",
  {
    id: serial("id").primaryKey(),
    matchId: text("match_id").notNull(),
    userId: integer("user_id").references(() => users.id, { onDelete: "set null" }),
    authorName: text("author_name").notNull(),
    authorInitials: text("author_initials").notNull(),
    avatarColor: text("avatar_color").notNull().default("#C8F23C"),
    message: text("message").notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("chat_messages_match_idx").on(table.matchId, table.createdAt)]
);

export const pollVotes = pgTable(
  "poll_votes",
  {
    id: serial("id").primaryKey(),
    matchId: text("match_id").notNull(),
    voterKey: text("voter_key").notNull(),
    choice: text("choice").notNull(), // 'home' | 'draw' | 'away'
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [uniqueIndex("poll_match_voter_idx").on(table.matchId, table.voterKey)]
);

export const follows = pgTable(
  "follows",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    entityType: text("entity_type").notNull(), // 'team' | 'competition' | 'player' | 'alert'
    entitySlug: text("entity_slug").notNull(),
    entityName: text("entity_name").notNull(),
    entityMeta: text("entity_meta").notNull().default(""),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("follows_user_entity_idx").on(
      table.userId,
      table.entityType,
      table.entitySlug
    ),
  ]
);

export const libraryItems = pgTable(
  "library_items",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(), // 'saved' | 'history' | 'reminder' | 'clip'
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    title: text("title").notNull(),
    meta: text("meta").notNull(),
    href: text("href").notNull(),
    progressPct: integer("progress_pct").notNull().default(0),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [
    index("library_items_user_idx").on(table.userId, table.kind, table.createdAt),
    uniqueIndex("library_items_unique_idx").on(table.userId, table.kind, table.targetId),
  ]
);

export const notifications = pgTable(
  "notifications",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    meta: text("meta").notNull(),
    href: text("href").notNull(),
    cta: text("cta").notNull().default("Open"),
    isRead: boolean("is_read").notNull().default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("notifications_user_idx").on(table.userId, table.isRead, table.createdAt)]
);

export const reports = pgTable(
  "reports",
  {
    id: serial("id").primaryKey(),
    kind: text("kind").notNull(), // 'stream_problem' | 'chat_report' | 'takedown' | 'broadcast_application' | 'upgrade_request'
    reporterName: text("reporter_name").notNull(),
    matchId: text("match_id"),
    targetLabel: text("target_label").notNull(),
    reason: text("reason").notNull(),
    details: text("details").notNull().default(""),
    status: text("status").notNull().default("New"),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => [index("reports_status_idx").on(table.status, table.createdAt)]
);

/**
 * Small key/value store for cross-instance coordination: job locks and the
 * timestamp of the last successful sync. Kept deliberately tiny so it stays
 * cheap on serverless Postgres.
 */
export const appKv = pgTable("app_kv", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<Record<string, unknown>>().notNull().default({}),
  updatedAt: timestamp("updated_at").defaultNow().notNull(),
});

/**
 * Fixed-window counters for API rate limiting. DB-backed because Vercel
 * functions are horizontally scaled, so an in-memory counter would reset on
 * every cold start and never be shared between instances.
 */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull().default(0),
    expiresAt: timestamp("expires_at").notNull(),
  },
  (table) => [index("rate_limits_expiry_idx").on(table.expiresAt)]
);
