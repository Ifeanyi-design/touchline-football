import "dotenv/config";
import { count, eq } from "drizzle-orm";
import { db } from "./index";
import {
  articleComments,
  articles,
  chatMessages,
  follows,
  libraryItems,
  matches,
  notifications,
  pollVotes,
  reports,
  users,
  videos,
} from "./schema";
import { hashPassword } from "../lib/auth";
import { syncFootballData } from "../lib/football-api/sync";

async function seed() {
  console.log("⚽ Seeding Touchline PostgreSQL database...");

  // 1. Seed Demo Member & Staff Admin accounts
  const [existingMember] = await db
    .select()
    .from(users)
    .where(eq(users.email, "ifeanyi@touchline.tv"))
    .limit(1);

  let memberId = existingMember?.id;
  if (!memberId) {
    const [inserted] = await db
      .insert(users)
      .values({
        displayName: "Ifeanyi",
        email: "ifeanyi@touchline.tv",
        passwordHash: hashPassword("touchline123"),
        initials: "IF",
        role: "member",
        plan: "free",
        status: "active",
        favoriteClub: "arsenal",
        dataSaver: true,
        spoilerFree: true,
        commentaryLang: "English",
      })
      .returning({ id: users.id });
    memberId = inserted.id;
  }

  const [existingAdmin] = await db
    .select()
    .from(users)
    .where(eq(users.email, "admin@touchline.tv"))
    .limit(1);

  if (!existingAdmin) {
    await db.insert(users).values({
      displayName: "Touchline Ops",
      email: "admin@touchline.tv",
      passwordHash: hashPassword("admin123"),
      initials: "TO",
      role: "admin",
      plan: "premium",
      status: "active",
      favoriteClub: "arsenal",
    });
  }

  // Additional realistic community members for Staff Admin moderation views
  const communityMembers = [
    { name: "ada_o", email: "ada@touchline.tv", init: "AO", status: "active" },
    { name: "kunle7", email: "kunle@touchline.tv", init: "K7", status: "muted" },
    { name: "zainab", email: "zainab@touchline.tv", init: "ZN", status: "active" },
    { name: "mide", email: "mide@touchline.tv", init: "MD", status: "active" },
  ];
  for (const m of communityMembers) {
    await db
      .insert(users)
      .values({
        displayName: m.name,
        email: m.email,
        passwordHash: hashPassword("member123"),
        initials: m.init,
        role: "member",
        plan: "free",
        status: m.status,
      })
      .onConflictDoNothing();
  }

  // 2. Sync live football data from SportScore (+ optional SportSRC)
  console.log("🌐 Fetching live football matches, standings, squads, and scorers from SportScore...");
  const syncStats = await syncFootballData();
  console.log("✅ Sync complete:", syncStats);

  // Pull seeded matches to wire realistic videos, articles, chat, and notifications
  const allMatches = await db.select().from(matches);
  const liveMatches = allMatches.filter((m) => m.status === "live");
  const upcomingMatches = allMatches.filter((m) => m.status === "upcoming");
  const finishedMatches = allMatches.filter((m) => m.status === "finished");
  const primaryLive = liveMatches[0] ?? allMatches[0];
  const primaryUpcoming = upcomingMatches[0] ?? allMatches[1] ?? primaryLive;
  const primaryFinished = finishedMatches[0] ?? allMatches[2] ?? primaryLive;

  // 3. Seed Videos (Highlights, Condensed, Full Replays, Shows & Documentaries)
  const videoSeeds = [
    {
      slug: "arsenal-real-madrid-highlights",
      title: primaryLive
        ? `${primaryLive.homeName} v ${primaryLive.awayName}`
        : "Arsenal v Real Madrid",
      category: "Highlights",
      duration: "8:02",
      thumbnail: "/images/highlights-goal.jpg",
      matchId: primaryLive?.id ?? null,
      competitionSlug: primaryLive?.competitionSlug ?? "uefa-champions-league",
      homeName: primaryLive?.homeName ?? "Arsenal",
      awayName: primaryLive?.awayName ?? "Real Madrid",
      scoreLine:
        primaryLive?.homeScore !== null && primaryLive?.awayScore !== null
          ? `${primaryLive.homeScore} – ${primaryLive.awayScore}`
          : "2 – 4",
      metaText: `${primaryLive?.competitionName ?? "UEFA Champions League"} · Highlights`,
      momentsJson: [
        { min: "9'", pct: 9, text: "Early breakthrough from wide build-up" },
        { min: "33'", pct: 34, text: "Equaliser curled into top corner" },
        { min: "70'", pct: 72, text: "Counter-attack winner off the post" },
        { min: "90+3'", pct: 95, text: "Stoppage-time stoppage save & final whistle" },
      ],
    },
    {
      slug: "goals-of-the-matchday",
      title: "Goals of the week",
      category: "Show",
      duration: "6:00",
      thumbnail: "/images/live-pitch-action.jpg",
      matchId: null,
      competitionSlug: "english-premier-league",
      homeName: null,
      awayName: null,
      scoreLine: null,
      metaText: "Touchline Studio Show · Weekly",
      momentsJson: [
        { min: "0:45", pct: 12, text: "Top-corner strike from 25 yards" },
        { min: "2:20", pct: 38, text: "One-touch team move across six passes" },
        { min: "4:15", pct: 71, text: "Direct free-kick over the wall" },
      ],
    },
    {
      slug: "full-match-replay-featured",
      title: primaryFinished
        ? `${primaryFinished.homeName} v ${primaryFinished.awayName}`
        : "Manchester City v Liverpool",
      category: "Full match",
      duration: "1:52:00",
      thumbnail: "/images/hero-stadium.jpg",
      matchId: primaryFinished?.id ?? null,
      competitionSlug: primaryFinished?.competitionSlug ?? "english-premier-league",
      homeName: primaryFinished?.homeName ?? "Manchester City",
      awayName: primaryFinished?.awayName ?? "Liverpool",
      scoreLine:
        primaryFinished?.homeScore !== null && primaryFinished?.awayScore !== null
          ? `${primaryFinished.homeScore} – ${primaryFinished.awayScore}`
          : "2 – 1",
      metaText: `${primaryFinished?.competitionName ?? "Premier League"} · Full replay`,
      momentsJson: [
        { min: "14'", pct: 15, text: "Opening goal from penalty box scramble" },
        { min: "54'", pct: 58, text: "Second-half tactical double change" },
        { min: "84'", pct: 89, text: "Late winner from set piece" },
      ],
    },
    {
      slug: "inside-the-tunnel-matchday",
      title: "Inside the dressing room: Matchday",
      category: "Documentary",
      duration: "24:00",
      thumbnail: "/images/documentary-tunnel.jpg",
      matchId: null,
      competitionSlug: "uefa-champions-league",
      homeName: null,
      awayName: null,
      scoreLine: null,
      metaText: "Touchline Originals · Documentary",
      momentsJson: [
        { min: "3:10", pct: 14, text: "Arrival at the stadium tunnel" },
        { min: "12:40", pct: 52, text: "Half-time team talk and tactical board" },
        { min: "21:15", pct: 88, text: "Full-time recovery and fan walkout" },
      ],
    },
    {
      slug: "tactical-breakdown-midfield-press",
      title: "Tactical Lens: High press & transitions",
      category: "Show",
      duration: "14:20",
      thumbnail: "/images/news-tactics.jpg",
      matchId: null,
      competitionSlug: "english-premier-league",
      homeName: null,
      awayName: null,
      scoreLine: null,
      metaText: "Analysis Show · Tactical Board",
      momentsJson: [
        { min: "2:00", pct: 16, text: "4-2-3-1 out-of-possession triggers" },
        { min: "7:30", pct: 54, text: "Wide overloads in half-spaces" },
      ],
    },
    {
      slug: "womens-youth-spotlight-replay",
      title: "Weekend Showcase: Academy & Women's Highlights",
      category: "Highlights",
      duration: "9:15",
      thumbnail: "/images/women-youth-match.jpg",
      matchId: null,
      competitionSlug: "caf-champions-league",
      homeName: null,
      awayName: null,
      scoreLine: null,
      metaText: "Spotlight · Highlights",
      momentsJson: [
        { min: "1:18", pct: 18, text: "Solo run from midfield" },
        { min: "5:44", pct: 64, text: "Stoppage-time equaliser" },
      ],
    },
  ];

  for (const v of videoSeeds) {
    await db
      .insert(videos)
      .values(v)
      .onConflictDoUpdate({
        target: videos.slug,
        set: {
          title: v.title,
          matchId: v.matchId,
          scoreLine: v.scoreLine,
          metaText: v.metaText,
        },
      });
  }

  // 4. Seed Editorial News Articles
  const articleSeeds = [
    {
      slug: "title-race-derby-preview",
      tag: "MATCHDAY FOCUS",
      title: primaryLive
        ? `${primaryLive.homeName} and ${primaryLive.awayName} deliver high-tempo European spectacle`
        : "European giants collide under floodlights with top spot in view",
      summary:
        "High pressing, rapid wide transitions and clinical finishing set the tone across Europe's busiest weekend schedule.",
      author: "Tunde Adeyemi",
      readTime: "4 min read",
      image: "/images/hero-stadium.jpg",
      matchId: primaryLive?.id ?? null,
      competitionSlug: primaryLive?.competitionSlug ?? "english-premier-league",
      teamSlug: primaryLive?.homeSlug ?? "arsenal",
      bodyJson: {
        paragraphs: [
          "From the opening whistle, neither side held back. Both back fours pushed high up the pitch, squeezing space between the lines and turning every loose second ball into an instant counter-attack.",
          "Across the league table, points dropped in December carry double weight as squads navigate domestic commitments alongside continental nights.",
        ],
        subheading: "WHAT TO WATCH FOR",
        subParagraphs: [
          "Wide combinations on the right flank continue to create the highest-quality chances, while set-piece delivery remains decisive whenever compact defensive blocks settle in.",
          "With live data tracking expected goals, possession shifts and player ratings in real time on Touchline, supporters can follow every tactical adjustment minute by minute.",
        ],
      },
    },
    {
      slug: "champions-league-knockout-picture",
      tag: "UEFA CHAMPIONS LEAGUE",
      title: "Knockout bracket takes shape as league phase enters decisive rounds",
      summary:
        "Goal difference and away form are separating seeded contenders from play-off hopefuls across the 36-club standings.",
      author: "Chidi Okafor",
      readTime: "5 min read",
      image: "/images/news-tactics.jpg",
      matchId: null,
      competitionSlug: "uefa-champions-league",
      teamSlug: "real-madrid",
      bodyJson: {
        paragraphs: [
          "With the league phase entering its final stretch, every away goal and clean sheet shifts the projected round-of-16 bracket.",
          "Clubs sitting inside the top eight avoid the extra two-legged play-off in February, preserving vital squad freshness for spring title races.",
        ],
        subheading: "KEY NUMBERS TO TRACK",
        subParagraphs: [
          "Pressing intensity in the final 20 minutes has produced nearly a third of decisive goals across the competition so far.",
        ],
      },
    },
    {
      slug: "young-keeper-earns-senior-call-up",
      tag: "PLAYERS",
      title: "Rising academy shot-stopper earns senior matchday spotlight after clean-sheet run",
      summary:
        "Commanding penalty-area presence and composed distribution under pressure have turned heads across the division.",
      author: "Zainab Musa",
      readTime: "3 min read",
      image: "/images/highlights-goal.jpg",
      matchId: null,
      competitionSlug: "english-premier-league",
      teamSlug: "arsenal",
      bodyJson: {
        paragraphs: [
          "After four consecutive shutouts in youth and cup appearances, the 20-year-old goalkeeper stepped into senior training this week without missing a beat.",
          "Analysts point to rapid footwork and calm short-passing out of the back as the traits modern managers demand most.",
        ],
        subheading: "BUILDING FROM THE BACK",
        subParagraphs: [
          "Expect more minutes in upcoming cup ties as fixture congestion tests squad depth.",
        ],
      },
    },
    {
      slug: "where-to-follow-every-matchday-fixture",
      tag: "GUIDE",
      title: "Where to follow every weekend match live with spoiler-free replays and multiview",
      summary:
        "How to set kick-off reminders, switch commentary tracks, and track up to four matches simultaneously.",
      author: "Touchline Desk",
      readTime: "3 min read",
      image: "/images/live-pitch-action.jpg",
      matchId: primaryUpcoming?.id ?? null,
      competitionSlug: "english-premier-league",
      teamSlug: "manchester-city",
      bodyJson: {
        paragraphs: [
          "Weekend kick-offs overlap across England, Spain, Italy, Germany and Africa's premier club competitions. Touchline brings live scores, match centre timelines and multiview into one screen.",
          "Enable Spoiler-free mode in Settings anytime you are catching up late so final scores remain hidden until you tap Show score.",
        ],
        subheading: "CUSTOMIZE YOUR ALERTS",
        subParagraphs: [
          "Follow your favourite clubs to receive instant 15-minute pre-match alerts and personalised fixture schedules in My Touchline.",
        ],
      },
    },
    {
      slug: "continental-women-and-youth-momentum",
      tag: "SPOTLIGHT",
      title: "Midfield tempo and tactical maturity define surging women's and youth divisions",
      summary:
        "Attendance records and broadcast viewership continue climbing as fast, technical football takes centre stage.",
      author: "Amaka Eze",
      readTime: "4 min read",
      image: "/images/women-youth-match.jpg",
      matchId: null,
      competitionSlug: "caf-champions-league",
      teamSlug: "barcelona",
      bodyJson: {
        paragraphs: [
          "Technical midfielders dictating tempo in tight spaces have elevated both women's top-flight football and under-21 continental tournaments this season.",
        ],
        subheading: "NEXT WAVE OF TALENT",
        subParagraphs: [
          "Watch full highlights and track every rising prospect directly on Touchline's Highlights hub.",
        ],
      },
    },
    {
      slug: "inside-matchday-tunnel-preparation",
      tag: "BEHIND THE SCENES",
      title: "Inside the final 30 minutes before kick-off under stadium floodlights",
      summary:
        "From warm-up drills and tactical reminders to the roar as players step onto wet night-time turf.",
      author: "Kelechi Nwosu",
      readTime: "5 min read",
      image: "/images/documentary-tunnel.jpg",
      matchId: null,
      competitionSlug: "spanish-la-liga",
      teamSlug: "liverpool",
      bodyJson: {
        paragraphs: [
          "Before the cameras cut to the centre circle, the stadium tunnel hums with quiet routine: shin pads taped, set-piece assignments checked one last time, and captains gathering their teammates.",
        ],
        subheading: "DOCUMENTARY ON DEMAND",
        subParagraphs: [
          "Stream the full 24-minute feature in our Highlights & Originals library.",
        ],
      },
    },
  ];

  for (const a of articleSeeds) {
    await db
      .insert(articles)
      .values(a)
      .onConflictDoUpdate({
        target: articles.slug,
        set: {
          title: a.title,
          matchId: a.matchId,
        },
      });
  }

  // 5. Seed initial article comments, match chat, follows, library, notifications, and reports if empty
  const [{ value: commentCount }] = await db.select({ value: count() }).from(articleComments);
  if (commentCount === 0) {
    await db.insert(articleComments).values([
      {
        articleSlug: "title-race-derby-preview",
        userId: memberId,
        authorName: "ada_o",
        body: "Tempo in the first 20 minutes was unreal — wide overloads made all the difference.",
      },
      {
        articleSlug: "title-race-derby-preview",
        userId: null,
        authorName: "kunle7",
        body: "Set pieces are going to decide the return fixture too.",
      },
    ]);
  }

  if (primaryLive) {
    const [{ value: chatCount }] = await db
      .select({ value: count() })
      .from(chatMessages)
      .where(eq(chatMessages.matchId, primaryLive.id));

    if (chatCount === 0) {
      await db.insert(chatMessages).values([
        {
          matchId: primaryLive.id,
          authorName: "ada_o",
          authorInitials: "A",
          avatarColor: "#C8F23C",
          message: "That build-up through midfield was so clean!",
        },
        {
          matchId: primaryLive.id,
          authorName: "kunle7",
          authorInitials: "K",
          avatarColor: "#6FB7FF",
          message: "Need fresh legs on the left wing soon",
        },
        {
          matchId: primaryLive.id,
          authorName: "mide",
          authorInitials: "M",
          avatarColor: "#FFC857",
          message: "Ref let that challenge go, massive call",
        },
        {
          matchId: primaryLive.id,
          authorName: "tobi",
          authorInitials: "T",
          avatarColor: "#FF9C85",
          message: "Keeper is having an unbelievable match today",
        },
        {
          matchId: primaryLive.id,
          authorName: "zainab",
          authorInitials: "Z",
          avatarColor: "#D3B8FF",
          message: "Watching live from Kaduna — stream is crystal clear!",
        },
        {
          matchId: primaryLive.id,
          authorName: "emeka",
          authorInitials: "E",
          avatarColor: "#9BE3C4",
          message: "One more goal before full time please!",
        },
      ]);
    }
  }

  if (primaryUpcoming) {
    const [{ value: voteCount }] = await db
      .select({ value: count() })
      .from(pollVotes)
      .where(eq(pollVotes.matchId, primaryUpcoming.id));
    if (voteCount === 0) {
      await db.insert(pollVotes).values([
        { matchId: primaryUpcoming.id, voterKey: "seed-1", choice: "home" },
        { matchId: primaryUpcoming.id, voterKey: "seed-2", choice: "home" },
        { matchId: primaryUpcoming.id, voterKey: "seed-3", choice: "home" },
        { matchId: primaryUpcoming.id, voterKey: "seed-4", choice: "draw" },
        { matchId: primaryUpcoming.id, voterKey: "seed-5", choice: "away" },
      ]);
    }
  }

  const [{ value: followCount }] = await db
    .select({ value: count() })
    .from(follows)
    .where(eq(follows.userId, memberId));
  if (followCount === 0) {
    await db.insert(follows).values([
      {
        userId: memberId,
        entityType: "team",
        entitySlug: "arsenal",
        entityName: "Arsenal",
        entityMeta: "English Premier League",
      },
      {
        userId: memberId,
        entityType: "team",
        entitySlug: "real-madrid",
        entityName: "Real Madrid",
        entityMeta: "Spanish La Liga",
      },
      {
        userId: memberId,
        entityType: "competition",
        entitySlug: "english-premier-league",
        entityName: "English Premier League",
        entityMeta: "20 clubs · England",
      },
      {
        userId: memberId,
        entityType: "player",
        entitySlug: "bukayo-saka",
        entityName: "Bukayo Saka",
        entityMeta: "Forward · Arsenal",
      },
    ]);
  }

  const [{ value: libCount }] = await db
    .select({ value: count() })
    .from(libraryItems)
    .where(eq(libraryItems.userId, memberId));
  if (libCount === 0) {
    await db.insert(libraryItems).values([
      {
        userId: memberId,
        kind: "history",
        targetType: "video",
        targetId: "full-match-replay-featured",
        title: videoSeeds[2].title,
        meta: "38 min left · Full replay",
        href: "/replay/full-match-replay-featured",
        progressPct: 62,
      },
      {
        userId: memberId,
        kind: "history",
        targetType: "video",
        targetId: "inside-the-tunnel-matchday",
        title: "Inside the dressing room: Matchday",
        meta: "12 min left · Documentary",
        href: "/replay/inside-the-tunnel-matchday",
        progressPct: 48,
      },
      {
        userId: memberId,
        kind: "saved",
        targetType: "video",
        targetId: "arsenal-real-madrid-highlights",
        title: videoSeeds[0].title,
        meta: "8:02 · Highlights",
        href: "/replay/arsenal-real-madrid-highlights",
        progressPct: 0,
      },
      {
        userId: memberId,
        kind: "saved",
        targetType: "article",
        targetId: "champions-league-knockout-picture",
        title: "Knockout bracket takes shape as league phase enters decisive rounds",
        meta: "News · 5 min read",
        href: "/news/champions-league-knockout-picture",
        progressPct: 0,
      },
      {
        userId: memberId,
        kind: "reminder",
        targetType: "match",
        targetId: primaryUpcoming?.id ?? "upcoming-1",
        title: primaryUpcoming
          ? `${primaryUpcoming.homeName} v ${primaryUpcoming.awayName}`
          : "Arsenal v Bournemouth AFC",
        meta: primaryUpcoming?.competitionName ?? "English Premier League",
        href: primaryUpcoming ? `/match/${primaryUpcoming.id}` : "/fixtures",
        progressPct: 0,
      },
    ]);
  }

  const [{ value: notifCount }] = await db
    .select({ value: count() })
    .from(notifications)
    .where(eq(notifications.userId, memberId));
  if (notifCount === 0) {
    await db.insert(notifications).values([
      {
        userId: memberId,
        title: primaryLive
          ? `Live now: ${primaryLive.homeName} v ${primaryLive.awayName}`
          : "Live match kick-off",
        meta: "9 minutes ago · Broadcast stream online",
        href: primaryLive ? `/watch/${primaryLive.id}` : "/live",
        cta: "Watch",
        isRead: false,
      },
      {
        userId: memberId,
        title: "Confirmed line-ups available in Match Centre",
        meta: "45 minutes ago · Starting XI & formation",
        href: primaryLive ? `/watch/${primaryLive.id}` : "/live",
        cta: "View",
        isRead: false,
      },
      {
        userId: memberId,
        title: "Highlights ready: Weekend Goal Showcase",
        meta: "Yesterday · Spoiler-free enabled",
        href: "/replay/arsenal-real-madrid-highlights",
        cta: "Play",
        isRead: false,
      },
      {
        userId: memberId,
        title: "Reply to your comment on Matchday Focus",
        meta: "2 days ago · News",
        href: "/news/title-race-derby-preview",
        cta: "Open",
        isRead: true,
      },
    ]);
  }

  const [{ value: reportCount }] = await db.select({ value: count() }).from(reports);
  if (reportCount === 0) {
    await db.insert(reports).values([
      {
        kind: "takedown",
        reporterName: "Liga Broadcast Legal",
        matchId: liveMatches[2]?.id ?? null,
        targetLabel: liveMatches[2]
          ? `/watch/${liveMatches[2].id}`
          : "/watch/stream-3",
        reason: "Territory verification requested",
        details: "Confirming regional rights schedule window.",
        status: "Waiting",
      },
      {
        kind: "takedown",
        reporterName: "Continental Media Rights",
        matchId: liveMatches[3]?.id ?? null,
        targetLabel: liveMatches[3]
          ? `/watch/${liveMatches[3].id}`
          : "/watch/stream-4",
        reason: "Licence renewal check",
        details: "Certificate pending upload in Admin Match Setup.",
        status: "Waiting",
      },
      {
        kind: "chat_report",
        reporterName: "ada_o",
        matchId: primaryLive?.id ?? null,
        targetLabel: '"Ref don miss that one"',
        reason: "Chat moderation check",
        details: "Reported during second half.",
        status: "New",
      },
      {
        kind: "stream_problem",
        reporterName: "Guest",
        matchId: liveMatches[2]?.id ?? null,
        targetLabel: "Buffering on 1080p stream",
        reason: "Weak signal on alternate feed",
        details: "Switched bitrate to 1.9 Mbps fallback.",
        status: "Seen",
      },
    ]);
  }

  console.log("🎉 Touchline seed completed cleanly!");
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exit(1);
  });
