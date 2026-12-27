// Interactive drill-down graph explorer for impact.
// Builds ecosystem/platform graphs and item-level drill-downs from the complete public snapshot.

(function () {
  "use strict";

  const state = {
    snapshot: null,
    ecosystems: [],
    ecosystemId: null,
    categoryFilter: "all",
    itemId: null,
    chartId: null,
    itemChartId: null,
    query: "",
    kindFilter: "all",
    group: null,
    pageLimit: 80,
    initialized: false,
  };

  const GRAPH_CATEGORIES = [
    { id: "all", label: "All", description: "Every ecosystem and platform behind the numbers." },
    { id: "software", label: "Software", description: "Package registries, repositories, crates, and code snippets — strictly separated from social/audience platforms." },
    { id: "education", label: "Education", description: "Talks, workshops, trainings, mentoring, proposals, and speaking resources from public event/talk records, gists, email archive, billing, and videos." },
    { id: "community", label: "Community", description: "Audience, channels, writing, forum, conversation, and field-observation platforms." },
    { id: "consulting", label: "Consulting", description: "Anonymised consulting and project billing, including service-activity categories." },
    { id: "misc", label: "Misc", description: "Web analytics, funding platforms, the funding registry, and the historical TideLift snapshot." },
  ];

  const n = (value, fallback = 0) => {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  };
  const sum = (list, getter) =>
    (list || []).reduce((total, item) => total + n(typeof getter === "function" ? getter(item) : item?.[getter]), 0);
  const average = (list, getter) => (list && list.length ? sum(list, getter) / list.length : 0);
  const yearOf = (value) => String(value || "").slice(0, 4);
  const shortText = (value, max = 70) => {
    const text = String(value ?? "").replace(/\s+/g, " ").trim();
    return text.length > max ? `${text.slice(0, max - 1)}…` : text;
  };
  const monthLabel = (value) => {
    try {
      return formatMonthYear(value);
    } catch {
      return String(value || "");
    }
  };
  const dateLabel = (value) => {
    try {
      return formatDateLabel(value, { day: undefined });
    } catch {
      return String(value || "");
    }
  };

  function fmtValue(value, format) {
    if (typeof format === "function") return String(format(value));
    if (typeof value === "string") return value;
    switch (format) {
      case "compact":
        return formatCompact(value);
      case "currencyCents":
        return formatCurrencyCents(value);
      case "bytes":
        return formatBytes(value);
      case "percent":
        return `${Math.round(n(value) * 10) / 10}%`;
      case "minutes":
        return `${formatNumber(value)} min`;
      case "month":
        return monthLabel(value);
      case "date":
        return dateLabel(value);
      case "raw":
        return String(value ?? "");
      default:
        return formatNumber(value);
    }
  }

  function metric(label, value, format) {
    return { label, value, format: format || null };
  }

  function point(label, value, options = {}) {
    return {
      label: String(label ?? ""),
      shortLabel: options.shortLabel || String(label ?? ""),
      value: n(value),
      format: options.format || null,
      detail: options.detail || null,
      itemId: options.itemId || null,
      drill: options.drill || null,
    };
  }

  function seriesChart(id, label, points, options = {}) {
    return {
      id,
      label,
      description: options.description || "",
      layout: options.layout || "columns",
      format: options.format || null,
      note: options.note || "",
      emptyNote: options.emptyNote || "",
      points: points || [],
    };
  }

  function pointIsClickable(point) {
    return Boolean(point && (point.itemId || point.drill));
  }

  // ---- Ecosystem builders ------------------------------------------------

  function buildNpmEcosystems(snapshot, isBevry) {
    const scopeIds = isBevry ? ["bevryme"] : ["bevryme", "balupton"];
    const result = [];
    for (const scopeId of scopeIds) {
      const data = snapshot.npm?.[scopeId];
      if (!data) continue;
      const packages = data.packages || [];
      const avgDownloads = data.monthlyDownloads / Math.max(packages.length, 1);
      const topDownloads = Math.max(0, ...packages.map((pkg) => n(pkg.downloads)));
      const items = packages.map((pkg) => {
        const downloads = n(pkg.downloads);
        const share = data.monthlyDownloads ? (downloads / data.monthlyDownloads) * 100 : 0;
        return {
          id: pkg.name,
          label: pkg.name,
          sublabel: `${fmtValue(downloads, "compact")} last-month downloads · ${formatNumber(pkg.versions)} versions`,
          kind: "Package",
          searchText: [pkg.name, pkg.repository, pkg.firstRelease, pkg.latestRelease].join(" "),
          url: `https://www.npmjs.com/package/${pkg.name}`,
          metrics: [
            metric("Last-month downloads", downloads, "compact"),
            metric("Versions", pkg.versions),
            metric("Dependent repos", pkg.dependentRepos),
            metric("Dependent packages", pkg.dependentPackages),
          ],
          charts: [
            seriesChart("downloads-context", "Downloads context", [
              point("This package", downloads, { format: "compact" }),
              point("Scope average", avgDownloads, { format: "compact" }),
              point("Top package in scope", topDownloads, { format: "compact" }),
            ], { layout: "h-bars", note: "Last-month downloads compared with the scope average and top package. Public APIs do not expose per-package historical download series." }),
            seriesChart("recorded-metrics", "Recorded metrics", [
              point("Last-month downloads", downloads, { format: "compact" }),
              point("Dependent repos", pkg.dependentRepos),
              point("Dependent packages", pkg.dependentPackages),
              point("Versions", pkg.versions),
            ], { layout: "h-bars", note: "Current recorded package metadata and reach." }),
          ],
          details: [
            { label: "npm scope", value: `@${scopeId}` },
            { label: "First release", value: pkg.firstRelease || "—" },
            { label: "Latest release", value: pkg.latestRelease || "—" },
            { label: "Share of scope last 30 days", value: `${share.toFixed(2)}%` },
            { label: "Repository", value: pkg.repository || "—" },
          ],
          datasetId: "packages",
        };
      });
      const yearMap = new Map();
      for (const pkg of packages) {
        const year = yearOf(pkg.firstRelease);
        if (!year) continue;
        if (!yearMap.has(year)) yearMap.set(year, []);
        yearMap.get(year).push(pkg.name);
      }
      const charts = [
        seriesChart("annual-downloads", "Annual downloads", (data.annualDownloads || []).map((row) => point(row.year, row.downloads, {
          format: "compact",
          detail: `${fmtValue(row.downloads, "compact")} downloads across ${formatNumber(row.months)} recorded month${row.months === 1 ? "" : "s"} · monthly average ${fmtValue(row.monthlyAverage, "compact")}`,
        })), { format: "compact", description: "Recorded npm downloads per year from the npm downloads API." }),
        seriesChart("monthly-average", "Monthly average downloads", (data.annualDownloads || []).map((row) => point(row.year, row.monthlyAverage, {
          format: "compact",
          detail: `Average of ${formatNumber(row.months)} recorded month${row.months === 1 ? "" : "s"} in ${row.year}`,
        })), { format: "compact" }),
        seriesChart("cumulative-downloads", "Cumulative all-time downloads", (data.series?.allTimeDownloads || []).map((row) => point(row.year, row.downloads, { format: "compact" })), { format: "compact", layout: "line", description: "Cumulative all-time downloads recorded through the latest month." }),
        seriesChart("packages-by-year", "Packages by first release year", [...yearMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([year, ids]) => point(year, ids.length, {
          detail: `${formatNumber(ids.length)} package${ids.length === 1 ? "" : "s"} first released in ${year} — click to list them`,
          drill: { title: `Packages first released in ${year}`, itemIds: ids },
        })), { description: "Click a year bar to drill into the packages first released that year." }),
        seriesChart("top-packages", "Top packages · last-month downloads", [...packages].sort((a, b) => n(b.downloads) - n(a.downloads)).slice(0, 25).map((pkg) => point(pkg.name, pkg.downloads, {
          shortLabel: shortText(pkg.name, 14),
          format: "compact",
          itemId: pkg.name,
          detail: `${fmtValue(pkg.downloads, "compact")} last-month downloads — click to open this package`,
        })), { layout: "h-bars", format: "compact", description: "Click a bar to open that package's detailed graph. Search the list below for all packages." }),
      ];
      result.push({
        id: `npm-${scopeId}`,
        category: "software",
        label: `npm · @${scopeId}`,
        kicker: "npm ecosystem",
        description: `Packages, versions, dependents, and recorded downloads for the @${scopeId} npm maintainer scope.`,
        sourceUrl: data.npmUrl || data.sourceUrl,
        datasetId: "packages",
        itemNoun: "packages",
        metrics: [
          metric("Packages", data.packagesCount),
          metric("Downloads · last 30 days", data.monthlyDownloads, "compact"),
          metric("Downloads · all-time", data.allTimeDownloads, "compact"),
          metric("Downloads recorded through", data.downloadsThrough || "—"),
        ],
        charts,
        items,
      });
    }
    return result;
  }

  function buildRepoEcosystems(snapshot, isBevry) {
    const scopes = isBevry ? ["bevry-creations"] : ["owned", "bevry-creations", "balupton-contributions"];
    return scopes.map((scopeId) => {
      const data = snapshot.repos?.[scopeId];
      if (!data) return null;
      const repos = data.repositories || data.topRepositories || [];
      const metrics = data.metrics || {};
      const hasBaluptonCommits = metrics.commitsByBalupton != null;
      const avgStars = average(repos, "stars");
      const topStars = Math.max(0, ...repos.map((repo) => n(repo.stars)));
      const items = repos.map((repo) => {
        const fullName = repo.fullName || repo.name || repo.repository || "repository";
        const starCount = n(repo.stars);
        const repoMetrics = [
          metric("Stars", starCount),
          metric("Forks", repo.forks),
          metric("Contributors", repo.contributors),
          metric("Commits", repo.commits),
        ];
        const recordedPoints = [
          point("Stars", starCount),
          point("Forks", repo.forks),
          point("Contributors", repo.contributors),
          point("Commits", repo.commits),
        ];
        if (repo.baluptonRecordedCommits != null) {
          repoMetrics.push(metric("balupton recorded commits", repo.baluptonRecordedCommits));
          recordedPoints.push(point("balupton recorded commits", repo.baluptonRecordedCommits));
        }
        return {
          id: fullName,
          label: fullName,
          sublabel: `${formatNumber(starCount)} ★ · ${formatNumber(repo.commits)} commits · ${repo.language || "—"}`,
          kind: "Repository",
          searchText: [fullName, repo.description, repo.language, repo.createdAt, repo.owner].join(" "),
          url: repo.url || `https://github.com/${fullName}`,
          metrics: repoMetrics,
          charts: [
            seriesChart("repository-metrics", "Repository metrics", recordedPoints, { layout: "h-bars", note: "Current recorded repository metrics. Public APIs do not expose per-repository historical series here." }),
            seriesChart("stars-context", "Stars context", [
              point("This repository", starCount),
              point("Scope average", avgStars),
              point("Top repository in scope", topStars),
            ], { layout: "h-bars" }),
          ],
          details: [
            { label: "Owner", value: repo.owner || "—" },
            { label: "Created", value: repo.createdAt || "—" },
            { label: "Language", value: repo.language || "—" },
            { label: "Archived", value: repo.archived ? "yes" : "no" },
            { label: "Homepage", value: repo.homepage || "—" },
            { label: "Description", value: shortText(repo.description || "—", 320) },
          ],
          datasetId: isBevry ? "repositories" : scopeId === "owned" ? "repositories-owned" : scopeId === "balupton-contributions" ? "repositories-contributions" : "repositories-bevry",
        };
      });
      const createdByYear = new Map();
      for (const repo of repos) {
        const fullName = repo.fullName || repo.name;
        const year = yearOf(repo.createdAt);
        if (!year || !fullName) continue;
        if (!createdByYear.has(year)) createdByYear.set(year, []);
        createdByYear.get(year).push(fullName);
      }
      const series = data.series || {};
      const drill = (year) => (createdByYear.has(year) ? { title: `Repositories created in ${year}`, itemIds: createdByYear.get(year) } : null);
      const charts = [
        seriesChart("repositories-added", "Repositories created per year", (series.repositories || []).map((row) => point(row.year, row.added, {
          detail: `${formatNumber(row.added)} added · ${formatNumber(row.count)} cumulative`,
          drill: drill(row.year),
        })), { description: "Click a year bar to list the repositories created that year." }),
        seriesChart("repositories-cumulative", "Cumulative repositories", (series.repositories || []).map((row) => point(row.year, row.count, {
          detail: `${formatNumber(row.count)} repositories by ${row.year}`,
          drill: drill(row.year),
        })), { layout: "line" }),
        seriesChart("stars-added", "Stars added by repository creation year", (series.stars || []).map((row) => point(row.year, row.added, {
          detail: `${formatNumber(row.added)} stars added · ${formatNumber(row.stars)} by creation year`,
          drill: drill(row.year),
        }))),
        seriesChart("stars-cumulative", "Stars by repository creation year", (series.stars || []).map((row) => point(row.year, row.stars, {
          detail: `${formatNumber(row.stars)} stars · ${formatNumber(row.repositories)} repositories`,
          drill: drill(row.year),
        })), { layout: "line" }),
        seriesChart("contributors-cumulative", "Contributors by repository creation year", (series.contributors || []).map((row) => point(row.year, row.contributors ?? row.count, {
          detail: `${formatNumber(row.contributors ?? row.count)} contributors · ${formatNumber(row.added)} added`,
          drill: drill(row.year),
        })), { layout: "line" }),
        seriesChart("top-repositories", "Top repositories by stars", [...repos].sort((a, b) => n(b.stars) - n(a.stars)).slice(0, 25).map((repo) => {
          const name = repo.fullName || repo.name;
          return point(name, repo.stars, {
            shortLabel: shortText(name, 22),
            itemId: name,
            detail: `${formatNumber(repo.stars)} ★ — click to open this repository`,
          });
        }), { layout: "h-bars", description: "Click a bar to open that repository's detailed graph. Search the list below for all repositories." }),
      ];
      if (hasBaluptonCommits) {
        charts.splice(5, 0,
          seriesChart("balupton-commits-per-year", "balupton commits per year", (data.annualBaluptonCommits || []).map((row) => point(row.year, row.commits, {
            detail: `${formatNumber(row.commits)} recorded commits by balupton`,
          })), { description: "Recorded balupton commits per year from the committer record." }),
          seriesChart("balupton-issues-per-year", "balupton issues per year", (series.issuesByBalupton || []).map((row) => point(row.year, row.added, {
            detail: `${formatNumber(row.added)} added · ${formatNumber(row.count)} cumulative`,
            drill: drill(row.year),
          }))),
        );
      }
      const labels = { "bevry-creations": "GitHub · Bevry creations", owned: "GitHub · Owned repositories", "balupton-contributions": "GitHub · Contributions" };
      return {
        id: `repos-${scopeId}`,
        category: "software",
        label: labels[scopeId] || data.title || scopeId,
        kicker: "GitHub ecosystem",
        description: data.title || data.label || "GitHub repositories, stars, contributors, and commits.",
        sourceUrl: "https://github.com/bevry",
        datasetId: isBevry ? "repositories" : scopeId === "owned" ? "repositories-owned" : scopeId === "balupton-contributions" ? "repositories-contributions" : "repositories-bevry",
        itemNoun: "repositories",
        metrics: [
          metric("Repositories", metrics.repositories),
          metric("Stars", metrics.stars),
          metric("Contributors", metrics.contributors),
          metric("Commits", metrics.commits),
          ...(hasBaluptonCommits ? [metric("balupton commits", metrics.commitsByBalupton), metric("balupton issues", metrics.issuesByBalupton)] : []),
          metric("Owners", metrics.owners),
        ],
        charts,
        items,
      };
    }).filter(Boolean);
  }

  function buildDiscourseEcosystem(snapshot) {
    const data = snapshot.discourse;
    if (!data) return null;
    const topics = data.topics || [];
    const posts = data.posts || [];
    const avgTopicViews = average(topics, "viewsCount");
    const maxTopicViews = Math.max(0, ...topics.map((topic) => n(topic.viewsCount)));
    const avgPostReads = average(posts, "reads");
    const items = [];
    for (const topic of topics) {
      const views = n(topic.viewsCount);
      items.push({
        id: `topic:${topic.id}`,
        label: topic.title || `Topic ${topic.id}`,
        sublabel: `${formatNumber(views)} views · ${formatNumber(topic.postsCount)} posts · ${String(topic.createdAt || "").slice(0, 10)}`,
        kind: "Topic",
        searchText: [topic.title, topic.slug, topic.tags?.join(" "), topic.createdAt, topic.createdYear].join(" "),
        url: topic.url,
        metrics: [metric("Views", views, "compact"), metric("Posts", topic.postsCount), metric("Likes", topic.likesCount)],
        charts: [
          seriesChart("topic-reach", "Topic reach", [point("Views", views, { format: "compact" }), point("Posts", topic.postsCount), point("Likes", topic.likesCount)], { layout: "h-bars", note: "Lifetime topic views, posts, and likes recorded from the public Discourse topic list." }),
          seriesChart("views-context", "Views context", [point("This topic", views, { format: "compact" }), point("Average topic", avgTopicViews, { format: "compact" }), point("Top topic", maxTopicViews, { format: "compact" })], { layout: "h-bars" }),
        ],
        details: [
          { label: "Created", value: String(topic.createdAt || "").slice(0, 10) || "—" },
          { label: "Last posted", value: String(topic.lastPostedAt || "").slice(0, 10) || "—" },
          { label: "Category id", value: topic.categoryId ?? "—" },
          { label: "Tags", value: (topic.tags || []).join(", ") || "—" },
          { label: "Flags", value: [topic.closed ? "closed" : null, topic.archived ? "archived" : null, topic.pinned ? "pinned" : null].filter(Boolean).join(", ") || "none" },
        ],
        datasetId: "discourse-topics",
      });
    }
    for (const post of posts) {
      const reads = n(post.reads);
      items.push({
        id: `post:${post.id}`,
        label: `#${post.postNumber || "?"} ${post.topicTitle || post.topicSlug || `Post ${post.id}`}`,
        sublabel: `${post.username || "user"} · ${formatNumber(reads)} reads · ${formatNumber(post.replyCount)} replies`,
        kind: "Post",
        searchText: [post.topicTitle, post.username, post.excerpt, post.createdAt, post.postNumber].join(" "),
        url: post.url,
        metrics: [metric("Reads", reads), metric("Replies", post.replyCount)],
        charts: [
          seriesChart("post-engagement", "Post engagement", [point("Reads", reads), point("Replies", post.replyCount)], { layout: "h-bars", note: "Recorded post reads and reply count from the public Discourse post list." }),
          seriesChart("reads-context", "Reads context", [point("This post", reads), point("Average post", avgPostReads)], { layout: "h-bars" }),
        ],
        details: [
          { label: "Topic", value: post.topicTitle || "—" },
          { label: "Author", value: post.username || "—" },
          { label: "Created", value: String(post.createdAt || "").slice(0, 10) || "—" },
          { label: "Excerpt", value: shortText(post.excerpt || "—", 320) },
        ],
        datasetId: "discourse-posts",
      });
    }
    const postsByYear = new Map();
    for (const post of posts) {
      const year = yearOf(post.createdAt);
      if (!year) continue;
      if (!postsByYear.has(year)) postsByYear.set(year, []);
      postsByYear.get(year).push(`post:${post.id}`);
    }
    const topicsByYear = new Map();
    for (const topic of topics) {
      const year = String(topic.createdYear || yearOf(topic.createdAt));
      if (!year) continue;
      if (!topicsByYear.has(year)) topicsByYear.set(year, []);
      topicsByYear.get(year).push(`topic:${topic.id}`);
    }
    const series = data.series || {};
    const charts = [
      seriesChart("topics-created", "Topics created per year", (series.topics || []).map((row) => point(row.year, row.added, {
        detail: `${formatNumber(row.added)} added · ${formatNumber(row.count)} cumulative`,
        drill: { title: `Topics created in ${row.year}`, itemIds: topicsByYear.get(row.year) || [] },
      })), { description: "Click a year bar to list the topics created that year." }),
      seriesChart("topics-cumulative", "Cumulative topics", (series.topics || []).map((row) => point(row.year, row.count, {
        drill: { title: `Topics created in ${row.year}`, itemIds: topicsByYear.get(row.year) || [] },
      })), { layout: "line" }),
      seriesChart("posts-created", "Posts created per year", [...postsByYear.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([year, ids]) => point(year, ids.length, {
        detail: `${formatNumber(ids.length)} post${ids.length === 1 ? "" : "s"} created in ${year}`,
        drill: { title: `Posts created in ${year}`, itemIds: ids },
      })), { description: "Computed from each public post's creation date. Click a year to list those posts." }),
      seriesChart("views-by-topic-year", "Topic views by topic creation year", (series.views || []).map((row) => point(row.year, row.added, {
        format: "compact",
        detail: `${formatNumber(row.added)} views gained by topics from ${row.year}`,
        drill: { title: `Topics created in ${row.year}`, itemIds: topicsByYear.get(row.year) || [] },
      })), { format: "compact" }),
      seriesChart("likes-by-topic-year", "Likes by topic creation year", (series.likes || []).map((row) => point(row.year, row.added, {
        detail: `${formatNumber(row.added)} likes`,
        drill: { title: `Topics created in ${row.year}`, itemIds: topicsByYear.get(row.year) || [] },
      }))),
      seriesChart("top-topics", "Top topics by views", [...topics].sort((a, b) => n(b.viewsCount) - n(a.viewsCount)).slice(0, 25).map((topic) => point(topic.title, topic.viewsCount, {
        shortLabel: shortText(topic.title, 40),
        format: "compact",
        itemId: `topic:${topic.id}`,
        detail: `${formatNumber(topic.viewsCount)} views — click to open this topic`,
      })), { layout: "h-bars", format: "compact" }),
    ];
    return {
      id: "discourse",
      category: "community",
      label: "Discourse · Bevry forum",
      kicker: "Community platform",
      description: "Public topics, posts, views, and likes from discourse.bevry.me.",
      sourceUrl: data.source?.url || "https://discourse.bevry.me",
      datasetId: "discourse-topics",
      itemNoun: "topics and posts",
      itemKinds: [
        { id: "all", label: "All" },
        { id: "Topic", label: `Topics (${formatNumber(topics.length)})` },
        { id: "Post", label: `Posts (${formatNumber(posts.length)})` },
      ],
      metrics: [
        metric("Topics", data.metrics?.topics),
        metric("Posts", data.metrics?.posts),
        metric("Topic views", data.metrics?.views, "compact"),
        metric("Likes", data.metrics?.likes),
        metric("Registered users", data.metrics?.users),
        metric("Active users · 30 days", data.metrics?.activeUsers30Days),
      ],
      charts,
      items,
    };
  }

  function buildCloudflareEcosystem(snapshot, isBevry) {
    const data = snapshot.cloudflare;
    if (!data) return null;
    const days = n(data.period?.days, 28) || 28;
    const allZones = data.zones || [];
    const zones = isBevry ? allZones.filter((zone) => ["bevry.me", "bevry.dev", "bevry.stream"].includes(zone.name)) : allZones;
    const totalRequests = sum(zones, "requests");
    const totalPageViews = sum(zones, "pageViews");
    const totalUniques = sum(zones, "uniqueVisitorDays");
    const totalBytes = sum(zones, "bytes");
    const items = zones.map((zone) => {
      const zoneRequests = n(zone.requests);
      const avgDaily = n(zone.uniqueVisitorDays) / days;
      return {
        id: zone.name,
        label: zone.name,
        sublabel: `${formatCompact(zoneRequests)} requests · ${formatCompact(zone.pageViews)} page views · ${formatNumber(Math.round(avgDaily))} avg daily uniques`,
        kind: "Zone",
        searchText: zone.name,
        url: `https://${zone.name}`,
        metrics: [
          metric("Requests", zoneRequests, "compact"),
          metric("Page views", zone.pageViews, "compact"),
          metric("Avg daily unique visitors", avgDaily),
          metric("Unique visitor days", zone.uniqueVisitorDays),
          metric("Bytes", zone.bytes, "bytes"),
        ],
        charts: [
          seriesChart("zone-traffic", "Zone traffic", [
            point("Requests", zoneRequests, { format: "compact" }),
            point("Page views", zone.pageViews, { format: "compact" }),
            point("Bytes", zone.bytes, { format: "bytes" }),
          ], { layout: "h-bars", note: `Recorded ${days}-day window (${data.period?.from || "—"} to ${data.period?.to || "—"}).` }),
          seriesChart("zone-audience", "Zone audience", [
            point("Average daily unique visitors", avgDaily),
            point("Unique visitor days", zone.uniqueVisitorDays),
          ], { layout: "h-bars" }),
        ],
        details: [
          { label: "Window", value: `${days} days${data.period?.from && data.period?.to ? ` (${data.period.from} to ${data.period.to})` : ""}` },
          { label: "Share of requests", value: `${totalRequests ? ((zoneRequests / totalRequests) * 100).toFixed(1) : "0.0"}%` },
          { label: "Share of page views", value: `${totalPageViews ? ((n(zone.pageViews) / totalPageViews) * 100).toFixed(1) : "0.0"}%` },
        ],
        datasetId: "cloudflare-zones",
      };
    });
    const charts = [
      seriesChart("requests-by-zone", "Requests by zone", [...zones].sort((a, b) => n(b.requests) - n(a.requests)).map((zone) => point(zone.name, zone.requests, {
        format: "compact",
        itemId: zone.name,
        detail: `${formatCompact(zone.requests)} requests — click to open this zone`,
      })), { layout: "h-bars", format: "compact" }),
      seriesChart("pageviews-by-zone", "Page views by zone", [...zones].sort((a, b) => n(b.pageViews) - n(a.pageViews)).map((zone) => point(zone.name, zone.pageViews, {
        format: "compact",
        itemId: zone.name,
        detail: `${formatCompact(zone.pageViews)} page views — click to open this zone`,
      })), { layout: "h-bars", format: "compact" }),
      seriesChart("uniques-by-zone", "Average daily unique visitors by zone", [...zones].sort((a, b) => n(b.uniqueVisitorDays) - n(a.uniqueVisitorDays)).map((zone) => point(zone.name, n(zone.uniqueVisitorDays) / days, {
        itemId: zone.name,
        detail: `${formatNumber(Math.round(n(zone.uniqueVisitorDays) / days))} avg daily uniques — click to open this zone`,
      })), { layout: "h-bars" }),
    ];
    if (!isBevry) {
      const daily = data.series?.daily || [];
      charts.push(
        seriesChart("daily-requests", "Daily requests · all zones", daily.map((row) => point(row.date, row.requests, {
          shortLabel: String(row.date || "").slice(5),
          format: "compact",
          detail: `${formatCompact(row.requests)} requests · ${formatCompact(row.pageViews)} page views · ${formatNumber(row.uniqueVisitorDays)} unique visitor days on ${row.date}`,
        })), { format: "compact", description: `Account-wide daily series across all ${allZones.length} active zones.` }),
        seriesChart("daily-pageviews", "Daily page views · all zones", daily.map((row) => point(row.date, row.pageViews, {
          shortLabel: String(row.date || "").slice(5),
          format: "compact",
          detail: `${formatCompact(row.pageViews)} page views on ${row.date}`,
        })), { format: "compact" }),
        seriesChart("daily-uniques", "Daily unique visitor days · all zones", daily.map((row) => point(row.date, row.uniqueVisitorDays, {
          shortLabel: String(row.date || "").slice(5),
          detail: `${formatNumber(row.uniqueVisitorDays)} unique visitor days across zones on ${row.date}`,
        })), { layout: "line" }),
      );
    }
    return {
      id: "cloudflare",
      category: "misc",
      label: isBevry ? "Cloudflare · Bevry web reach" : "Cloudflare · Web analytics",
      kicker: "Web analytics",
      description: isBevry ? "Recorded HTTP requests, page views, and unique visitors across Bevry-branded Cloudflare zones." : "Recorded HTTP requests, page views, and unique visitors across all active Cloudflare zones.",
      sourceUrl: data.source?.url || "https://www.cloudflare.com",
      datasetId: "cloudflare-zones",
      itemNoun: "zones",
      metrics: [
        metric("Zones", zones.length),
        metric("Requests", totalRequests, "compact"),
        metric("Page views", totalPageViews, "compact"),
        metric("Avg daily uniques", totalUniques / days),
        metric("Bytes", totalBytes, "bytes"),
        ...(data.worker ? [metric("Impact Worker requests", data.worker.requests), metric("Impact Worker errors", data.worker.errors)] : []),
      ],
      charts,
      items,
    };
  }

  function buildYoutubeEcosystem(snapshot, isBevry) {
    const data = snapshot.social?.youtube;
    if (!data) return null;
    const channels = (data.channels || []).filter((channel) => !isBevry || channel.id !== "balupton");
    const channelIds = new Set(channels.map((channel) => channel.id));
    const videos = (data.videos || []).filter((video) => channelIds.has(video.channelId));
    const channelById = new Map(channels.map((channel) => [channel.id, channel]));
    const channelStats = new Map();
    for (const channel of channels) {
      const channelVideos = videos.filter((video) => video.channelId === channel.id);
      channelStats.set(channel.id, {
        avg: channelVideos.length ? sum(channelVideos, "views") / channelVideos.length : n(channel.videos) ? n(channel.views) / n(channel.videos) : 0,
        top: Math.max(0, ...channelVideos.map((video) => n(video.views))),
      });
    }
    const items = [];
    for (const channel of channels) {
      const studio = channel.studio || null;
      const studioCharts = studio ? [
        seriesChart("channel-studio", "YouTube Studio · last 28 days", [
          point("Views", studio.views),
          point("Watch time (hours)", studio.watchTimeHours),
          point("Net subscribers", studio.netSubscribers),
          point("48-hour views", studio.views48Hours),
          point("Monthly audience", studio.monthlyAudience),
        ], { layout: "h-bars", note: "Owner-signed-in YouTube Studio overview, 29 Nov – 26 Dec 2026. Negative net subscribers are shown as recorded." }),
      ] : [];
      items.push({
        id: `channel:${channel.id}`,
        label: channel.name || channel.id,
        sublabel: `${formatNumber(channel.subscribers)} subscribers · ${formatNumber(channel.videos)} videos · ${formatCompact(channel.views)} views`,
        kind: "Channel",
        searchText: [channel.name, channel.handle, channel.description, "channel", ...(studio ? [studio.topContent?.map((c) => c.title).join(" "), studio.source] : [])].join(" "),
        url: channel.canonicalUrl || channel.url,
        metrics: [
          metric("Subscribers", channel.subscribers),
          metric("Videos", channel.videos),
          metric("Total views", channel.views, "compact"),
          metric("Avg views per video", n(channel.videos) ? n(channel.views) / n(channel.videos) : 0),
          ...(studio ? [metric("Studio views · 28 days", studio.views), metric("Studio watch time · hours", studio.watchTimeHours), metric("Studio net subscribers · 28 days", studio.netSubscribers), metric("Studio monthly audience", studio.monthlyAudience)] : []),
        ],
        charts: [
          seriesChart("channel-audience", "Channel audience", [
            point("Subscribers", channel.subscribers),
            point("Videos", channel.videos),
            point("Total views", channel.views, { format: "compact" }),
          ], { layout: "h-bars", note: "Current recorded channel totals from the public YouTube channel page." }),
          ...studioCharts,
        ],
        details: [
          { label: "Handle", value: channel.handle || "—" },
          { label: "Joined", value: channel.joinedAt || "—" },
          { label: "Country", value: channel.country || "—" },
          { label: "Description", value: channel.description || "—" },
          ...(studio ? [
            { label: "Studio period", value: `${studio.period} (${studio.periodFrom} – ${studio.periodTo})` },
            { label: "Studio views / watch time", value: `${formatNumber(studio.views)} views · ${studio.watchTimeHours} watch hours · ${formatNumber(studio.views48Hours)} 48h views` },
            { label: "Studio top content", value: (studio.topContent || []).map((item) => `${item.title} (${formatNumber(item.views)})`).join(" · ") || "—" },
            { label: "Studio traffic sources", value: (studio.trafficSources || []).map((item) => `${item.source} ${item.percent}%`).join(" · ") || "Not enough data" },
          ] : []),
        ],
        datasetId: "youtube-videos",
      });
    }
    for (const video of videos) {
      const channel = channelById.get(video.channelId);
      const stats = channelStats.get(video.channelId) || { avg: 0, top: 0 };
      const views = n(video.views);
      items.push({
        id: `video:${video.id}`,
        label: video.title || `Video ${video.id}`,
        sublabel: `${video.channelName || channel?.name || "YouTube"} · ${formatNumber(views)} views · ${video.publishedText || "—"}`,
        kind: "Video",
        searchText: [video.title, video.channelName, video.publishedText, video.tab].join(" "),
        url: video.url,
        metrics: [
          metric("Views", views, "compact"),
          metric("Channel subscribers", channel?.subscribers),
          metric("Channel avg views per video", stats.avg),
        ],
        charts: [
          seriesChart("video-views-context", "Video views context", [
            point("This video", views, { format: "compact" }),
            point("Channel average per video", stats.avg, { format: "compact" }),
            point("Top video on channel", stats.top, { format: "compact" }),
            point("Channel subscribers", channel?.subscribers),
          ], { layout: "h-bars", note: "Current recorded views compared with the channel average and top listed video. YouTube does not expose a public per-video historical series." }),
        ],
        details: [
          { label: "Channel", value: video.channelName || "—" },
          { label: "Tab", value: video.tab || "—" },
          { label: "Published (recorded relative text)", value: video.publishedText || "—" },
          { label: "Video id", value: video.id || "—" },
        ],
        datasetId: "youtube-videos",
      });
    }
    const tabGroups = new Map();
    for (const video of videos) {
      const tab = video.tab || "videos";
      if (!tabGroups.has(tab)) tabGroups.set(tab, []);
      tabGroups.get(tab).push(`video:${video.id}`);
    }
    const charts = [
      seriesChart("subscribers-by-channel", "Subscribers by channel", [...channels].sort((a, b) => n(b.subscribers) - n(a.subscribers)).map((channel) => point(channel.name, channel.subscribers, {
        itemId: `channel:${channel.id}`,
        detail: `${formatNumber(channel.subscribers)} subscribers — click to open this channel`,
      })), { layout: "h-bars" }),
      seriesChart("views-by-channel", "Total views by channel", [...channels].sort((a, b) => n(b.views) - n(a.views)).map((channel) => point(channel.name, channel.views, {
        format: "compact",
        itemId: `channel:${channel.id}`,
        detail: `${formatCompact(channel.views)} views — click to open this channel`,
      })), { layout: "h-bars", format: "compact" }),
      seriesChart("videos-by-channel", "Videos by channel", [...channels].sort((a, b) => n(b.videos) - n(a.videos)).map((channel) => point(channel.name, channel.videos, {
        itemId: `channel:${channel.id}`,
        detail: `${formatNumber(channel.videos)} videos — click to open this channel`,
      })), { layout: "h-bars" }),
      seriesChart("top-videos", "Top videos by views", [...videos].sort((a, b) => n(b.views) - n(a.views)).slice(0, 25).map((video) => point(video.title, video.views, {
        shortLabel: shortText(video.title, 42),
        format: "compact",
        itemId: `video:${video.id}`,
        detail: `${formatNumber(video.views)} views · ${video.channelName || ""} — click to open this video`,
      })), { layout: "h-bars", format: "compact" }),
      seriesChart("views-by-tab", "Views by YouTube tab", [...tabGroups.entries()].map(([tab, ids]) => point(tab, sum(videos.filter((video) => (video.tab || "videos") === tab), "views"), {
        format: "compact",
        detail: `${formatNumber(ids.length)} videos in the ${tab} tab`,
        drill: { title: `YouTube ${tab} videos`, itemIds: ids },
      })), { layout: "h-bars", format: "compact" }),
      ...(channels.some((channel) => channel.studio) ? [
        seriesChart("studio-views", "Studio views · last 28 days", channels.filter((channel) => channel.studio).sort((a, b) => n(b.studio.views) - n(a.studio.views)).map((channel) => point(channel.name, channel.studio.views, {
          itemId: `channel:${channel.id}`,
          detail: `${formatNumber(channel.studio.views)} views · ${channel.studio.watchTimeHours} watch hours · ${channel.studio.monthlyAudience} monthly audience — click to open this channel`,
        })), { layout: "h-bars", description: "Owner-signed-in YouTube Studio channel insights for the last 28 days (29 Nov – 26 Dec 2026)." }),
        seriesChart("studio-watch-time", "Studio watch time (hours) · last 28 days", channels.filter((channel) => channel.studio).sort((a, b) => n(b.studio.watchTimeHours) - n(a.studio.watchTimeHours)).map((channel) => point(channel.name, channel.studio.watchTimeHours, {
          format: (value) => `${Math.round(value * 10) / 10} h`,
          itemId: `channel:${channel.id}`,
          detail: `${channel.studio.watchTimeHours} watch hours · ${formatNumber(channel.studio.views)} views`,
        })), { layout: "h-bars" }),
        seriesChart("studio-monthly-audience", "Studio monthly audience", channels.filter((channel) => channel.studio).sort((a, b) => n(b.studio.monthlyAudience) - n(a.studio.monthlyAudience)).map((channel) => point(channel.name, channel.studio.monthlyAudience, {
          itemId: `channel:${channel.id}`,
          detail: `${formatNumber(channel.studio.monthlyAudience)} monthly audience · ${channel.studio.netSubscribers} net subscribers`,
        })), { layout: "h-bars" }),
      ] : []),
    ];
    const studioChannels = channels.filter((channel) => channel.studio);
    return {
      id: "youtube",
      category: "community",
      label: isBevry ? "YouTube · Bevry channels" : "YouTube · Channels",
      kicker: "Video platform",
      description: isBevry ? "Bevry channels, subscribers, videos, and per-video views." : "All channels, subscribers, videos, and per-video views.",
      sourceUrl: isBevry ? "https://www.youtube.com/@bevry-study-group" : "https://www.youtube.com/user/balupton",
      datasetId: "youtube-videos",
      itemNoun: "channels and videos",
      itemKinds: [
        { id: "all", label: "All" },
        { id: "Channel", label: `Channels (${formatNumber(channels.length)})` },
        { id: "Video", label: `Videos (${formatNumber(videos.length)})` },
      ],
      metrics: [
        metric("Channels", channels.length),
        metric("Subscribers", sum(channels, "subscribers")),
        metric("Videos", sum(channels, "videos")),
        metric("Total views", sum(channels, "views"), "compact"),
        metric("Videos listed with stats", videos.length),
        ...(studioChannels.length ? [
          metric("Studio views · 28 days", sum(studioChannels, (channel) => channel.studio.views)),
          metric("Studio watch time · hours", Math.round(sum(studioChannels, (channel) => channel.studio.watchTimeHours) * 10) / 10),
          metric("Studio net subscribers · 28 days", sum(studioChannels, (channel) => channel.studio.netSubscribers)),
          metric("Studio monthly audience", sum(studioChannels, (channel) => channel.studio.monthlyAudience)),
        ] : []),
      ],
      charts,
      items,
    };
  }

  function buildTwitchEcosystem(snapshot) {
    const data = snapshot.social?.twitch;
    if (!data) return null;
    const followers = n(data.followers);
    const item = {
      id: "twitch-balupton",
      label: data.name || data.login || "balupton",
      sublabel: `${formatNumber(followers)} followers · on Twitch since ${monthLabel(data.createdAt) || "—"}`,
      kind: "Channel",
      searchText: [data.login, data.name, data.description].join(" "),
      url: data.url || "https://www.twitch.tv/balupton/about",
      metrics: [metric("Followers", followers), metric("Created", monthLabel(data.createdAt) || "—")],
      charts: [
        seriesChart("twitch-followers", "Current followers", [point("Followers", followers)], { layout: "h-bars", note: "Twitch exposes no public historical follower series; this is the recorded current follower total." }),
      ],
      details: [
        { label: "Login", value: data.login || "—" },
        { label: "Description", value: data.description || "—" },
        { label: "On Twitch since", value: String(data.createdAt || "").slice(0, 10) || "—" },
      ],
      datasetId: "platform-audience",
    };
    return {
      id: "twitch",
      category: "community",
      label: "Twitch · Livestreams",
      kicker: "Livestream platform",
      description: "Current Twitch follower community for balupton.",
      sourceUrl: data.url || "https://www.twitch.tv/balupton/about",
      datasetId: "platform-audience",
      itemNoun: "channel",
      metrics: [metric("Followers", followers), metric("On Twitch since", monthLabel(data.createdAt) || "—")],
      charts: [
        seriesChart("twitch-followers", "Current followers", [point("Followers", followers, { itemId: item.id, detail: `${formatNumber(followers)} followers — click to open this channel` })], { layout: "h-bars", note: "Twitch exposes no public historical follower series." }),
      ],
      items: [item],
    };
  }

  function buildMediumEcosystem(snapshot) {
    const data = snapshot.social?.medium;
    if (!data) return null;
    const articles = data.articleStats || [];
    const summary = data.statsSummary || {};
    const avgViews = n(summary.averageViewsPerArticle) || average(articles, "views");
    const topViews = Math.max(0, ...articles.map((article) => n(article.views)));
    const idOf = (article) => String(article.id || article.uniqueSlug || article.url);
    const items = articles.map((article) => {
      const views = n(article.views);
      const reads = n(article.reads);
      const readRate = views ? (reads / views) * 100 : 0;
      return {
        id: idOf(article),
        label: article.title || article.uniqueSlug || "Medium story",
        sublabel: `${formatNumber(views)} views · ${formatNumber(reads)} reads · ${String(article.publishedAt || "").slice(0, 10)}`,
        kind: "Story",
        searchText: [article.title, article.uniqueSlug, article.publishedAt, article.visibility].join(" "),
        url: article.url,
        metrics: [
          metric("Views", views),
          metric("Reads", reads),
          metric("Read rate", readRate, "percent"),
          metric("Reading time", article.readingTimeMinutes, "minutes"),
        ],
        charts: [
          seriesChart("story-engagement", "Story engagement", [point("Views", views), point("Reads", reads)], { layout: "h-bars", note: "Owner-verified lifetime views and reads from Medium creator stats." }),
          seriesChart("views-context", "Views context", [point("This story", views), point("Average story", avgViews), point("Top story", topViews)], { layout: "h-bars" }),
        ],
        details: [
          { label: "Published", value: String(article.publishedAt || "").slice(0, 10) || "—" },
          { label: "Visibility", value: article.visibility || "—" },
          { label: "Reading time", value: article.readingTimeMinutes != null ? `${formatNumber(article.readingTimeMinutes)} min` : "—" },
          { label: "Read rate", value: `${readRate.toFixed(1)}%` },
        ],
        datasetId: "medium-articles",
      };
    });
    const storiesByYear = new Map();
    const viewsByYear = new Map();
    for (const article of articles) {
      const year = yearOf(article.publishedAt);
      if (!year) continue;
      if (!storiesByYear.has(year)) storiesByYear.set(year, []);
      storiesByYear.get(year).push(idOf(article));
      viewsByYear.set(year, (viewsByYear.get(year) || 0) + n(article.views));
    }
    const years = [...new Set([...storiesByYear.keys(), ...viewsByYear.keys()])].sort();
    return {
      id: "medium",
      category: "community",
      label: "Medium · Writing & audience",
      kicker: "Writing platform",
      description: "Owner-verified Medium followers, email subscribers, story views, reads, and export summary.",
      sourceUrl: data.url || "https://medium.com/@balupton",
      datasetId: "medium-articles",
      itemNoun: "stories",
      metrics: [
        metric("Followers", data.followers),
        metric("Email subscribers", data.emailSubscribers),
        metric("Stories with stats", summary.articleCount ?? articles.length),
        metric("Total story views", summary.totalViews, "compact"),
        metric("Total story reads", summary.totalReads, "compact"),
        metric("Avg views per story", summary.averageViewsPerArticle),
        metric("Latest month", (summary.latestMonth || {}).month || "—"),
      ],
      charts: [
        seriesChart("views-by-story", "Views by story", [...articles].sort((a, b) => n(b.views) - n(a.views)).slice(0, 25).map((article) => point(article.title || "Story", article.views, {
          shortLabel: shortText(article.title || "Story", 36),
          itemId: idOf(article),
          detail: `${formatNumber(article.views)} views · ${formatNumber(article.reads)} reads — click to open this story`,
        })), { layout: "h-bars", description: "Top 25 stories by lifetime views. Search the list below for every story." }),
        seriesChart("reads-by-story", "Reads by story", [...articles].sort((a, b) => n(b.reads) - n(a.reads)).slice(0, 25).map((article) => point(article.title || "Story", article.reads, {
          shortLabel: shortText(article.title || "Story", 36),
          itemId: idOf(article),
          detail: `${formatNumber(article.reads)} reads — click to open this story`,
        })), { layout: "h-bars" }),
        seriesChart("stories-by-year", "Stories published per year", years.map((year) => point(year, (storiesByYear.get(year) || []).length, {
          detail: `${formatNumber((storiesByYear.get(year) || []).length)} stories published in ${year}`,
          drill: { title: `Medium stories published in ${year}`, itemIds: storiesByYear.get(year) || [] },
        })), { description: "Click a year bar to list the stories published that year." }),
        seriesChart("views-by-publish-year", "Views by publish year", years.map((year) => point(year, viewsByYear.get(year) || 0, {
          format: "compact",
          detail: `${formatNumber(viewsByYear.get(year) || 0)} lifetime views from stories published in ${year}`,
          drill: { title: `Medium stories published in ${year}`, itemIds: storiesByYear.get(year) || [] },
        })), { format: "compact" }),
      ],
      items,
    };
  }

  function buildBlueskyEcosystem(snapshot) {
    const data = snapshot.social?.bluesky;
    if (!data) return null;
    const posts = data.postsList || [];
    const engagementOf = (post) => n(post.likeCount) + n(post.replyCount) + n(post.repostCount) + n(post.quoteCount);
    const idOf = (post) => String(post.id || post.uri || post.url);
    const items = posts.map((post) => {
      const total = engagementOf(post);
      return {
        id: idOf(post),
        label: shortText(post.text || "Bluesky post", 90),
        sublabel: `${String(post.createdAt || "").slice(0, 10)} · ${formatNumber(total)} engagements`,
        kind: "Post",
        searchText: [post.text, post.createdAt].join(" "),
        url: post.url,
        metrics: [
          metric("Likes", post.likeCount),
          metric("Replies", post.replyCount),
          metric("Reposts", post.repostCount),
          metric("Quotes", post.quoteCount),
          metric("Total engagements", total),
        ],
        charts: [
          seriesChart("post-engagement", "Post engagement", [
            point("Likes", post.likeCount),
            point("Replies", post.replyCount),
            point("Reposts", post.repostCount),
            point("Quotes", post.quoteCount),
            point("Total", total),
          ], { layout: "h-bars", note: "Engagement recorded on the public Bluesky author feed." }),
        ],
        details: [
          { label: "Created", value: String(post.createdAt || "").replace("T", " ").slice(0, 19) },
          { label: "Text", value: post.text || "—" },
        ],
        datasetId: "bluesky-posts",
      };
    });
    const byMonth = new Map();
    for (const post of posts) {
      const month = String(post.createdAt || "").slice(0, 7);
      if (!month) continue;
      if (!byMonth.has(month)) byMonth.set(month, []);
      byMonth.get(month).push(idOf(post));
    }
    const charts = [
      seriesChart("engagement-by-post", "Engagements by post", [...posts].sort((a, b) => engagementOf(b) - engagementOf(a)).slice(0, 25).map((post) => point(shortText(post.text || "Post", 46), engagementOf(post), {
        shortLabel: shortText(post.text || "Post", 30),
        itemId: idOf(post),
        detail: `${formatNumber(engagementOf(post))} engagements · ${String(post.createdAt || "").slice(0, 10)} — click to open this post`,
      })), { layout: "h-bars" }),
      seriesChart("posts-by-month", "Posts per month", [...byMonth.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([month, ids]) => point(month, ids.length, {
        detail: `${formatNumber(ids.length)} post${ids.length === 1 ? "" : "s"} in ${month}`,
        drill: { title: `Bluesky posts in ${month}`, itemIds: ids },
      })), { description: "Click a month bar to list the posts from that month." }),
    ];
    return {
      id: "bluesky",
      category: "community",
      label: "Bluesky · Conversation",
      kicker: "Social platform",
      description: "Followers, posts, and engagement for @balupton.bsky.social from the public AT Protocol API.",
      sourceUrl: data.url || "https://bsky.app/profile/balupton.bsky.social",
      datasetId: "bluesky-posts",
      itemNoun: "posts",
      metrics: [
        metric("Followers", data.followers),
        metric("Following", data.follows),
        metric("Posts", data.posts),
        metric("Total engagements", data.engagement?.total),
        metric("Avg engagements per post", data.engagement?.averagePerPost),
      ],
      charts,
      items,
    };
  }

  function buildInaturalistEcosystem(snapshot) {
    const data = snapshot.social?.inaturalist;
    if (!data) return null;
    const observations = data.observationsList || [];
    const idOf = (observation) => String(observation.id);
    const labelOf = (observation) => observation.commonName || observation.speciesGuess || observation.taxonName || `Observation ${observation.id}`;
    const items = observations.map((observation) => ({
      id: idOf(observation),
      label: labelOf(observation),
      sublabel: `${observation.observedOn || "—"} · ${observation.taxonName || observation.iconicTaxon || "—"} · ${formatNumber(observation.photos)} photos`,
      kind: "Observation",
      searchText: [observation.speciesGuess, observation.taxonName, observation.commonName, observation.iconicTaxon, observation.placeGuess, observation.observedOn, observation.qualityGrade].join(" "),
      url: observation.url,
      metrics: [
        metric("Photos", observation.photos),
        metric("Faves", observation.faves),
        metric("Comments", observation.comments),
        metric("Engagements", n(observation.faves) + n(observation.comments)),
      ],
      charts: [
        seriesChart("observation-engagement", "Observation record", [
          point("Photos", observation.photos),
          point("Faves", observation.faves),
          point("Comments", observation.comments),
        ], { layout: "h-bars", note: "Recorded photos, faves, and comments for this observation. iNaturalist exposes no per-observation historical series." }),
      ],
      details: [
        { label: "Observed", value: observation.observedOn || "—" },
        { label: "Taxon", value: observation.taxonName || "—" },
        { label: "Common name", value: observation.commonName || "—" },
        { label: "Iconic taxon", value: observation.iconicTaxon || "—" },
        { label: "Place", value: observation.placeGuess || "—" },
        { label: "Quality grade", value: observation.qualityGrade || "—" },
      ],
      datasetId: "inaturalist-observations",
    }));
    const yearGroups = new Map();
    const photosByYearMap = new Map();
    const byTaxon = new Map();
    const bySpecies = new Map();
    for (const observation of observations) {
      const id = idOf(observation);
      const year = yearOf(observation.observedOn);
      if (year) {
        if (!yearGroups.has(year)) yearGroups.set(year, []);
        yearGroups.get(year).push(id);
        photosByYearMap.set(year, (photosByYearMap.get(year) || 0) + n(observation.photos));
      }
      if (observation.iconicTaxon) {
        if (!byTaxon.has(observation.iconicTaxon)) byTaxon.set(observation.iconicTaxon, []);
        byTaxon.get(observation.iconicTaxon).push(id);
      }
      const species = observation.taxonName || observation.speciesGuess;
      if (species) {
        if (!bySpecies.has(species)) bySpecies.set(species, []);
        bySpecies.get(species).push(id);
      }
    }
    const charts = [
      seriesChart("observations-by-year", "Observations per year", [...yearGroups.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([year, ids]) => point(year, ids.length, {
        detail: `${formatNumber(ids.length)} observations in ${year}`,
        drill: { title: `iNaturalist observations in ${year}`, itemIds: ids },
      })), { description: "Click a year bar to list the observations from that year." }),
      seriesChart("photos-by-year", "Photos per year", [...photosByYearMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([year, photos]) => point(year, photos, {
        format: "compact",
        detail: `${formatNumber(photos)} photos across observations in ${year}`,
        drill: { title: `iNaturalist observations in ${year}`, itemIds: yearGroups.get(year) || [] },
      })), { format: "compact" }),
      seriesChart("observations-by-taxon", "Observations by iconic taxon", [...byTaxon.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 15).map(([taxon, ids]) => point(taxon, ids.length, {
        detail: `${formatNumber(ids.length)} observations classified as ${taxon}`,
        drill: { title: `${taxon} observations`, itemIds: ids },
      })), { layout: "h-bars" }),
      seriesChart("top-species", "Most observed species", [...bySpecies.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 20).map(([species, ids]) => point(species, ids.length, {
        detail: `${formatNumber(ids.length)} observations of ${species}`,
        drill: { title: `${species} observations`, itemIds: ids },
      })), { layout: "h-bars" }),
    ];
    return {
      id: "inaturalist",
      category: "community",
      label: "iNaturalist · Field observations",
      kicker: "Field observations",
      description: "Observations, species, photos, faves, and comments from iNaturalist/balupton.",
      sourceUrl: data.url || "https://www.inaturalist.org/people/balupton",
      datasetId: "inaturalist-observations",
      itemNoun: "observations",
      metrics: [
        metric("Observations", data.observations),
        metric("Species", data.species),
        metric("Identifications", data.identifications),
        metric("Photos", data.engagement?.photos, "compact"),
        metric("Faves", data.engagement?.faves),
        metric("Comments", data.engagement?.comments),
        metric("Species in listed observations", data.speciesObservedListed),
      ],
      charts,
      items,
    };
  }

  function buildCratesEcosystem(snapshot, isBevry) {
    const data = snapshot.crates;
    if (!data) return null;
    const allPackages = data.packages || [];
    const filtered = isBevry ? allPackages.filter((pkg) => /github\.com\/(bevry|bevry-vibes)\//i.test(pkg.repository || "")) : allPackages;
    const packages = filtered.length ? filtered : allPackages;
    const totalDownloads = sum(packages, "downloads");
    const recentDownloads = sum(packages, "recentDownloads");
    const items = packages.map((pkg) => ({
      id: pkg.name,
      label: pkg.name,
      sublabel: `${formatNumber(pkg.downloads)} downloads · ${formatNumber(pkg.recentDownloads)} in 90d · ${formatNumber(pkg.versions)} versions`,
      kind: "Crate",
      searchText: [pkg.name, pkg.description, pkg.repository].join(" "),
      url: pkg.url,
      metrics: [
        metric("All-time downloads", pkg.downloads),
        metric("Last 90-day downloads", pkg.recentDownloads),
        metric("Versions", pkg.versions),
      ],
      charts: [
        seriesChart("crate-downloads", "Recorded crate downloads", [
          point("All-time downloads", pkg.downloads),
          point("Last 90-day downloads", pkg.recentDownloads),
          point("Versions", pkg.versions),
        ], { layout: "h-bars", note: "Current recorded totals from crates.io. A per-crate historical series is not exposed by the public API." }),
      ],
      details: [
        { label: "Created", value: String(pkg.createdAt || "").slice(0, 10) || "—" },
        { label: "Updated", value: String(pkg.updatedAt || "").slice(0, 10) || "—" },
        { label: "Repository", value: pkg.repository || "—" },
        { label: "Description", value: pkg.description || "—" },
      ],
      datasetId: "crates",
    }));
    const charts = [
      seriesChart("downloads-by-crate", "Downloads by crate", [...packages].sort((a, b) => n(b.downloads) - n(a.downloads)).map((pkg) => point(pkg.name, pkg.downloads, {
        itemId: pkg.name,
        detail: `${formatNumber(pkg.downloads)} downloads — click to open this crate`,
      })), { layout: "h-bars" }),
      seriesChart("recent-by-crate", "Last 90-day downloads by crate", [...packages].sort((a, b) => n(b.recentDownloads) - n(a.recentDownloads)).map((pkg) => point(pkg.name, pkg.recentDownloads, {
        itemId: pkg.name,
        detail: `${formatNumber(pkg.recentDownloads)} downloads in the last 90 days — click to open this crate`,
      })), { layout: "h-bars" }),
      seriesChart("crate-downloads-by-year", "Crate downloads by year", (data.series?.allTimeDownloads || []).map((row) => point(row.year, row.downloads ?? row.added, {
        detail: `${formatNumber(row.downloads ?? row.added)} downloads in ${row.year}`,
      }))),
    ];
    return {
      id: "crates",
      category: "software",
      label: isBevry ? "Rust crates · Bevry" : "Rust crates · crates.io",
      kicker: "Rust ecosystem",
      description: "Rust crates, versions, and recorded downloads from crates.io.",
      sourceUrl: data.source?.url || "https://crates.io",
      datasetId: "crates",
      itemNoun: "crates",
      metrics: [
        metric("Crates", packages.length),
        metric("All-time downloads", totalDownloads),
        metric("Last 90-day downloads", recentDownloads),
        metric("Versions", sum(packages, "versions")),
      ],
      charts,
      items,
    };
  }

  function buildSponsorSourceEcosystem(snapshot, sourceId, isBevry) {
    const data = snapshot.sponsors?.[sourceId];
    if (!data) return null;
    const isGithub = sourceId === "github";
    const publicSponsors = (data.sponsors || []).filter((sponsor) => sponsor.privacy === "PUBLIC");
    const idOf = (sponsor) => `sponsor:${sponsor.login || sponsor.name || "sponsor"}`;
    const items = publicSponsors.map((sponsor) => {
      const monthly = n(sponsor.monthlyCents);
      const oneTime = n(sponsor.oneTimeCents);
      const total = n(sponsor.totalCents);
      const label = sponsor.name || sponsor.login || "Sponsor";
      const url = isGithub ? `https://github.com/${sponsor.login || ""}` : `https://opencollective.com/${sponsor.login || ""}`;
      return {
        id: idOf(sponsor),
        label,
        sublabel: `${sponsor.active ? "Active" : "Past sponsor"} · ${formatCurrencyCents(total)} total`,
        kind: "Sponsor",
        searchText: [sponsor.login, sponsor.name, sponsor.startedAt, sponsor.endedAt].join(" "),
        url,
        metrics: [
          metric("Monthly", sponsor.monthlyCents, "currencyCents"),
          metric("One-time", sponsor.oneTimeCents, "currencyCents"),
          metric("Total recorded", sponsor.totalCents, "currencyCents"),
        ],
        charts: [
          seriesChart("sponsor-contributions", "Sponsorship record", [
            point("Monthly", monthly, { format: "currencyCents" }),
            point("One-time", oneTime, { format: "currencyCents" }),
            point("Total recorded", total, { format: "currencyCents" }),
          ], { layout: "h-bars", note: "Public sponsorship record; private and unknown sponsors count only in aggregate totals and are never listed." }),
        ],
        details: [
          { label: "Active", value: sponsor.active ? "yes" : "no" },
          { label: "Started", value: String(sponsor.startedAt || "").slice(0, 10) || "—" },
          { label: "Ended", value: String(sponsor.endedAt || "").slice(0, 10) || "—" },
          { label: "Privacy", value: sponsor.privacy || "PUBLIC" },
          { label: "Login", value: sponsor.login || "—" },
        ],
        datasetId: "sponsors-public",
      };
    });
    const publicWithIds = publicSponsors.map((sponsor) => ({ ...sponsor, __itemId: idOf(sponsor) }));
    const drillIds = (year) => {
      const start = `${year}-01-01`;
      const end = `${year}-12-31`;
      return publicWithIds.filter((sponsor) => {
        const started = String(sponsor.startedAt || "").slice(0, 10);
        const ended = sponsor.endedAt ? String(sponsor.endedAt).slice(0, 10) : "";
        if (!started || started > end) return false;
        if (ended && ended < start) return false;
        return true;
      }).map((sponsor) => sponsor.__itemId);
    };
    const series = data.series || {};
    const metrics = data.metrics || {};
    const nameLabel = isGithub ? "GitHub Sponsors" : "Open Collective";
    const charts = [
      seriesChart("active-sponsors-by-year", "Active sponsors by year", (series.activeSponsors || []).map((row) => point(row.year, row.count, {
        detail: `${formatNumber(row.count)} active sponsors in ${row.year} (public + private)`,
        drill: { title: `${nameLabel} public sponsors active in ${row.year}`, itemIds: drillIds(row.year) },
      })), { description: "Click a year bar to list the public sponsors active in that year. Private sponsors remain counted only in totals." }),
      seriesChart("monthly-sponsorship-by-year", "Monthly sponsorship by year", (series.monthlySponsorship || []).map((row) => point(row.year, row.cents, {
        format: "currencyCents",
        detail: `${formatCurrencyCents(row.cents)} per month in ${row.year}`,
        drill: { title: `${nameLabel} public sponsors active in ${row.year}`, itemIds: drillIds(row.year) },
      })), { format: "currencyCents" }),
      seriesChart("total-sponsorship-by-year", "Total sponsorship by year", (series.totalSponsorship || []).map((row) => point(row.year, row.cents, {
        format: "currencyCents",
        detail: `${formatCurrencyCents(row.cents)} cumulative in ${row.year}`,
        drill: { title: `${nameLabel} public sponsors active in ${row.year}`, itemIds: drillIds(row.year) },
      })), { format: "currencyCents", layout: "line" }),
      seriesChart("top-sponsors", "Top public sponsors by total recorded", [...publicSponsors].sort((a, b) => n(b.totalCents) - n(a.totalCents)).slice(0, 25).map((sponsor) => point(sponsor.name || sponsor.login, sponsor.totalCents, {
        format: "currencyCents",
        itemId: idOf(sponsor),
        detail: `${formatCurrencyCents(sponsor.totalCents)} total — click to open this sponsor`,
      })), { layout: "h-bars", format: "currencyCents" }),
    ];
    return {
      id: `sponsors-${sourceId}`,
      category: "misc",
      label: `${nameLabel} · Sponsors`,
      kicker: "Funding platform",
      description: isGithub ? "Public GitHub Sponsors, with private sponsors counted only in aggregate totals." : "Open Collective public sponsors and revenue series for Bevry.",
      sourceUrl: isGithub ? "https://github.com/sponsors/balupton" : "https://opencollective.com/bevry",
      datasetId: "sponsors-public",
      itemNoun: "public sponsors",
      metrics: [
        metric("Active sponsors", metrics.activeSponsors),
        metric("Monthly sponsorship", metrics.monthlySponsorshipCents, "currencyCents"),
        metric("Total sponsorship", metrics.totalSponsorshipCents, "currencyCents"),
        metric("Public sponsors listed", publicSponsors.length),
        metric("Total sponsors incl. private/unknown", metrics.totalSponsors),
        ...(isGithub ? [metric("Private sponsors (not listed)", metrics.privateSponsorsCount), metric("Unknown privacy (not listed)", metrics.unknownPrivacySponsorsCount)] : []),
      ],
      charts,
      items,
    };
  }

  function buildFundingEcosystem(snapshot) {
    const sourcesMap = snapshot.sponsorSources;
    if (!sourcesMap) return null;
    const sources = Object.entries(sourcesMap).map(([id, source]) => ({ ...source, id }));
    const statusCounts = new Map();
    for (const source of sources) {
      const status = source.status || "unknown";
      if (!statusCounts.has(status)) statusCounts.set(status, []);
      statusCounts.get(status).push(`funding:${source.id}`);
    }
    const items = sources.map((source) => {
      const id = `funding:${source.id}`;
      const numericPoints = [];
      if (source.monthlySponsorshipCents != null) numericPoints.push(point("Monthly sponsorship", source.monthlySponsorshipCents, { format: "currencyCents" }));
      if (source.annualSponsorshipCents != null) numericPoints.push(point("Annual sponsorship", source.annualSponsorshipCents, { format: "currencyCents" }));
      if (source.patrons != null) numericPoints.push(point("Patrons", source.patrons));
      if (source.receiving?.amount != null) {
        const currency = source.receiving.currency || "USD";
        numericPoints.push(point(`Receiving (${currency})`, source.receiving.amount, { format: (value) => formatCurrencyAmount(value, currency) }));
      }
      const ownerHistory = source.ownerHistory || null;
      if (ownerHistory) {
        numericPoints.push(
          point("All-time received", ownerHistory.metrics?.totalReceivedUsdCents || 0, { format: "currencyCents" }),
          point("Payouts", ownerHistory.metrics?.payoutTotalUsdCents || 0, { format: "currencyCents" }),
          point("Current balance", ownerHistory.metrics?.currentBalanceUsdCents || 0, { format: "currencyCents" }),
        );
      }
      const historyCharts = ownerHistory?.series?.byYear?.length ? [
        seriesChart("thanksdev-income-by-year", "ThanksDev income by year (USD)", ownerHistory.series.byYear.map((row) => point(row.year, row.amountUsdCents, {
          format: (value) => formatCurrencyCents(value),
          detail: `${formatCurrencyCents(row.amountUsdCents)} from ${formatNumber(row.transactions)} transactions in ${row.year}`,
        })), { format: (value) => formatCurrencyCents(value), description: "Owner-authenticated thanks.dev dashboard history for gh/bevry only; non-owned accounts excluded." }),
        seriesChart("thanksdev-payouts-by-year", "ThanksDev payouts by year (USD)", ownerHistory.series.byYear.filter((row) => row.payouts > 0).map((row) => point(row.year, row.payoutUsdCents, {
          format: (value) => formatCurrencyCents(value),
          detail: `${formatCurrencyCents(row.payoutUsdCents)} across ${formatNumber(row.payouts)} payouts in ${row.year}`,
        })), { format: (value) => formatCurrencyCents(value), description: "ThanksDev dashboard payout history for gh/bevry only." }),
      ] : [];
      return {
        id,
        label: source.label || source.id,
        sublabel: `${source.category || "funding"} · ${source.status || "unknown"}`,
        kind: "Funding option",
        searchText: [source.label, source.account, source.category, source.status, source.kind, source.note].join(" "),
        url: source.url,
        metrics: [
          metric("Status", source.status || "—"),
          metric("Account", source.account || "—"),
          ...(source.monthlySponsorshipCents != null ? [metric("Monthly sponsorship", source.monthlySponsorshipCents, "currencyCents")] : []),
          ...(source.patrons != null ? [metric("Patrons", source.patrons)] : []),
          ...(ownerHistory ? [
            metric("All-time received", ownerHistory.metrics?.totalReceivedUsdCents || 0, "currencyCents"),
            metric("Payouts", ownerHistory.metrics?.payoutTotalUsdCents || 0, "currencyCents"),
            metric("Current balance", ownerHistory.metrics?.currentBalanceUsdCents || 0, "currencyCents"),
          ] : []),
        ],
        charts: [
          ...(numericPoints.length ? [seriesChart("funding-metrics", "Recorded funding metrics", numericPoints, { layout: "h-bars", note: "Recorded values from the public funding source and owner-authenticated history." })] : []),
          ...historyCharts,
        ],
        details: [
          { label: "Category", value: source.category || "—" },
          { label: "Kind", value: source.kind || "—" },
          { label: "History", value: source.history ? "available" : "—" },
          ...(ownerHistory ? [
            { label: "History period", value: `${String(ownerHistory.metrics?.firstTransactionAt || "").slice(0, 10)} to ${String(ownerHistory.metrics?.lastTransactionAt || "").slice(0, 10)}` },
            { label: "History transactions", value: `${formatNumber(ownerHistory.metrics?.transactions || 0)} from ${formatNumber(ownerHistory.metrics?.donors || 0)} donors` },
            { label: "History payouts", value: `${formatNumber(ownerHistory.metrics?.payouts || 0)} totalling ${formatCurrencyCents(ownerHistory.metrics?.payoutTotalUsdCents || 0)}` },
            { label: "Current balance", value: formatCurrencyCents(ownerHistory.metrics?.currentBalanceUsdCents || 0) },
          ] : []),
          { label: "Note", value: source.note || "—" },
        ],
        datasetId: ownerHistory ? "thanksdev-history" : "funding-options",
      };
    });
    return {
      id: "funding-options",
      category: "misc",
      label: "Funding options registry",
      kicker: "Funding registry",
      description: "Active funding services and their source availability. Defunct services are recorded on the Discourse funding post instead of being listed as active.",
      sourceUrl: "https://bevry.me/fund",
      datasetId: "funding-options",
      itemNoun: "funding options",
      metrics: [
        metric("Funding options", sources.length),
        metric("Available", sources.filter((source) => source.status === "available").length),
        metric("Requires auth", sources.filter((source) => source.status === "requires-auth").length),
        metric("Not supported", sources.filter((source) => source.status === "not-supported").length),
      ],
      charts: [
        seriesChart("options-by-status", "Funding options by status", [...statusCounts.entries()].map(([status, ids]) => point(status, ids.length, {
          detail: `${formatNumber(ids.length)} funding option${ids.length === 1 ? "" : "s"} marked ${status}`,
          drill: { title: `Funding options with status: ${status}`, itemIds: ids },
        })), { layout: "h-bars", description: "Click a status bar to list those funding options." }),
      ],
      items,
    };
  }

  function buildBillingEcosystem(snapshot, providerId) {
    const data = snapshot.billing?.providers?.[providerId];
    if (!data) return null;
    const metrics = data.metrics || {};
    const currency = metrics.primaryCurrency || "AUD";
    const series = data.series || {};
    const clientsByYear = new Map((series.clientsByYear || []).map((row) => [row.year, row]));
    const primaryByYear = new Map((series.primaryCurrencyByYear || []).map((row) => [row.year, row.amount]));
    const items = [];
    for (const row of series.invoicesByYear || []) {
      const clientRow = clientsByYear.get(row.year) || {};
      const amount = n(primaryByYear.get(row.year) ?? 0);
      const byCurrency = row.byCurrency || {};
      items.push({
        id: `year:${row.year}`,
        label: String(row.year),
        sublabel: `${formatNumber(row.invoices)} invoices · ${formatNumber(clientRow.newClients)} new clients · ${formatCurrencyAmount(amount, currency)} ${currency}`,
        kind: "Year",
        searchText: [row.year, "year", ...Object.keys(byCurrency)].join(" "),
        url: null,
        metrics: [
          metric("Invoices", row.invoices),
          metric("New clients", clientRow.newClients),
          metric("Cumulative clients", clientRow.count),
          metric("Primary currency billed", amount, (value) => formatCurrencyAmount(value, currency)),
        ],
        charts: [
          seriesChart("year-currency", "Billed by currency", Object.entries(byCurrency).map(([code, value]) => point(code, value, { format: (v) => formatCurrencyAmount(v, code) })), { layout: "h-bars", emptyNote: "No invoices recorded in this year.", note: "Amounts remain in their recorded currencies and are never converted or summed across currencies." }),
          seriesChart("year-activity", "Year activity", [
            point("Invoices", row.invoices),
            point("New clients", clientRow.newClients),
            point("Cumulative clients", clientRow.count),
          ], { layout: "h-bars" }),
        ],
        details: [
          { label: "Year", value: row.year },
          { label: "Invoices", value: formatNumber(row.invoices) },
          { label: "New clients", value: formatNumber(clientRow.newClients) },
          { label: "Cumulative clients", value: formatNumber(clientRow.count) },
          { label: "Primary currency billed", value: formatCurrencyAmount(amount, currency) },
          { label: "Billed by currency", value: Object.entries(byCurrency).map(([code, value]) => formatCurrencyAmount(value, code)).join(" · ") || "—" },
        ],
        datasetId: "billing-years",
      });
    }
    for (const [serviceName, service] of Object.entries(data.services || {})) {
      items.push({
        id: `service:${serviceName}`,
        label: serviceName,
        sublabel: `${formatNumber(service.invoices)} invoices · ${Object.entries(service.byCurrency || {}).map(([code, value]) => formatCurrencyAmount(value, code)).join(" · ")}`,
        kind: "Service",
        searchText: [serviceName, "service"].join(" "),
        url: null,
        metrics: [metric("Invoices", service.invoices)],
        charts: [
          seriesChart("service-currency", "Billed by currency", Object.entries(service.byCurrency || {}).map(([code, value]) => point(code, value, { format: (v) => formatCurrencyAmount(v, code) })), { layout: "h-bars", note: "Amounts stay in their recorded currencies." }),
        ],
        details: [
          { label: "Service", value: serviceName },
          { label: "Invoices", value: formatNumber(service.invoices) },
          { label: "By currency", value: Object.entries(service.byCurrency || {}).map(([code, value]) => formatCurrencyAmount(value, code)).join(" · ") || "—" },
        ],
        datasetId: "billing-providers",
      });
    }
    for (const [code, row] of Object.entries(data.byCurrency || {})) {
      const formatCode = (value) => formatCurrencyAmount(value, code);
      items.push({
        id: `currency:${code}`,
        label: code,
        sublabel: `${formatCode(row.total)} all-time · ${formatCode(row.averagePerCareerYear ?? row.averagePerSpanYear)} avg career yr`,
        kind: "Currency",
        searchText: [code, "currency"].join(" "),
        url: null,
        metrics: [
          metric("Total all-time", row.total, formatCode),
          metric("Invoices", row.invoices),
          metric("Avg per career year", row.averagePerCareerYear ?? row.averagePerSpanYear, formatCode),
          metric("Unpaid", row.unpaidTotal || 0, formatCode),
        ],
        charts: [
          seriesChart("currency-averages", "Yearly averages and total", [
            point("All-time total", row.total, { format: formatCode }),
            point("Avg per career year", row.averagePerCareerYear ?? row.averagePerSpanYear, { format: formatCode }),
          ], { layout: "h-bars", note: "Yearly averages cover every career year since 2007, including years with no invoice; all-time totals are not annual income." }),
        ],
        details: [
          { label: "Currency", value: code },
          { label: "Invoices", value: formatNumber(row.invoices) },
          { label: "Career-year avg (since 2007)", value: formatCode(row.averagePerCareerYear ?? row.averagePerSpanYear) },
          { label: "Unpaid", value: formatCode(row.unpaidTotal || 0) },
        ],
        datasetId: "billing-providers",
      });
    }
    const charts = [
      seriesChart("invoices-by-year", "Invoices per year", (series.invoicesByYear || []).map((row) => point(row.year, row.invoices, {
        itemId: `year:${row.year}`,
        detail: `${formatNumber(row.invoices)} invoices in ${row.year} — click to open this year`,
      }))),
      seriesChart("primary-currency-by-year", "Primary currency billed per year", (series.primaryCurrencyByYear || []).map((row) => point(row.year, row.amount, {
        format: (value) => formatCurrencyAmount(value, currency),
        itemId: `year:${row.year}`,
        detail: `${formatCurrencyAmount(row.amount, currency)} in ${row.year} — click to open this year`,
      })), { format: (value) => formatCurrencyAmount(value, currency), description: `Recorded billing in the primary currency (${currency}). Yearly averages divide by every career year since 2007, including years with no invoice; all-time totals are not annual income.` }),
      seriesChart("clients-by-year", "New clients per year", (series.clientsByYear || []).map((row) => point(row.year, row.newClients, {
        itemId: `year:${row.year}`,
        detail: `${formatNumber(row.newClients)} new clients in ${row.year} (${formatNumber(row.count)} cumulative) — click to open this year`,
      }))),
      seriesChart("services-by-invoices", "Services by invoices", Object.entries(data.services || {}).map(([name, service]) => point(name, service.invoices, {
        itemId: `service:${name}`,
        detail: `${formatNumber(service.invoices)} invoices — click to open this service`,
      })), { layout: "h-bars" }),
      seriesChart("currency-totals", "Recorded totals by currency", Object.entries(data.byCurrency || {}).map(([code, row]) => point(code, row.total, {
        format: (value) => formatCurrencyAmount(value, code),
        itemId: `currency:${code}`,
        detail: `${formatCurrencyAmount(row.total, code)} all-time · ${formatNumber(row.invoices)} invoices — click to open this currency`,
      })), { layout: "h-bars" }),
    ];
    return {
      id: `billing-${providerId}`,
      category: "consulting",
      label: `Billing · ${data.label}`,
      kicker: "Consulting & billing (anonymised)",
      description: data.projectScope === "bevry"
        ? "Anonymised billing related to Bevry projects across every career year since 2007 (20 years, including years with no invoice). Client, project, and invoice details stay private."
        : data.projectScope === "non-bevry"
          ? "Anonymised billing related to non-Bevry projects across every career year since 2007 (20 years, including years with no invoice). Client, project, and invoice details stay private."
          : "All anonymised billing (Bevry and non-Bevry projects) across every career year since 2007 (20 years, including years with no invoice). Client, project, and invoice details stay private.",
      sourceUrl: snapshot.billing?.source?.url || "https://github.com/bevry/billing",
      datasetId: "billing-years",
      itemNoun: "years, services, and currencies",
      itemKinds: [
        { id: "all", label: "All" },
        { id: "Year", label: `Years (${(series.invoicesByYear || []).length})` },
        { id: "Service", label: `Services (${Object.keys(data.services || {}).length})` },
        { id: "Currency", label: `Currencies (${Object.keys(data.byCurrency || {}).length})` },
      ],
      metrics: [
        metric(`Avg ${currency} / career year`, metrics.averagePrimaryCurrencyPerCareerYear ?? metrics.averagePrimaryCurrencyPerSpanYear, (value) => formatCurrencyAmount(value, currency)),
        metric("Career years (since 2007)", metrics.careerYears ?? metrics.spanYears),
        metric("Years with invoices", metrics.yearsWithInvoices),
        metric("All-time invoices", metrics.invoices),
        metric("Clients (anonymised)", metrics.clients),
        metric("Avg invoices / career year", metrics.averageInvoicesPerCareerYear ?? metrics.averageInvoicesPerSpanYear),
      ],
      charts,
      items,
    };
  }

  function buildTideliftEcosystem(snapshot) {
    const data = snapshot.tidelift;
    if (!data) return null;
    const metrics = data.metrics || {};
    const packages = data.packages || [];
    const payments = data.receipts?.payments || [];
    const incomeTop = Math.max(0, ...packages.map((pkg) => n(pkg.estimatedMonthlyIncomeCents)));
    const items = [];
    for (const pkg of packages) {
      const income = n(pkg.estimatedMonthlyIncomeCents);
      items.push({
        id: `package:${pkg.name}`,
        label: pkg.name,
        sublabel: `${formatCurrencyCents(income)} estimated monthly income · ${pkg.platform || "npm"}`,
        kind: "Package",
        searchText: [pkg.name, pkg.platform].join(" "),
        url: `https://www.npmjs.com/package/${pkg.name}`,
        metrics: [metric("Estimated monthly income", income, "currencyCents")],
        charts: [
          seriesChart("tidelift-package-income", "Estimated monthly income", [
            point("This package", income, { format: "currencyCents" }),
            point("Funded package average", n(metrics.estimatedMonthlyIncomeCents) / Math.max(packages.length, 1), { format: "currencyCents" }),
            point("Top funded package", incomeTop, { format: "currencyCents" }),
          ], { layout: "h-bars", note: "Historical owner-verified TideLift snapshot; the lifter program is defunct as of December 2026." }),
        ],
        details: [
          { label: "Platform", value: pkg.platform || "—" },
          { label: "Status", value: "TideLift lifter program defunct since December 2026" },
        ],
        datasetId: "tidelift-packages",
      });
    }
    payments.forEach((payment, index) => {
      const amount = n(payment.amountCents);
      items.push({
        id: `payment:${index}`,
        label: payment.date || `Payment ${index + 1}`,
        sublabel: `${formatCurrencyCents(amount)} · ${payment.description || "TideLift payment"}`,
        kind: "Payment",
        searchText: [payment.date, payment.description].join(" "),
        url: "https://tidelift.hyperwallet.com/hw2web/receipts/receiptList.xhtml",
        metrics: [metric("Amount", amount, "currencyCents")],
        charts: [
          seriesChart("tidelift-payment", "Payment amount", [point(payment.date || `Payment ${index + 1}`, amount, { format: "currencyCents" })], { layout: "h-bars", note: "Historical Hyperwallet receipt entry (full history retrieved by setting From to 01/01/2022)." }),
        ],
        details: [
          { label: "Date", value: payment.date || "—" },
          { label: "Description", value: payment.description || "—" },
          { label: "Source", value: "Hyperwallet Transaction History (TideLift)" },
        ],
        datasetId: "tidelift-payments",
      });
    });
    const paymentsByYear = new Map();
    payments.forEach((payment, index) => {
      const year = String(payment.date || "").slice(0, 4);
      if (!year) return;
      if (!paymentsByYear.has(year)) paymentsByYear.set(year, { totalCents: 0, count: 0, itemIds: [] });
      const row = paymentsByYear.get(year);
      row.totalCents += n(payment.amountCents);
      row.count += 1;
      row.itemIds.push(`payment:${index}`);
    });
    const charts = [
      seriesChart("package-income", "Estimated monthly income by package", [...packages].sort((a, b) => n(b.estimatedMonthlyIncomeCents) - n(a.estimatedMonthlyIncomeCents)).map((pkg) => point(pkg.name, pkg.estimatedMonthlyIncomeCents, {
        format: "currencyCents",
        itemId: `package:${pkg.name}`,
        detail: `${formatCurrencyCents(pkg.estimatedMonthlyIncomeCents)} per month — click to open this package`,
      })), { layout: "h-bars", format: "currencyCents" }),
      seriesChart("receipts-by-year", "TideLift payments by year", [...paymentsByYear.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([year, row]) => point(year, row.totalCents, {
        format: "currencyCents",
        detail: `${row.count} payment${row.count === 1 ? "" : "s"} · ${formatCurrencyCents(row.totalCents)} received in ${year} — click to list them`,
        drill: { title: `TideLift payments in ${year}`, itemIds: row.itemIds },
      })), { format: "currencyCents", description: "Full Hyperwallet payment history: 50 TideLift payments totalling $13,200 USD from Dec 2022 to Dec 2026. Click a year bar to list those payments." }),
      seriesChart("recent-payments", "Recent TideLift payments", payments.slice(0, 20).map((payment) => {
        const index = payments.indexOf(payment);
        return point(payment.date || `Payment ${index + 1}`, payment.amountCents, {
          format: "currencyCents",
          itemId: `payment:${index}`,
          detail: `${formatCurrencyCents(payment.amountCents)} — ${payment.description || "payment"} — click to open this payment`,
        });
      }), { layout: "h-bars", format: "currencyCents", description: "Latest 20 payments; search the item list below for all 50." }),
      seriesChart("maintainer-impact", "Maintainer impact (historical snapshot)", Object.entries(metrics.maintainerImpact || {}).map(([key, value]) => point(
        key.replace(/([A-Z])/g, " $1").replace(/^./, (character) => character.toUpperCase()),
        value,
      )), { layout: "h-bars" }),
    ];
    return {
      id: "tidelift",
      category: "misc",
      label: "TideLift · Historical snapshot",
      kicker: "Defunct funding platform",
      description: "Historical owner-verified TideLift lifter income, funded packages, and the full Hyperwallet payment history ($13,200 USD across 50 payments, Dec 2022–Dec 2026). The TideLift lifter program is defunct as of December 2026.",
      sourceUrl: "https://tidelift.hyperwallet.com/hw2web/receipts/receiptList.xhtml",
      datasetId: "tidelift-packages",
      itemNoun: "packages and payments",
      metrics: [
        metric("Status", "Defunct since December 2026"),
        metric("Historical TideLift payments", metrics.historicalPaymentsTotalCents ?? metrics.receiptsVisibleTotalCents, "currencyCents"),
        metric("Payments received", metrics.historicalPaymentCount ?? metrics.visiblePaymentCount),
        metric("Estimated monthly income", metrics.estimatedMonthlyIncomeCents, "currencyCents"),
        metric("Funded packages", metrics.fundedPackages),
        metric("Total liftings", metrics.totalLiftings),
        metric("First payment", metrics.firstPaymentDate || "—"),
        metric("Latest payment", metrics.lastPaymentDate || "—"),
      ],
      charts,
      items,
    };
  }

  function buildStackExchangeEcosystem(snapshot) {
    const data = snapshot.stackexchange;
    if (!data) return null;
    const accounts = data.accounts || [];
    const items = accounts.map((account) => ({
      id: `se:${account.site}:${account.userId}`,
      label: account.site,
      sublabel: `${formatNumber(account.reputation)} reputation · ${formatNumber(account.answers)} answers · ${formatNumber(account.questions)} questions · ${formatNumber(account.badges.total)} badges`,
      kind: "Stack Exchange site",
      searchText: [account.site, account.userId, "stackexchange", "stack overflow"].join(" "),
      url: account.url,
      metrics: [
        metric("Reputation", account.reputation),
        metric("Answers", account.answers),
        metric("Questions", account.questions),
        metric("Badges", account.badges.total),
        metric("Gold badges", account.badges.gold),
        metric("Silver badges", account.badges.silver),
        metric("Bronze badges", account.badges.bronze),
      ],
      charts: [
        seriesChart("account-metrics", "Account metrics", [
          point("Reputation", account.reputation, { format: "compact" }),
          point("Answers", account.answers),
          point("Questions", account.questions),
          point("Badges", account.badges.total),
        ], { layout: "h-bars", note: "Current public Stack Exchange API values for this network account." }),
      ],
      details: [
        { label: "Site", value: account.site },
        { label: "User id", value: String(account.userId) },
        { label: "Account id", value: String(account.accountId) },
        { label: "Created", value: String(account.createdAt || "").slice(0, 10) || "—" },
        { label: "Last access", value: String(account.lastAccessAt || "").slice(0, 10) || "—" },
        { label: "Badges", value: `${account.badges.gold} gold · ${account.badges.silver} silver · ${account.badges.bronze} bronze` },
      ],
      datasetId: "stackexchange",
    }));
    const so = accounts.find((account) => account.site === "Stack Overflow") || accounts[0];
    const charts = [
      seriesChart("reputation-by-site", "Reputation by Stack Exchange site", accounts.slice(0, 25).map((account) => point(account.site, account.reputation, {
        format: "compact",
        itemId: `se:${account.site}:${account.userId}`,
        detail: `${formatNumber(account.reputation)} reputation · ${formatNumber(account.answers)} answers · ${formatNumber(account.questions)} questions — click to open this account`,
      })), { layout: "h-bars", format: "compact", description: "Top 25 network sites by reputation; search the item list for all 58 accounts." }),
      seriesChart("answers-by-site", "Answers by site", [...accounts].sort((a, b) => b.answers - a.answers).slice(0, 25).map((account) => point(account.site, account.answers, {
        itemId: `se:${account.site}:${account.userId}`,
        detail: `${formatNumber(account.answers)} answers · ${formatNumber(account.questions)} questions on ${account.site}`,
      })), { layout: "h-bars" }),
      seriesChart("badges-by-site", "Badges by site", [...accounts].sort((a, b) => b.badges.total - a.badges.total).slice(0, 25).map((account) => point(account.site, account.badges.total, {
        itemId: `se:${account.site}:${account.userId}`,
        detail: `${account.badges.gold} gold · ${account.badges.silver} silver · ${account.badges.bronze} bronze on ${account.site}`,
      })), { layout: "h-bars" }),
    ];
    const m = data.metrics || {};
    return {
      id: "stackexchange",
      category: "community",
      label: "Stack Exchange · Reputation & answers",
      kicker: "Developer Q&A network",
      description: "Stack Overflow and 57 other Stack Exchange network accounts: reputation, answers, questions, badges, and activity from the Stack Exchange API.",
      sourceUrl: data.source?.profileUrl || "https://stackoverflow.com/users/130638/balupton",
      datasetId: "stackexchange",
      itemNoun: "site accounts",
      metrics: [
        metric("Network accounts", m.accounts),
        metric("Active accounts", m.activeAccounts),
        metric("Reputation total", m.reputationTotal, "compact"),
        metric("Stack Overflow reputation", m.stackoverflowReputation),
        metric("Stack Overflow answers", m.stackoverflowAnswers),
        metric("Stack Overflow questions", m.stackoverflowQuestions),
        metric("Stack Overflow badges", m.stackoverflowBadges),
        metric("Network answers", m.networkAnswers),
        metric("Network badges", m.networkBadges),
      ],
      charts,
      items,
    };
  }

  function buildGitlabEcosystem(snapshot) {
    const data = snapshot.gitlab;
    if (!data) return null;
    const projects = data.projects || [];
    const items = projects.map((project) => ({
      id: `gitlab:${project.id}`,
      label: project.name,
      sublabel: `${project.kind === "contributed" ? "Contributed" : "Personal"} · ${formatNumber(project.stars)} stars · ${formatNumber(project.forks)} forks · ${String(project.lastActivityAt || "").slice(0, 10)}`,
      kind: project.kind === "contributed" ? "Contributed project" : "Personal project",
      searchText: [project.name, project.pathWithNamespace, project.description, ...(project.topics || [])].join(" "),
      url: project.url,
      metrics: [
        metric("Stars", project.stars),
        metric("Forks", project.forks),
        metric("Created", String(project.createdAt || "").slice(0, 10) || "—"),
      ],
      charts: [
        seriesChart("gitlab-project-metrics", "Project metrics", [
          point("Stars", project.stars),
          point("Forks", project.forks),
        ], { layout: "h-bars", note: "Public GitLab API project values for @balupton." }),
      ],
      details: [
        { label: "Path", value: project.pathWithNamespace },
        { label: "Relation", value: project.kind === "contributed" ? "Contributed project" : "Personal project" },
        { label: "Created", value: String(project.createdAt || "").slice(0, 10) || "—" },
        { label: "Last activity", value: String(project.lastActivityAt || "").slice(0, 10) || "—" },
        { label: "Visibility", value: project.visibility || "public" },
        { label: "Topics", value: (project.topics || []).join(", ") || "—" },
        { label: "Description", value: project.description || "—" },
      ],
      datasetId: "gitlab",
    }));
    const charts = [
      seriesChart("stars-by-project", "Stars by GitLab project", [...projects].sort((a, b) => b.stars - a.stars).map((project) => point(project.name, project.stars, {
        itemId: `gitlab:${project.id}`,
        detail: `${formatNumber(project.stars)} stars · ${formatNumber(project.forks)} forks · ${project.kind} — click to open this project`,
      })), { layout: "h-bars" }),
      seriesChart("projects-by-year", "Projects by creation year", [...new Set(projects.map((project) => String(project.createdAt || "").slice(0, 4)).filter(Boolean))].sort().map((year) => {
        const ids = projects.filter((project) => String(project.createdAt || "").startsWith(year)).map((project) => `gitlab:${project.id}`);
        return point(year, ids.length, { detail: `${ids.length} project${ids.length === 1 ? "" : "s"} created in ${year}`, drill: { title: `GitLab projects created in ${year}`, itemIds: ids } });
      }), { description: "Click a year bar to list those GitLab projects." }),
    ];
    const m = data.metrics || {};
    return {
      id: "gitlab",
      category: "software",
      label: "GitLab · @balupton",
      kicker: "GitLab projects",
      description: "Public GitLab projects, contributed projects, stars, forks, followers, and recent contributions for @balupton.",
      sourceUrl: data.source?.profileUrl || "https://gitlab.com/balupton",
      datasetId: "gitlab",
      itemNoun: "projects",
      metrics: [
        metric("Personal projects", m.projects),
        metric("Contributed projects", m.contributedProjects),
        metric("Stars (all listed)", m.totalStars),
        metric("Forks (all listed)", m.totalForks),
        metric("Followers", m.followers),
        metric("Following", m.following),
        metric("Contributions · 12 months", m.recentContributions12Months),
        metric("Member since", m.memberSince || "—"),
      ],
      charts,
      items,
    };
  }

  function buildResearchGateEcosystem(snapshot) {
    const data = snapshot.researchgate;
    if (!data) return null;
    const profile = data.profile || {};
    const m = data.metrics || {};
    const item = {
      id: "researchgate:profile",
      label: profile.name || "Benjamin Lupton",
      sublabel: `${formatNumber(m.followers)} followers · ${formatNumber(m.following)} following · ${formatNumber(m.citations)} citations · h-index ${formatNumber(m.hIndex)}`,
      kind: "Researcher profile",
      searchText: [profile.name, profile.role, profile.location, profile.affiliation?.name, ...(profile.disciplines || []), ...(profile.skills || [])].join(" "),
      url: data.source?.profileUrl || "https://www.researchgate.net/profile/Benjamin-Lupton",
      metrics: [
        metric("Followers", m.followers),
        metric("Following", m.following),
        metric("Citations", m.citations),
        metric("h-index", m.hIndex),
        metric("Affiliations", m.affiliations),
        metric("Disciplines", m.disciplines),
        metric("Research items", m.researchItems),
        metric("Questions", m.questions),
      ],
      charts: [
        seriesChart("researchgate-profile-metrics", "ResearchGate profile metrics", [
          point("Followers", m.followers),
          point("Following", m.following),
          point("Citations", m.citations),
          point("h-index", m.hIndex),
          point("Disciplines", m.disciplines),
          point("Affiliations", m.affiliations),
        ], { layout: "h-bars", note: "Owner-signed-in ResearchGate profile metrics recorded on 28 Dec 2026." }),
      ],
      details: [
        { label: "Profile", value: profile.name || "—" },
        { label: "Credentials", value: profile.credentials || "—" },
        { label: "Role", value: profile.role || "—" },
        { label: "Location", value: profile.location || "—" },
        { label: "Affiliation", value: profile.affiliation ? `${profile.affiliation.name} · ${profile.affiliation.role} · since ${profile.affiliation.since}` : "—" },
        { label: "Disciplines", value: (profile.disciplines || []).join(", ") || "—" },
        { label: "Skills", value: (profile.skills || []).join(", ") || "—" },
        { label: "Languages", value: (profile.languages || []).join(", ") || "—" },
      ],
      datasetId: "researchgate",
    };
    return {
      id: "researchgate",
      category: "community",
      label: "ResearchGate · Academic profile",
      kicker: "Research network",
      description: "ResearchGate profile metrics (followers, following, citations, h-index, affiliation, disciplines). Read from the owner-signed-in profile page.",
      sourceUrl: data.source?.profileUrl || "https://www.researchgate.net/profile/Benjamin-Lupton",
      datasetId: "researchgate",
      itemNoun: "profile",
      metrics: [
        metric("Followers", m.followers),
        metric("Following", m.following),
        metric("Citations", m.citations),
        metric("h-index", m.hIndex),
        metric("Affiliations", m.affiliations),
        metric("Disciplines", m.disciplines),
        metric("Research items", m.researchItems),
        metric("Questions", m.questions),
      ],
      charts: [
        seriesChart("researchgate-metrics", "ResearchGate profile metrics", [
          point("Followers", m.followers),
          point("Following", m.following),
          point("Citations", m.citations),
          point("h-index", m.hIndex),
          point("Affiliations", m.affiliations),
          point("Disciplines", m.disciplines),
          point("Skills", m.skills),
          point("Questions", m.questions),
        ], { layout: "h-bars", itemId: item.id, detail: "Click to open the full ResearchGate profile item" }),
      ],
      items: [item],
    };
  }

  function buildEducationEcosystem(snapshot, isBevry) {
    const data = snapshot.education;
    if (!data) return null;
    const allItems = (data.items || []).filter((item) => !isBevry || item.bevryRelated !== false);
    const capitalize = (value) => {
      const text = String(value || "record");
      return text.charAt(0).toUpperCase() + text.slice(1);
    };
    const formatCurrencyMap = (byCurrency) =>
      Object.entries(byCurrency || {}).map(([currency, amount]) => formatCurrencyAmount(amount, currency)).join(" · ") || "—";
    const items = allItems.map((item) => {
      const kindLabel = capitalize(item.kind);
      const links = item.links || [];
      const topics = item.topics || [];
      const firstLink = links.find((link) => link && link.url);
      const details = [
        { label: "Kind", value: kindLabel },
        { label: "Status", value: item.status || "—" },
        { label: "Date", value: item.date || item.year || "—" },
        { label: "Host / event", value: item.host || "—" },
        { label: "Location", value: item.location || "—" },
        { label: "Topics", value: topics.join(", ") || "—" },
        { label: "Description", value: item.description || "—" },
      ];
      if (links.length) details.push({ label: "Links", value: links.map((link) => link.label + ": " + (link.url || "local record")).join(" · ") });
      if (item.sources?.length) details.push({ label: "Evidence", value: item.sources.map((source) => source.label).join(" · ") });
      return {
        id: item.id,
        label: item.title,
        sublabel: item.status + " · " + kindLabel + " · " + (item.date || item.year || "—") + " · " + (item.host || "—"),
        kind: kindLabel,
        searchText: [item.title, item.host, item.location, item.description, item.status, item.kind, item.date, item.year, ...topics, ...links.map((link) => link.label)].join(" "),
        url: firstLink?.url || null,
        metrics: [
          metric("Kind", kindLabel),
          metric("Status", item.status || "—"),
          metric("Date", item.date || "—"),
          metric("Year", item.year || "—"),
          metric("Links", links.length),
          metric("Topics", topics.length),
        ],
        charts: [
          seriesChart("education-record", "Recorded education details", [
            point("Delivered", item.status === "delivered" ? 1 : 0),
            point("Links", links.length),
            point("Topics", topics.length),
          ], { layout: "h-bars", note: "Owner-verified education record from public event/talk records, gists, email archive, videos, and anonymised billing aggregates." }),
        ],
        details,
        datasetId: "education",
      };
    });

    const delivered = allItems.filter((item) => item.status === "delivered");
    const kindItems = new Map();
    for (const item of allItems) {
      const kind = capitalize(item.kind);
      if (!kindItems.has(kind)) kindItems.set(kind, []);
      kindItems.get(kind).push(item.id);
    }
    const statusItems = new Map();
    for (const item of allItems) {
      const status = item.status || "unknown";
      if (!statusItems.has(status)) statusItems.set(status, []);
      statusItems.get(status).push(item.id);
    }
    const hostItems = new Map();
    for (const item of allItems) {
      const host = item.host || "—";
      if (!hostItems.has(host)) hostItems.set(host, []);
      hostItems.get(host).push(item.id);
    }
    const yearItems = new Map();
    for (const item of delivered) {
      const year = String(item.year || String(item.date || "").slice(0, 4));
      if (!year) continue;
      if (!yearItems.has(year)) yearItems.set(year, []);
      yearItems.get(year).push(item.id);
    }
    const activityCategories = snapshot.billing?.activities?.categories || data.billingActivities?.categories || [];
    const educationActivity = activityCategories.find((category) => category.id === "education");
    const charts = [
      seriesChart("events-by-year", "Delivered talks, workshops & trainings by year", [...yearItems.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([year, ids]) => point(year, ids.length, {
        detail: `${formatNumber(ids.length)} delivered record${ids.length === 1 ? "" : "s"} in ${year} — click to list them`,
        drill: { title: `Delivered education records in ${year}`, itemIds: ids },
      })), { description: "Click a year bar to list the delivered talks, workshops, trainings, and mentoring residencies from that year." }),
      seriesChart("kinds", "Education records by type", [...kindItems.entries()].sort((a, b) => b[1].length - a[1].length).map(([kind, ids]) => point(kind, ids.length, {
        detail: `${formatNumber(ids.length)} recorded ${kind.toLowerCase()} item${ids.length === 1 ? "" : "s"}`,
        drill: { title: `${kind} records`, itemIds: ids },
      })), { layout: "h-bars", description: "Click a type bar to filter the education records." }),
      seriesChart("statuses", "Education records by status", [...statusItems.entries()].sort((a, b) => b[1].length - a[1].length).map(([status, ids]) => point(status, ids.length, {
        detail: `${formatNumber(ids.length)} record${ids.length === 1 ? "" : "s"} with status ${status}`,
        drill: { title: `Education records with status: ${status}`, itemIds: ids },
      })), { layout: "h-bars" }),
      seriesChart("hosts", "Top hosts and events", [...hostItems.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 18).map(([host, ids]) => point(host, ids.length, {
        detail: `${formatNumber(ids.length)} education record${ids.length === 1 ? "" : "s"} at ${host}`,
        drill: { title: `Education records at ${host}`, itemIds: ids },
      })), { layout: "h-bars" }),
      seriesChart("billing-activities", "Billing by activity category (invoice mentions)", activityCategories.map((category) => point(category.label, category.invoices, {
        detail: `${formatNumber(category.invoices)} service invoice mention${category.invoices === 1 ? "" : "s"} · ${formatCurrencyMap(category.byCurrency)} (anonymised; multi-service invoices can overlap)`,
      })), { layout: "h-bars", description: "Anonymised billing aggregated by activity category: consulting/development, education/workshops, sponsorship, coaching, affiliate, reimbursement." }),
    ];
    if (educationActivity?.byCurrency) {
      const educationPoints = Object.entries(educationActivity.byCurrency).map(([currency, amount]) => point(currency, amount, {
        format: (value) => formatCurrencyAmount(value, currency),
        detail: `${formatCurrencyAmount(amount, currency)} billed across ${formatNumber(educationActivity.invoices)} Education service invoice mentions`,
      }));
      charts.push(seriesChart("education-billing", "Education & workshop billing by currency", educationPoints, { layout: "h-bars", description: "Anonymised Education service billing. Amounts stay in their recorded currencies and are never converted." }));
    }
    const deliveredTalks = delivered.filter((item) => item.kind === "talk").length;
    const deliveredWorkshops = delivered.filter((item) => item.kind === "workshop").length;
    const deliveredTrainings = delivered.filter((item) => item.kind === "training").length;
    const proposals = allItems.filter((item) => item.kind === "proposal").length;
    const itemKinds = [{ id: "all", label: "All" }].concat(
      [...kindItems.entries()].sort((a, b) => b[1].length - a[1].length).map(([kind, ids]) => ({ id: kind, label: `${kind}s (${formatNumber(ids.length)})` })),
    );
    return {
      id: "education",
      category: "education",
      label: "Talks, training & workshops",
      kicker: "Education & speaking",
      description: "All recorded talks, workshops, trainings, mentoring residencies, proposals, talk resources, and Slides.com decks (delivered talks linked; proposals/not given and demo decks marked separately), with CampJS, PLUG, Meta Refresh, SydJS, General Assembly, Hacker Retreat, and conference history.",
      sourceUrl: "https://impact.balupton.com/v1/education.json",
      datasetId: "education",
      itemNoun: "education records",
      itemKinds,
      metrics: [
        metric("Delivered records", delivered.length),
        metric("Talks", deliveredTalks),
        metric("Workshops", deliveredWorkshops),
        metric("Trainings / mentoring", deliveredTrainings),
        metric("Proposals", proposals),
        metric("Slides.com decks", data.metrics?.slidesDecks ?? data.slides?.decks?.length ?? 0),
        metric("Delivered slide decks", data.metrics?.slidesDelivered ?? 0),
        metric("Proposal slide decks", data.metrics?.slidesProposals ?? 0),
        metric("Hosts & events", hostItems.size),
        metric("Active years", yearItems.size),
        metric("Education invoices", educationActivity?.invoices || data.metrics?.educationInvoices || 0),
        metric("Education & workshop billing", formatCurrencyMap(educationActivity?.byCurrency || data.metrics?.educationBillingByCurrency || {})),
        metric("Years", `${data.metrics?.firstYear || "—"}–${data.metrics?.latestYear || "—"}`),
      ],
      charts,
      items,
    };
  }

  function buildGistsEcosystem(snapshot, isBevry) {
    if (isBevry) return null;
    const data = snapshot.gists;
    if (!data) return null;
    const gists = data.gistsList || [];
    const items = gists.map((gist) => {
      const languages = [...new Set((gist.filesList || []).map((file) => file.language).filter(Boolean))];
      const fileNames = (gist.filesList || []).map((file) => file.name + (file.language ? ` (${file.language})` : "")).join(", ");
      return {
        id: `gist:${gist.id}`,
        label: gist.description || "Untitled gist",
        sublabel: `${formatNumber(gist.filesCount)} file${gist.filesCount === 1 ? "" : "s"} · ${formatNumber(gist.stars)} stars · ${formatNumber(gist.forks)} forks · ${formatNumber(gist.comments)} comments · ${String(gist.createdAt || "").slice(0, 10)}`,
        kind: "Gist",
        searchText: [gist.description, gist.id, fileNames, languages.join(" "), gist.createdAt, gist.updatedAt].join(" "),
        url: gist.url,
        metrics: [
          metric("Files", gist.filesCount),
          metric("Stars", gist.stars),
          metric("Forks", gist.forks),
          metric("Comments", gist.comments),
        ],
        charts: [
          seriesChart("gist-engagement", "Gist engagement and files", [
            point("Stars", gist.stars),
            point("Forks", gist.forks),
            point("Comments", gist.comments),
            point("Files", gist.filesCount),
          ], { layout: "h-bars", note: "Current public gist counts recorded from gist pages and the GitHub Gists API; stars/forks are not historical snapshots." }),
        ],
        details: [
          { label: "Created", value: String(gist.createdAt || "").slice(0, 10) || "—" },
          { label: "Updated", value: String(gist.updatedAt || "").slice(0, 10) || "—" },
          { label: "Gist id", value: gist.id },
          { label: "Files", value: fileNames || "—" },
          { label: "Languages", value: languages.join(", ") || "—" },
        ],
        datasetId: "gists",
      };
    });
    const gistsById = new Map(items.map((item) => [item.id, item]));
    const byYear = data.series?.byYear || [];
    const yearItemIds = new Map();
    for (const gist of gists) {
      const year = String(gist.createdAt || "").slice(0, 4);
      if (!year) continue;
      if (!yearItemIds.has(year)) yearItemIds.set(year, []);
      yearItemIds.get(year).push(`gist:${gist.id}`);
    }
    const languageItems = new Map();
    for (const gist of gists) {
      const language = (gist.filesList || []).find((file) => file.language)?.language || "Other";
      if (!languageItems.has(language)) languageItems.set(language, []);
      languageItems.get(language).push(`gist:${gist.id}`);
    }
    const charts = [
      seriesChart("gists-by-year", "Gists created per year", byYear.map((row) => point(row.year, row.gists, {
        detail: `${formatNumber(row.gists)} gist${row.gists === 1 ? "" : "s"} · ${formatNumber(row.files)} files · ${formatNumber(row.stars)} stars (current counts attributed to creation year)`,
        drill: { title: `Gists created in ${row.year}`, itemIds: yearItemIds.get(row.year) || [] },
      })), { description: "Click a year bar to list the gists created that year." }),
      seriesChart("cumulative-gists", "Cumulative gists", byYear.map((row) => point(row.year, row.cumulativeGists, { detail: `${formatNumber(row.cumulativeGists)} gists by the end of ${row.year}` })), { layout: "line" }),
      seriesChart("files-by-year", "Files added by gist creation year", byYear.map((row) => point(row.year, row.files, {
        detail: `${formatNumber(row.files)} files across gists created in ${row.year}`,
        drill: { title: `Gists created in ${row.year}`, itemIds: yearItemIds.get(row.year) || [] },
      }))),
      seriesChart("stars-by-year", "Current stars by gist creation year", byYear.map((row) => point(row.year, row.stars, {
        detail: `${formatNumber(row.stars)} current stars on gists created in ${row.year} (not a historical star snapshot)`,
        drill: { title: `Gists created in ${row.year}`, itemIds: yearItemIds.get(row.year) || [] },
      }))),
      seriesChart("top-gists", "Top gists by current stars", [...gists].sort((a, b) => n(b.stars) - n(a.stars)).slice(0, 25).map((gist) => point(gist.description || "Untitled gist", gist.stars, {
        shortLabel: shortText(gist.description || "Untitled gist", 36),
        itemId: `gist:${gist.id}`,
        detail: `${formatNumber(gist.stars)} stars · ${formatNumber(gist.forks)} forks · ${formatNumber(gist.comments)} comments — click to open this gist`,
      })), { layout: "h-bars", description: "Click a bar to open that gist's detailed graph and source link." }),
      seriesChart("gists-by-language", "Gists by primary language", [...languageItems.entries()].sort((a, b) => b[1].length - a[1].length).slice(0, 18).map(([language, ids]) => point(language, ids.length, {
        detail: `${formatNumber(ids.length)} gist${ids.length === 1 ? "" : "s"} with primary language ${language}`,
        drill: { title: `${language} gists`, itemIds: ids },
      })), { layout: "h-bars" }),
    ];
    const metrics = data.metrics || {};
    return {
      id: "gists",
      category: "software",
      label: "GitHub Gists · Code snippets",
      kicker: "Gists & snippets",
      description: "All public gists for balupton: files, languages, comments, stars, forks, talk/training gists, and yearly creation series.",
      sourceUrl: data.source?.profileUrl || "https://gist.github.com/balupton",
      datasetId: "gists",
      itemNoun: "gists",
      metrics: [
        metric("Gists", metrics.gists),
        metric("Files", metrics.files),
        metric("Stars", metrics.stars),
        metric("Forks", metrics.forks),
        metric("Comments", metrics.comments),
        metric("Languages", metrics.languages),
        metric("Talk/training gists", metrics.talkTrainingGists),
        metric("Since", String(metrics.earliestCreatedAt || "").slice(0, 4) || "—"),
      ],
      charts,
      items,
    };
  }

  function buildBillingActivitiesEcosystem(snapshot) {
    const data = snapshot.billing?.activities;
    if (!data) return null;
    const categories = data.categories || [];
    const formatCurrencyMap = (byCurrency) =>
      Object.entries(byCurrency || {}).map(([currency, amount]) => formatCurrencyAmount(amount, currency)).join(" · ") || "—";
    const items = categories.map((category) => {
      const points = Object.entries(category.byCurrency || {}).map(([currency, amount]) => point(currency, amount, {
        format: (value) => formatCurrencyAmount(value, currency),
      }));
      const metrics = [metric("Invoice mentions", category.invoices)];
      for (const [currency, amount] of Object.entries(category.byCurrency || {})) {
        metrics.push(metric(`${currency} billed`, amount, (value) => formatCurrencyAmount(value, currency)));
      }
      return {
        id: `activity:${category.id}`,
        label: category.label,
        sublabel: `${formatNumber(category.invoices)} service invoice mentions · ${formatCurrencyMap(category.byCurrency)}`,
        kind: "Activity category",
        searchText: [category.label, ...(category.services || []), ...Object.keys(category.byCurrency || {})].join(" "),
        url: "https://billing.bevry.me",
        metrics,
        charts: [
          seriesChart("activity-currency", "Billed by currency", points, { layout: "h-bars", note: "Anonymised billing aggregate; amounts stay in their recorded currencies and are never converted." }),
        ],
        details: [
          { label: "Services", value: (category.services || []).join(", ") || "—" },
          { label: "Invoice mentions", value: formatNumber(category.invoices) },
          { label: "By currency", value: formatCurrencyMap(category.byCurrency) },
          { label: "Privacy", value: "Anonymised aggregate only; no client, project, contact, or invoice IDs" },
        ],
        datasetId: "billing-providers",
      };
    });
    const education = categories.find((category) => category.id === "education");
    return {
      id: "billing-activities",
      category: "consulting",
      label: "Billing · Activity categories",
      kicker: "Consulting, training & more",
      description: "All anonymised billing grouped by service activity: consulting/development, education/workshops, sponsorship, coaching, affiliate, and reimbursement. A multi-service invoice contributes to each named service, so categories may overlap.",
      sourceUrl: "https://github.com/bevry/billing",
      datasetId: "billing-providers",
      itemNoun: "activity categories",
      metrics: [
        metric("Activity categories", categories.length),
        metric("Service invoice mentions", categories.reduce((sum, category) => sum + n(category.invoices), 0)),
        metric("Education & workshop invoices", education?.invoices || 0),
        metric("Education & workshop billing", formatCurrencyMap(education?.byCurrency || {})),
        metric("Total recorded invoices", snapshot.billing?.providers ? Object.values(snapshot.billing.providers).reduce((sum, provider) => sum + n(provider.metrics?.invoices), 0) : 0),
      ],
      charts: [
        seriesChart("categories-by-invoices", "Service invoice mentions by activity", [...categories].sort((a, b) => n(b.invoices) - n(a.invoices)).map((category) => point(category.label, category.invoices, {
          itemId: `activity:${category.id}`,
          detail: `${formatNumber(category.invoices)} service invoice mentions · ${formatCurrencyMap(category.byCurrency)} — click to open this category`,
        })), { layout: "h-bars", description: "Click a bar to open that activity category's currency breakdown." }),
      ],
      items,
    };
  }

  function buildEmployeeIncomeEcosystem(snapshot) {
    const data = snapshot.employeeIncome;
    if (!data) return null;
    const records = data.records || [];
    const employers = data.employers || [];
    const items = records.map((record) => {
      const metrics = [
        metric("Gross", record.grossCents, formatCurrencyCents),
        metric("Tax withheld", record.taxCents, formatCurrencyCents),
        metric("Net", record.netCents, formatCurrencyCents),
      ];
      if (record.superCents != null) metrics.push(metric("Employer super", record.superCents, formatCurrencyCents));
      if (record.hours != null) metrics.push(metric("Hours", record.hours));
      if (record.hourlyRateCents != null) metrics.push(metric("Hourly rate", record.hourlyRateCents, formatCurrencyCents));
      const points = [
        point("Gross", record.grossCents, { format: formatCurrencyCents }),
        point("Tax withheld", record.taxCents, { format: formatCurrencyCents }),
        point("Net", record.netCents, { format: formatCurrencyCents }),
      ];
      if (record.superCents != null) points.push(point("Employer super", record.superCents, { format: formatCurrencyCents }));
      return {
        id: `employee-record:${record.id}`,
        label: `${record.employer} · ${record.period}`,
        sublabel: `${record.type} · gross ${formatCurrencyCents(record.grossCents)} · tax withheld ${formatCurrencyCents(record.taxCents)} · net ${formatCurrencyCents(record.netCents)}`,
        kind: "Employee income record",
        searchText: [record.employer, record.type, record.period, record.periodStart, record.periodEnd, record.monthEnding, record.payDate, record.id].join(" "),
        url: "https://impact.balupton.com/v1/employee-income.json",
        metrics,
        charts: [
          seriesChart("employee-record-breakdown", "Recorded earnings breakdown", points, { layout: "h-bars", note: "Owner-verified employment record transcription; personal/tax identifiers excluded. These are employee/PAYG earnings, not invoices in billing." }),
        ],
        details: [
          { label: "Employer", value: record.employer },
          { label: "Record type", value: record.type },
          { label: "Period", value: record.period },
          ...(record.periodStart ? [{ label: "Period start", value: record.periodStart }] : []),
          ...(record.periodEnd ? [{ label: "Period end", value: record.periodEnd }] : []),
          ...(record.monthEnding ? [{ label: "Month ending", value: record.monthEnding }] : []),
          ...(record.payDate ? [{ label: "Pay date", value: record.payDate }] : []),
          { label: "Gross", value: formatCurrencyCents(record.grossCents) },
          { label: "Tax withheld", value: formatCurrencyCents(record.taxCents) },
          { label: "Net", value: formatCurrencyCents(record.netCents) },
          ...(record.superCents != null ? [{ label: "Employer super", value: formatCurrencyCents(record.superCents) }] : []),
          ...(record.hours != null ? [{ label: "Hours", value: String(record.hours) }] : []),
          ...(record.hourlyRateCents != null ? [{ label: "Hourly rate", value: formatCurrencyCents(record.hourlyRateCents) }] : []),
        ],
        datasetId: "employee-income",
      };
    });
    const recordIdsFor = (employerId) => records.filter((record) => record.employerId === employerId).map((record) => `employee-record:${record.id}`);
    const employerLabel = (employerId) => employers.find((employer) => employer.id === employerId)?.name || employerId;
    const platformPayslips = records.filter((record) => record.employerId === "platform-interactive");
    const newsRecords = records.filter((record) => record.employerId === "news-corp-cxc");
    const charts = [
      seriesChart("employee-gross-by-employer", "Recorded gross income by employer", employers.map((employer) => point(employer.name, employer.totals?.grossCents ?? sum(records.filter((record) => record.employerId === employer.id), "grossCents"), {
        format: formatCurrencyCents,
        detail: `${formatCurrencyCents(employer.totals?.grossCents ?? 0)} recorded gross · ${formatCurrencyCents(employer.totals?.taxCents ?? 0)} tax withheld · ${formatCurrencyCents(employer.totals?.netCents ?? 0)} net — click to list records`,
        drill: { title: `${employer.name} employee income records`, itemIds: recordIdsFor(employer.id) },
      })), { layout: "h-bars", format: formatCurrencyCents, description: "Owner-verified employee/PAYG records; Platform Interactive covers retained payslips Nov 2008–Mar 2009, News Corp/CXC covers both PAYG payment summaries May–Jul 2017." }),
      seriesChart("platform-monthly-gross", "Platform Interactive monthly gross (retained payslips)", platformPayslips.map((record) => point(record.period, record.grossCents, {
        itemId: `employee-record:${record.id}`,
        format: formatCurrencyCents,
        detail: `${formatCurrencyCents(record.grossCents)} gross · ${formatCurrencyCents(record.taxCents)} tax withheld · ${formatCurrencyCents(record.netCents)} net · ${formatCurrencyCents(record.superCents || 0)} super — click to open`,
      })), { format: formatCurrencyCents, description: "Monthly gross from the 5 retained Platform Interactive payslips (Nov 2008–Mar 2009)." }),
      seriesChart("news-corp-gross-by-fy", "News Corp / CXC gross by PAYG payment summary", newsRecords.map((record) => point(record.period, record.grossCents, {
        itemId: `employee-record:${record.id}`,
        format: formatCurrencyCents,
        detail: `${formatCurrencyCents(record.grossCents)} gross · ${formatCurrencyCents(record.taxCents)} tax withheld · ${formatCurrencyCents(record.netCents)} net — click to open`,
      })), { format: formatCurrencyCents, description: "Two owner-verified PAYG payment summaries from CXC Corporate Services for News Corp (FY2016-17 and FY2017-18)." }),
      seriesChart("employee-tax-by-employer", "Tax withheld by employer", employers.map((employer) => point(employer.name, employer.totals?.taxCents ?? 0, {
        format: formatCurrencyCents,
        detail: `${formatCurrencyCents(employer.totals?.taxCents ?? 0)} PAYG tax withheld — click to list records`,
        drill: { title: `${employer.name} tax-withheld records`, itemIds: recordIdsFor(employer.id) },
      })), { layout: "h-bars", format: formatCurrencyCents }),
    ];
    const m = data.metrics || {};
    return {
      id: "employee-income",
      category: "consulting",
      label: "Employee income · PAYG earnings",
      kicker: "Employee income (not invoices)",
      description: "Owner-verified employee/PAYG income from Platform Interactive (Nov 2008–Jul 2009) and News Corp via CXC Corporate Services (May–Jul 2017). These are salary/wages with PAYG tax and super, separate from consulting invoices in billing. Bevry Pty Ltd director salary/drawings are accounting artifacts of billing invoices and are not counted here. Personal/tax identifiers and private details are excluded.",
      sourceUrl: "https://impact.balupton.com/v1/employee-income.json",
      datasetId: "employee-income",
      itemNoun: "employee income records",
      metrics: [
        metric("Employers", m.employers),
        metric("Records", m.records),
        metric("Recorded gross", m.recordedGrossCents, formatCurrencyCents),
        metric("Tax withheld", m.recordedTaxCents, formatCurrencyCents),
        metric("Recorded net", m.recordedNetCents, formatCurrencyCents),
        metric("Bank wage credits", m.bankWageCreditsCents, formatCurrencyCents),
        metric("Recorded super", m.recordedSuperCents, formatCurrencyCents),
        metric("Reported super deposit", m.reportedSuperDepositCents, formatCurrencyCents),
      ],
      charts,
      items,
    };
  }

  function buildCodaPacksEcosystem(snapshot) {
    const data = snapshot.coda;
    if (!data) return null;
    const packs = data.packs || [];
    const stripe = data.stripeExpress || null;
    const formatAud = (value) => formatCurrencyAmount(Number(value) / 100, "AUD");
    const stripeCharts = stripe ? [
      seriesChart("coda-stripe-net-by-year", "Stripe Express net receipts by year (AUD)", (stripe.series?.byYear || []).map((row) => point(row.year, row.netCents, {
        itemId: "coda-stripe",
        format: formatAud,
        detail: `${formatAud(row.netCents)} net receipts in ${row.year} · ${formatNumber(row.payments)} payments · ${formatNumber(row.refunds)} refunds — click to open Stripe history`,
      })), { format: formatAud, description: "Owner-exported Stripe Express balance history for Coda Packs; net of fees and refunds, before payouts. 2022 starts 7 Dec." }),
      seriesChart("coda-stripe-payouts-by-year", "Stripe Express payouts by year (AUD)", (stripe.series?.byYear || []).filter((row) => row.payouts > 0).map((row) => point(row.year, row.payoutCents, {
        itemId: "coda-stripe",
        format: formatAud,
        detail: `${formatAud(row.payoutCents)} paid out across ${formatNumber(row.payouts)} payouts in ${row.year} — click to open Stripe history`,
      })), { format: formatAud, description: "Paid bank payouts from the owner-exported Stripe Express payouts.csv; no payouts exported after 2026-07-04." }),
      seriesChart("coda-stripe-monthly-net", "Stripe Express net receipts by month (AUD)", (stripe.series?.byMonth || []).map((row) => point(row.month, row.netCents, {
        itemId: "coda-stripe",
        format: formatAud,
        detail: `${row.month}: ${formatAud(row.netCents)} net receipts · ${formatNumber(row.payments)} payments · ${formatNumber(row.payouts)} payouts — click to open Stripe history`,
      })), { layout: "line", format: formatAud, description: "Owner-exported Stripe Express balance history by month, net of fees and refunds, before payouts." }),
    ] : [];
    const items = packs.map((pack) => {
      const releaseYears = new Map();
      for (const release of pack.releases || []) {
        const year = yearOf(release.createdAt);
        if (!year) continue;
        releaseYears.set(year, (releaseYears.get(year) || 0) + 1);
      }
      const metrics = [
        metric("Status", pack.published ? "Published" : "Repository draft"),
        metric("Pack ID", pack.packId ?? "—"),
        metric("Version", pack.packVersion || "—"),
        metric("Releases", pack.releasesCount ?? 0),
        metric("Pricing", pack.pricing?.label || "—"),
        metric("Categories", (pack.categories || []).join(", ") || "—"),
        metric("Public docs using pack", (pack.publicDocs || []).length),
      ];
      if (pack.sales) {
        metrics.push(
          metric("Paid subscriptions (observed)", pack.sales.paidSubscriptions),
          metric("Gross MRR (observed)", pack.sales.grossMrrCents, formatCurrencyCents),
          metric("Net MRR after Coda 30% fee", pack.sales.netMrrAfterCodaFeeCents, formatCurrencyCents),
        );
      }
      const charts = [];
      if (releaseYears.size) {
        charts.push(seriesChart("coda-releases-by-year", "Public releases recorded by year", [...releaseYears.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([year, count]) => point(year, count, {
          detail: `${formatNumber(count)} release${count === 1 ? "" : "s"} recorded in ${year}${(pack.releasesCount || 0) > (pack.releasesRecorded || 0) ? ` (latest ${formatNumber(pack.releasesRecorded)} of ${formatNumber(pack.releasesCount)} releases returned by Coda)` : ""}`,
        })), { note: "Release records returned on the public Coda pack page. CoinGecko returns the latest 30 of 53 releases." }));
      }
      if (pack.sales) {
        charts.push(seriesChart("coda-pack-sales", "Observed pack sales and MRR", [
          point("Paid subscriptions", pack.sales.paidSubscriptions),
          point("Gross MRR", pack.sales.grossMrrCents, { format: formatCurrencyCents }),
          point("Net MRR after Coda 30% fee", pack.sales.netMrrAfterCodaFeeCents, { format: formatCurrencyCents }),
        ], { layout: "h-bars", note: pack.sales.note }));
      }
      return {
        id: `coda-pack:${pack.id}`,
        label: `${pack.name}${pack.published ? "" : " (draft)"}`,
        sublabel: `${pack.published ? `Published · v${pack.packVersion || "—"} · ${formatNumber(pack.releasesCount || 0)} releases` : "Repository draft / not publicly listed"}${pack.pricing?.label ? ` · ${pack.pricing.label}` : ""}${pack.sales ? ` · ${formatNumber(pack.sales.paidSubscriptions)} paid subs · ${formatCurrencyCents(pack.sales.grossMrrCents)} gross MRR` : ""}`,
        kind: "Coda Pack",
        searchText: [pack.name, pack.packId, pack.shortDescription, pack.description, (pack.categories || []).join(" "), pack.pricing?.label, pack.packUrl, pack.repoPath].join(" "),
        url: pack.packUrl || `${data.source?.repoUrl || "https://github.com/bevry/coda-packs"}/tree/main/${pack.repoPath || ""}`,
        metrics,
        charts,
        details: [
          { label: "Pack", value: pack.name },
          { label: "Pack ID", value: pack.packId ?? "—" },
          { label: "Status", value: pack.published ? "Published on Coda" : "Repository draft / not publicly listed" },
          { label: "Version", value: pack.packVersion || "—" },
          { label: "Releases", value: `${formatNumber(pack.releasesCount || 0)}${(pack.releasesCount || 0) > (pack.releasesRecorded || 0) ? ` (latest ${formatNumber(pack.releasesRecorded)} records shown)` : ""}` },
          { label: "Last released", value: pack.lastReleasedAt ? String(pack.lastReleasedAt).slice(0, 10) : "—" },
          { label: "Pricing", value: pack.pricing?.label || "—" },
          { label: "Categories", value: (pack.categories || []).join(", ") || "—" },
          { label: "Public docs using pack", value: (pack.publicDocs || []).map((doc) => `${doc.title || "Doc"}: ${doc.url}`).join(" · ") || "—" },
          { label: "Repository path", value: pack.repoPath || "—" },
          { label: "Description", value: pack.description || pack.shortDescription || "—" },
          ...(pack.sales ? [
            { label: "Observed sales", value: `${formatNumber(pack.sales.paidSubscriptions)} paid subscriptions · ${formatCurrencyCents(pack.sales.grossMrrCents)} gross MRR · ${formatCurrencyCents(pack.sales.netMrrAfterCodaFeeCents)} net after Coda 30% fee (${pack.sales.observedAt})` },
            { label: "Sales note", value: pack.sales.note },
          ] : []),
        ],
        datasetId: "coda",
      };
    });
    if (stripe) {
      items.push({
        id: "coda-stripe",
        label: "Stripe Express history",
        sublabel: `${formatNumber(stripe.metrics?.paymentCount || 0)} payments · ${formatNumber(stripe.metrics?.refundCount || 0)} refunds · ${formatNumber(stripe.metrics?.payoutCount || 0)} payouts · ${formatAud(stripe.metrics?.netAfterRefundsCents || 0)} net receipts`,
        kind: "Coda Stripe",
        searchText: "Coda Stripe Express payments refunds payouts balance history",
        url: data.source?.profileUrl || "https://coda.io/@balupton/packs",
        metrics: [
          metric("Payments", stripe.metrics?.paymentCount || 0),
          metric("Refunds", stripe.metrics?.refundCount || 0),
          metric("Payouts", stripe.metrics?.payoutCount || 0),
          metric("Net receipts (AUD)", stripe.metrics?.netAfterRefundsCents || 0, formatAud),
          metric("Paid out (AUD)", stripe.metrics?.payoutTotalCents || 0, formatAud),
          metric("Remaining balance (AUD)", stripe.metrics?.remainingBalanceCents || 0, formatAud),
        ],
        charts: stripeCharts,
        details: [
          { label: "Period", value: `${String(stripe.metrics?.firstTransactionAt || "").slice(0, 10)} to ${String(stripe.metrics?.lastTransactionAt || "").slice(0, 10)}` },
          { label: "Payments", value: `${formatNumber(stripe.metrics?.paymentCount || 0)} · ${formatAud(stripe.metrics?.paymentAmountCents || 0)} gross` },
          { label: "Fees", value: formatAud(stripe.metrics?.feeCents || 0) },
          { label: "Refunds", value: `${formatNumber(stripe.metrics?.refundCount || 0)} · ${formatAud(stripe.metrics?.refundAmountCents || 0)}` },
          { label: "Net receipts", value: formatAud(stripe.metrics?.netAfterRefundsCents || 0) },
          { label: "Payouts", value: `${formatNumber(stripe.metrics?.payoutCount || 0)} · ${formatAud(stripe.metrics?.payoutTotalCents || 0)}` },
          { label: "Remaining balance", value: `${formatAud(stripe.metrics?.remainingBalanceCents || 0)} through 2026-12-26` },
          { label: "Customer-facing (USD)", value: `${formatCurrencyAmount((stripe.metrics?.customerFacingNetUsdCents || 0) / 100, "USD")} net after refunds` },
          { label: "Note", value: stripe.source?.note || "—" },
        ],
        datasetId: "coda-stripe",
      });
    }
    const published = packs.filter((pack) => pack.published);
    const salesPacks = packs.filter((pack) => pack.sales);
    const charts = [
      seriesChart("coda-releases-by-pack", "Public releases by pack", published.map((pack) => point(pack.name, pack.releasesCount, {
        itemId: `coda-pack:${pack.id}`,
        detail: `${formatNumber(pack.releasesCount)} releases · version ${pack.packVersion || "—"} · ${pack.pricing?.label || "—"} — click to open ${pack.name}`,
      })), { layout: "h-bars", description: "Click a bar to open that Coda Pack." }),
      seriesChart("coda-mrr-by-pack", "Observed gross MRR by pack (USD)", salesPacks.map((pack) => point(pack.name, pack.sales.grossMrrCents, {
        itemId: `coda-pack:${pack.id}`,
        format: formatCurrencyCents,
        detail: `${formatCurrencyCents(pack.sales.grossMrrCents)} gross MRR · ${formatNumber(pack.sales.paidSubscriptions)} paid subscriptions (observed ${pack.sales.observedAt}) — click to open`,
      })), { layout: "h-bars", format: formatCurrencyCents, description: "Owner-verified aggregate Coda sale notifications from 2025-04-23; before Coda's 30% fee; customer names withheld." }),
      seriesChart("coda-docs-using-pack", "Public docs using each pack", published.map((pack) => point(pack.name, (pack.publicDocs || []).length, {
        itemId: `coda-pack:${pack.id}`,
        detail: `${formatNumber((pack.publicDocs || []).length)} public doc${(pack.publicDocs || []).length === 1 ? "" : "s"} using ${pack.name} — click to open`,
      })), { layout: "h-bars", description: "Public docs returned on each Coda pack listing page." }),
      ...stripeCharts,
    ];
    const m = data.metrics || {};
    return {
      id: "coda-packs",
      category: "software",
      label: "Coda Packs · Published packs, sales & Stripe history",
      kicker: "Coda Packs",
      description: "Published Coda Packs by Benjamin Lupton / Bevry, with public pack page metadata, release history, pricing, public docs using each pack, owner-verified aggregate Coda sale notification MRR, and owner-exported Stripe Express balance history and payouts (customer/payer names and bank details withheld).",
      sourceUrl: data.source?.profileUrl || "https://coda.io/@balupton/packs",
      datasetId: "coda",
      itemNoun: "Coda Packs",
      metrics: [
        metric("Published packs", m.publishedPacks),
        metric("Repository packs", m.repoPacks),
        metric("Draft packs", m.draftPacks),
        metric("Total releases", m.totalReleases),
        metric("Paid subscriptions observed", m.observedPaidSubscriptions),
        metric("Gross MRR observed", m.observedGrossMrrCents, formatCurrencyCents),
        metric("Net MRR after 30% fee", m.observedNetMrrAfterCodaFeeCents, formatCurrencyCents),
        metric("Repository stars", m.repoStars),
        ...(stripe ? [
          metric("Stripe payments", stripe.metrics?.paymentCount || 0),
          metric("Stripe refunds", stripe.metrics?.refundCount || 0),
          metric("Stripe payouts", stripe.metrics?.payoutCount || 0),
          metric("Stripe net receipts", stripe.metrics?.netAfterRefundsCents || 0, formatAud),
          metric("Stripe paid out", stripe.metrics?.payoutTotalCents || 0, formatAud),
          metric("Stripe remaining balance", stripe.metrics?.remainingBalanceCents || 0, formatAud),
        ] : []),
      ],
      charts,
      items,
    };
  }

  function buildEcosystems(snapshot, site) {
    const isBevry = site === "bevry";
    const list = [];
    const add = (value) => {
      if (Array.isArray(value)) value.filter(Boolean).forEach((item) => list.push(item));
      else if (value) list.push(value);
    };
    add(buildNpmEcosystems(snapshot, isBevry));
    add(buildRepoEcosystems(snapshot, isBevry));
    add(buildCratesEcosystem(snapshot, isBevry));
    add(buildCodaPacksEcosystem(snapshot));
    if (!isBevry) {
      add(buildGistsEcosystem(snapshot, isBevry));
      add(buildGitlabEcosystem(snapshot));
    }
    add(buildEducationEcosystem(snapshot, isBevry));
    add(buildDiscourseEcosystem(snapshot));
    add(buildYoutubeEcosystem(snapshot, isBevry));
    if (!isBevry) {
      add(buildTwitchEcosystem(snapshot));
      add(buildMediumEcosystem(snapshot));
      add(buildBlueskyEcosystem(snapshot));
      add(buildInaturalistEcosystem(snapshot));
      add(buildStackExchangeEcosystem(snapshot));
      add(buildResearchGateEcosystem(snapshot));
    }
    add(buildBillingEcosystem(snapshot, "bevry"));
    if (!isBevry) {
      add(buildBillingEcosystem(snapshot, "consulting"));
      add(buildBillingEcosystem(snapshot, "balupton"));
    }
    add(buildBillingActivitiesEcosystem(snapshot));
    if (!isBevry) add(buildEmployeeIncomeEcosystem(snapshot));
    add(buildCloudflareEcosystem(snapshot, isBevry));
    add(buildSponsorSourceEcosystem(snapshot, "github", isBevry));
    add(buildSponsorSourceEcosystem(snapshot, "opencollective", isBevry));
    add(buildFundingEcosystem(snapshot));
    add(buildTideliftEcosystem(snapshot));
    return list.map((ecosystem) => ({ ...ecosystem, items: (ecosystem.items || []).map((item) => ({ ...item })) }));
  }

  // ---- Rendering ---------------------------------------------------------

  function renderMetrics(metrics) {
    if (!Array.isArray(metrics) || !metrics.length) return "";
    return `<div class="graph-metrics">${metrics.map((entry) => `<div class="graph-metric"><span>${escapeHtml(entry.label)}</span><strong>${escapeHtml(fmtValue(entry.value, entry.format))}</strong></div>`).join("")}</div>`;
  }

  function renderMiniChart(ecosystem, chart) {
    const points = (chart?.points || []).slice(0, 18);
    if (!points.length) return `<p class="muted small">No chart data recorded.</p>`;
    const max = Math.max(...points.map((entry) => Math.abs(n(entry.value))), 1);
    const width = 220;
    const height = 54;
    const gap = 2;
    const barWidth = Math.max(2, (width - gap * (points.length - 1)) / points.length);
    const bars = points.map((entry, index) => {
      const barHeight = Math.max(2, (Math.abs(n(entry.value)) / max) * (height - 4));
      const x = index * (barWidth + gap);
      const y = height - barHeight;
      const valueText = fmtValue(entry.value, entry.format || chart.format || "number");
      return `<g class="graph-mini-point" data-mini-index="${index}" tabindex="0" role="button" aria-label="${escapeHtml(`${entry.label}: ${valueText}`)}"><rect class="graph-mini-bar" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${barHeight.toFixed(1)}" rx="1"></rect></g>`;
    }).join("");
    return `<div class="graph-mini-chart" data-mini-eco="${escapeHtml(ecosystem.id)}" data-mini-chart="${escapeHtml(chart.id)}">
      <div class="graph-mini-head"><span>${escapeHtml(chart.label)}</span><span class="graph-mini-hint">hover / click</span></div>
      <div class="graph-mini-canvas">
        <svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${escapeHtml(`${ecosystem.label} — ${chart.label}`)}">${bars}</svg>
        <div class="graph-tooltip" hidden></div>
      </div>
    </div>`;
  }

  function openMiniPoint(ecosystem, chart, point) {
    state.ecosystemId = ecosystem.id;
    state.itemId = point.itemId || null;
    state.chartId = chart.id;
    state.group = !point.itemId && point.drill ? { title: point.drill.title || `Selected: ${point.label}`, itemIds: point.drill.itemIds || [] } : null;
    state.query = "";
    state.kindFilter = "all";
    state.pageLimit = 80;
    state.itemChartId = null;
    renderCurrentView();
    if (!state.itemId) document.querySelector("#graph-item-list-wrap")?.closest(".graph-panel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function wireMiniCharts() {
    const view = document.getElementById("graph-view");
    if (!view) return;
    for (const container of view.querySelectorAll(".graph-mini-chart")) {
      const ecosystem = state.ecosystems.find((entry) => entry.id === container.dataset.miniEco);
      const chart = ecosystem?.charts?.find((entry) => entry.id === container.dataset.miniChart);
      if (!ecosystem || !chart) continue;
      const points = (chart.points || []).slice(0, 18);
      const tooltip = container.querySelector(".graph-tooltip");
      const canvas = container.querySelector(".graph-mini-canvas");
      const show = (entry, target) => {
        if (!tooltip || !canvas) return;
        const valueText = fmtValue(entry.value, entry.format || chart.format || "number");
        tooltip.innerHTML = `<strong>${escapeHtml(entry.label)}</strong><span>${escapeHtml(valueText)}</span>${entry.detail ? `<span>${escapeHtml(entry.detail)}</span>` : ""}`;
        tooltip.hidden = false;
        const canvasRect = canvas.getBoundingClientRect();
        const targetRect = target.getBoundingClientRect();
        const left = Math.max(4, Math.min(Math.max(120, canvasRect.width - 250), targetRect.left - canvasRect.left + targetRect.width / 2 - 70));
        const top = Math.max(4, targetRect.top - canvasRect.top - 8);
        tooltip.style.left = `${left}px`;
        tooltip.style.top = `${top}px`;
        tooltip.style.transform = "translateY(-100%)";
      };
      const hide = () => {
        if (tooltip) tooltip.hidden = true;
      };
      container.querySelectorAll(".graph-mini-point").forEach((node) => {
        const index = Number(node.dataset.miniIndex);
        const entry = points[index];
        if (!entry) return;
        node.addEventListener("mouseenter", () => show(entry, node));
        node.addEventListener("mousemove", () => show(entry, node));
        node.addEventListener("mouseleave", hide);
        node.addEventListener("focus", () => show(entry, node));
        node.addEventListener("blur", hide);
        const activate = (event) => {
          event.preventDefault();
          event.stopPropagation();
          openMiniPoint(ecosystem, chart, entry);
        };
        node.addEventListener("click", activate);
        node.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") activate(event);
        });
      });
    }
  }

  function axisLabel(value, format) {
    if (format === "currencyCents") return `$${formatCompact(value / 100)}`;
    if (format === "bytes") return formatBytes(value);
    if (typeof format === "function") return formatCompact(value);
    if (format === "percent") return `${Math.round(n(value))}%`;
    return formatCompact(value);
  }

  function chartMarkup(chart) {
    if (!chart) return `<p class="muted small">No graph recorded for this item.</p>`;
    const points = chart.points || [];
    if (!points.length) return `<p class="muted small">${escapeHtml(chart.emptyNote || chart.note || "No data recorded for this chart.")}</p>`;
    const format = chart.format || "number";
    if (chart.layout === "h-bars") {
      const max = Math.max(...points.map((entry) => Math.abs(n(entry.value))), 1);
      const rows = points.map((entry, index) => {
        const clickable = pointIsClickable(entry);
        const percentage = Math.max(1, (Math.abs(n(entry.value)) / max) * 100);
        const valueText = fmtValue(entry.value, entry.format || format);
        const tag = clickable ? "button" : "div";
        const attrs = clickable ? 'type="button"' : 'tabindex="0" role="img"';
        return `<${tag} class="graph-hbar graph-point${clickable ? " is-clickable" : ""}" data-point-index="${index}" ${attrs} aria-label="${escapeHtml(`${entry.label}: ${valueText}`)}">
          <span class="graph-hbar-label">${escapeHtml(entry.label)}</span>
          <span class="graph-hbar-track"><span class="graph-hbar-fill" style="width:${percentage.toFixed(1)}%"></span></span>
          <span class="graph-hbar-value">${escapeHtml(valueText)}</span>
        </${tag}>`;
      }).join("");
      return `<div class="graph-chart-shell" data-layout="h-bars"><div class="graph-hbars">${rows}</div><div class="graph-tooltip" hidden></div></div>`;
    }
    const width = 760;
    const height = 280;
    const pad = { top: 18, right: 18, bottom: 54, left: 68 };
    const plotWidth = width - pad.left - pad.right;
    const plotHeight = height - pad.top - pad.bottom;
    const max = Math.max(...points.map((entry) => Math.max(0, n(entry.value))), 1);
    const yOf = (value) => pad.top + plotHeight - (Math.max(0, n(value)) / max) * plotHeight;
    const grid = [0, 0.25, 0.5, 0.75, 1].map((ratio) => {
      const value = max * ratio;
      const y = yOf(value);
      return `<line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}"></line><text x="${pad.left - 8}" y="${(y + 3).toFixed(1)}" text-anchor="end">${escapeHtml(axisLabel(value, format))}</text>`;
    }).join("");
    const step = plotWidth / points.length;
    const labelEvery = Math.max(1, Math.ceil(points.length / 14));
    let content = "";
    if (chart.layout === "line") {
      const coords = points.map((entry, index) => [pad.left + step * index + step / 2, yOf(entry.value)]);
      const line = coords.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");
      const area = `${line} L${coords[coords.length - 1][0].toFixed(1)} ${(pad.top + plotHeight).toFixed(1)} L${coords[0][0].toFixed(1)} ${(pad.top + plotHeight).toFixed(1)} Z`;
      content += `<path class="graph-area" d="${area}"></path><path class="graph-line" d="${line}"></path>`;
      content += points.map((entry, index) => {
        const [x, y] = coords[index];
        const clickable = pointIsClickable(entry);
        return `<g class="graph-point${clickable ? " is-clickable" : ""}" data-point-index="${index}" tabindex="0" role="${clickable ? "button" : "img"}" aria-label="${escapeHtml(`${entry.label}: ${fmtValue(entry.value, entry.format || format)}`)}"><circle class="graph-dot" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5"></circle></g>`;
      }).join("");
    } else {
      const barWidth = Math.max(2, step * 0.68);
      content += points.map((entry, index) => {
        const value = Math.max(0, n(entry.value));
        const y = yOf(value);
        const barHeight = Math.max(value > 0 ? 2 : 0, pad.top + plotHeight - y);
        const x = pad.left + step * index + (step - barWidth) / 2;
        const clickable = pointIsClickable(entry);
        return `<g class="graph-point${clickable ? " is-clickable" : ""}" data-point-index="${index}" tabindex="0" role="${clickable ? "button" : "img"}" aria-label="${escapeHtml(`${entry.label}: ${fmtValue(entry.value, entry.format || format)}`)}"><rect class="graph-bar" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${barHeight.toFixed(1)}" rx="2"></rect></g>`;
      }).join("");
    }
    const labels = points.map((entry, index) => {
      if (index % labelEvery !== 0 && index !== points.length - 1) return "";
      const x = pad.left + step * index + step / 2;
      const text = entry.shortLabel || entry.label;
      return `<text class="graph-axis-label" x="${x.toFixed(1)}" y="${height - 18}" text-anchor="middle">${escapeHtml(String(text).slice(0, 16))}</text>`;
    }).join("");
    return `<div class="graph-chart-shell" data-layout="${escapeHtml(chart.layout || "columns")}">
      <svg class="graph-chart-svg" viewBox="0 0 ${width} ${height}" role="img" aria-label="${escapeHtml(chart.label || "Graph")}">
        <g class="graph-grid">${grid}</g>
        <g class="graph-axis-labels">${labels}</g>
        ${content}
      </svg>
      <div class="graph-tooltip" hidden></div>
    </div>`;
  }

  function wireChart(container, chart, onClick) {
    const shell = container.querySelector(".graph-chart-shell");
    if (!shell) return;
    const tooltip = shell.querySelector(".graph-tooltip");
    const points = chart.points || [];
    const show = (entry, target) => {
      if (!tooltip) return;
      const valueText = fmtValue(entry.value, entry.format || chart.format || "number");
      tooltip.innerHTML = `<strong>${escapeHtml(entry.label)}</strong><span>${escapeHtml(valueText)}</span>${entry.detail ? `<span>${escapeHtml(entry.detail)}</span>` : ""}`;
      tooltip.hidden = false;
      const shellRect = shell.getBoundingClientRect();
      const targetRect = target.getBoundingClientRect();
      const left = Math.max(4, Math.min(Math.max(120, shellRect.width - 270), targetRect.left - shellRect.left + targetRect.width / 2 - 80));
      const top = Math.max(4, targetRect.top - shellRect.top - 8);
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${top}px`;
      tooltip.style.transform = "translateY(-100%)";
    };
    const hide = () => {
      if (tooltip) tooltip.hidden = true;
    };
    shell.querySelectorAll(".graph-point").forEach((node) => {
      const index = Number(node.dataset.pointIndex);
      const entry = points[index];
      if (!entry) return;
      const clickable = pointIsClickable(entry);
      node.addEventListener("mouseenter", () => show(entry, node));
      node.addEventListener("mousemove", () => show(entry, node));
      node.addEventListener("mouseleave", hide);
      node.addEventListener("focus", () => show(entry, node));
      node.addEventListener("blur", hide);
      if (clickable && onClick) {
        node.addEventListener("click", (event) => {
          event.preventDefault();
          onClick(entry);
        });
        node.addEventListener("keydown", (event) => {
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            onClick(entry);
          }
        });
      }
    });
  }

  function getFilteredItems(ecosystem) {
    let items = ecosystem.items || [];
    if (state.group) {
      const ids = new Set(state.group.itemIds || []);
      items = items.filter((item) => ids.has(item.id));
    }
    if (state.kindFilter && state.kindFilter !== "all") {
      items = items.filter((item) => item.kind === state.kindFilter);
    }
    const query = state.query.trim().toLowerCase();
    if (query) {
      items = items.filter((item) =>
        [item.label, item.sublabel, item.kind, item.searchText].filter(Boolean).join(" ").toLowerCase().includes(query),
      );
    }
    return items;
  }

  function renderItemList(ecosystem) {
    const wrap = document.getElementById("graph-item-list-wrap");
    const countEl = document.getElementById("graph-item-count");
    if (!wrap) return;
    const items = getFilteredItems(ecosystem);
    if (!items.length) {
      wrap.innerHTML = `<p class="muted small">No ${escapeHtml(ecosystem.itemNoun || "items")} match this search or filter.</p>`;
      if (countEl) countEl.textContent = "0 shown";
      return;
    }
    const shown = items.slice(0, state.pageLimit);
    wrap.innerHTML = `<div class="graph-item-list">${shown.map((item) => `<button type="button" class="graph-item" data-graph-item="${escapeHtml(item.id)}"><span class="graph-item-main"><strong>${escapeHtml(item.label)}</strong><small>${escapeHtml(item.sublabel || "")}</small></span>${item.kind ? `<span class="graph-badge">${escapeHtml(item.kind)}</span>` : ""}</button>`).join("")}</div>${items.length > shown.length ? `<div class="graph-more"><button type="button" data-graph-more>Show more · ${formatNumber(shown.length)} of ${formatNumber(items.length)}</button></div>` : ""}`;
    if (countEl) {
      countEl.textContent = items.length === (ecosystem.items || []).length
        ? `Showing all ${formatNumber(items.length)}`
        : `Showing ${formatNumber(items.length)} of ${formatNumber((ecosystem.items || []).length)}`;
    }
  }

  function renderOverview() {
    const view = document.getElementById("graph-view");
    if (!view) return;
    const totalItems = state.ecosystems.reduce((total, ecosystem) => total + (ecosystem.items?.length || 0), 0);
    const activeCategory = GRAPH_CATEGORIES.some((category) => category.id === state.categoryFilter) ? state.categoryFilter : "all";
    state.categoryFilter = activeCategory;
    const categories = activeCategory === "all" ? GRAPH_CATEGORIES.filter((category) => category.id !== "all") : GRAPH_CATEGORIES.filter((category) => category.id === activeCategory);
    const sections = categories.map((category) => {
      const members = state.ecosystems.filter((ecosystem) => (ecosystem.category || "misc") === category.id);
      if (!members.length) return "";
      return `<section class="graph-category" data-graph-category-section="${escapeHtml(category.id)}">
        <div class="graph-category-head">
          <p class="card-kicker">${escapeHtml(category.label)}</p>
          <h3>${escapeHtml(category.label)} ecosystems · ${formatNumber(members.length)}</h3>
          <p class="muted small">${escapeHtml(category.description)}</p>
        </div>
        <div class="graph-card-grid">${members.map((ecosystem) => {
          const primary = ecosystem.charts?.[0];
          return `<article class="graph-card" data-category="${escapeHtml(ecosystem.category || "misc")}">
            <button type="button" class="graph-card-top" data-graph-open="${escapeHtml(ecosystem.id)}">
              <span class="graph-card-kicker">${escapeHtml(ecosystem.kicker || "Ecosystem")}</span>
              <strong>${escapeHtml(ecosystem.label)}</strong>
              <span class="graph-card-desc">${escapeHtml(ecosystem.description || "")}</span>
              <span class="graph-card-metrics">${(ecosystem.metrics || []).slice(0, 3).map((entry) => `<span><b>${escapeHtml(fmtValue(entry.value, entry.format))}</b> ${escapeHtml(entry.label)}</span>`).join("")}</span>
              <span class="graph-card-cta">${ecosystem.items?.length ? `Drill into ${formatNumber(ecosystem.items.length)} ${escapeHtml(ecosystem.itemNoun || "items")} →` : "Open graph →"}</span>
            </button>
            <div class="graph-card-spark">${renderMiniChart(ecosystem, primary)}</div>
          </article>`;
        }).join("")}</div>
      </section>`;
    }).join("");
    view.innerHTML = `
      <div class="graph-overview-head">
        <p class="muted small">Click any ecosystem card or chart bar to drill down. ${formatNumber(state.ecosystems.length)} ecosystems · ${formatNumber(totalItems)} drillable items behind the numbers. Every chart is interactive; where a platform exposes no historical series, the graph shows current values and says so.</p>
        <div class="graph-categories" role="tablist" aria-label="Ecosystem categories">${GRAPH_CATEGORIES.map((category) => {
          const count = category.id === "all" ? state.ecosystems.length : state.ecosystems.filter((ecosystem) => (ecosystem.category || "misc") === category.id).length;
          return `<button type="button" role="tab" aria-selected="${category.id === activeCategory}" class="${category.id === activeCategory ? "is-active" : ""}" data-graph-category="${escapeHtml(category.id)}">${escapeHtml(category.label)} <span>${formatNumber(count)}</span></button>`;
        }).join("")}</div>
      </div>
      ${sections}`;
    wireMiniCharts();
  }

  function renderEcosystem(ecosystem) {
    const view = document.getElementById("graph-view");
    if (!view) return;
    const charts = ecosystem.charts || [];
    const activeChart = charts.find((chart) => chart.id === state.chartId) || charts[0];
    state.chartId = activeChart?.id || null;
    const kinds = ecosystem.itemKinds || [];
    if (!kinds.some((kind) => kind.id === state.kindFilter)) state.kindFilter = "all";
    const groupHtml = state.group
      ? `<div class="graph-group-chip"><span>Filtered to <strong>${escapeHtml(state.group.title)}</strong> (${formatNumber((state.group.itemIds || []).length)} items)</span><button type="button" data-graph-group-clear>Clear filter</button></div>`
      : "";
    view.innerHTML = `
      <div class="graph-panel">
        <div class="graph-panel-head">
          <div>
            <p class="card-kicker">${escapeHtml(ecosystem.kicker || "Ecosystem")}</p>
            <h3>${escapeHtml(ecosystem.label)}</h3>
            <p class="muted small">${escapeHtml(ecosystem.description || "")}</p>
          </div>
          <a class="graph-button" href="${escapeHtml(ecosystem.sourceUrl || "#")}" target="_blank" rel="noreferrer">Source ↗</a>
        </div>
        ${renderMetrics(ecosystem.metrics)}
        ${charts.length ? `<div class="graph-tabs" role="tablist" aria-label="Graph metrics">${charts.map((chart) => `<button type="button" role="tab" aria-selected="${chart.id === activeChart?.id}" class="${chart.id === activeChart?.id ? "is-active" : ""}" data-graph-chart="${escapeHtml(chart.id)}">${escapeHtml(chart.label)}</button>`).join("")}</div>
        <div id="graph-chart-area"></div>
        <p class="graph-chart-note">${escapeHtml([activeChart?.description, activeChart?.note].filter(Boolean).join(" "))}${ecosystem.sourceUrl ? ` <a href="${escapeHtml(ecosystem.sourceUrl)}" target="_blank" rel="noreferrer">Verify source ↗</a>` : ""}</p>` : `<p class="muted small">No series recorded for this ecosystem.</p>`}
      </div>
      <div class="graph-panel">
        <div class="graph-panel-head">
          <div>
            <h3>Every ${escapeHtml(ecosystem.itemNoun || "item")} · drill into details</h3>
            <p class="muted small">${formatNumber((ecosystem.items || []).length)} recorded items. Search, filter, or click any item to open its detailed graph and source link.</p>
          </div>
        </div>
        ${groupHtml}
        ${kinds.length > 1 ? `<div class="graph-kinds">${kinds.map((kind) => `<button type="button" class="${kind.id === state.kindFilter ? "is-active" : ""}" data-graph-kind="${escapeHtml(kind.id)}">${escapeHtml(kind.label)}</button>`).join("")}</div>` : ""}
        <div class="graph-item-toolbar">
          <label for="graph-item-search">Search ${escapeHtml(ecosystem.itemNoun || "items")} <input id="graph-item-search" type="search" placeholder="Search records…" autocomplete="off" value="${escapeHtml(state.query)}"></label>
          <span class="dataset-count" id="graph-item-count" aria-live="polite"></span>
        </div>
        <div id="graph-item-list-wrap"></div>
      </div>`;
    renderItemList(ecosystem);
    const chartArea = document.getElementById("graph-chart-area");
    if (chartArea && activeChart) {
      chartArea.innerHTML = chartMarkup(activeChart);
      wireChart(chartArea, activeChart, (entry) => handleChartPoint(entry, ecosystem));
    }
    const searchEl = document.getElementById("graph-item-search");
    if (searchEl) {
      searchEl.addEventListener("input", () => {
        state.query = searchEl.value;
        state.pageLimit = 80;
        renderItemList(ecosystem);
      });
    }
  }

  function renderItemDetail(ecosystem, item) {
    const view = document.getElementById("graph-view");
    if (!view) return;
    const charts = item.charts || [];
    const activeChart = charts.find((chart) => chart.id === state.itemChartId) || charts[0];
    state.itemChartId = activeChart?.id || null;
    const sourceUrl = item.url || null;
    const datasetId = item.datasetId || ecosystem.datasetId;
    view.innerHTML = `
      <div class="graph-panel">
        <div class="graph-panel-head">
          <div>
            <p class="card-kicker">${escapeHtml(ecosystem.label)}${item.kind ? ` · ${escapeHtml(item.kind)}` : ""}</p>
            <h3>${escapeHtml(item.label)}</h3>
            <p class="muted small">${escapeHtml(item.sublabel || "")}</p>
          </div>
          <div class="graph-item-detail-actions">
            ${sourceUrl ? `<a class="graph-button" href="${escapeHtml(sourceUrl)}" target="_blank" rel="noreferrer">Open source ↗</a>` : ""}
            ${datasetId ? `<a class="graph-button" href="#datasets" data-dataset-jump="${escapeHtml(datasetId)}">View in dataset table</a>` : ""}
            <button type="button" class="graph-back-button" data-graph-back-to-ecosystem>← All ${escapeHtml(ecosystem.itemNoun || "items")}</button>
          </div>
        </div>
        ${renderMetrics(item.metrics)}
        ${charts.length ? `${charts.length > 1 ? `<div class="graph-tabs" role="tablist" aria-label="Item graphs">${charts.map((chart) => `<button type="button" role="tab" aria-selected="${chart.id === activeChart?.id}" class="${chart.id === activeChart?.id ? "is-active" : ""}" data-graph-item-chart="${escapeHtml(chart.id)}">${escapeHtml(chart.label)}</button>`).join("")}</div>` : ""}<div id="graph-item-chart-area"></div><p class="graph-chart-note">${escapeHtml([activeChart?.description, activeChart?.note].filter(Boolean).join(" "))}</p>` : `<p class="muted small">No graph recorded for this item.</p>`}
        ${(item.details || []).length ? `<dl class="graph-details">${item.details.map((detail) => `<dt>${escapeHtml(detail.label)}</dt><dd>${escapeHtml(detail.value)}</dd>`).join("")}</dl>` : ""}
      </div>`;
    const chartArea = document.getElementById("graph-item-chart-area");
    if (chartArea && activeChart) {
      chartArea.innerHTML = chartMarkup(activeChart);
      wireChart(chartArea, activeChart, null);
    }
  }

  function renderGraphChrome() {
    const breadcrumb = document.getElementById("graph-breadcrumb");
    const status = document.getElementById("graph-status");
    const ecosystem = state.ecosystems.find((entry) => entry.id === state.ecosystemId);
    const item = ecosystem && state.itemId ? (ecosystem.items || []).find((entry) => entry.id === state.itemId) : null;
    if (breadcrumb) {
      const parts = [];
      const activeCategory = GRAPH_CATEGORIES.find((category) => category.id === state.categoryFilter && category.id !== "all");
      if (ecosystem) parts.push('<button type="button" data-graph-home>All ecosystems</button>');
      else parts.push(`<span aria-current="page">All ecosystems${activeCategory ? ` · ${escapeHtml(activeCategory.label)}` : ""}</span>`);
      if (ecosystem) {
        if (state.itemId || state.group) {
          parts.push('<span class="sep">/</span>');
          parts.push(`<button type="button" data-graph-open="${escapeHtml(ecosystem.id)}">${escapeHtml(ecosystem.label)}</button>`);
        } else {
          parts.push('<span class="sep">/</span>');
          parts.push(`<span aria-current="page">${escapeHtml(ecosystem.label)}</span>`);
        }
      }
      if (item) {
        parts.push('<span class="sep">/</span>');
        parts.push(`<span aria-current="page">${escapeHtml(item.label)}</span>`);
      } else if (state.group) {
        parts.push('<span class="sep">/</span>');
        parts.push(`<span aria-current="page">${escapeHtml(state.group.title)}</span>`);
      }
      breadcrumb.innerHTML = parts.join("");
    }
    if (status) {
      if (!state.ecosystems.length) status.textContent = "Loading complete graph data…";
      else {
        const totalItems = state.ecosystems.reduce((total, entry) => total + (entry.items?.length || 0), 0);
        status.textContent = `${formatNumber(state.ecosystems.length)} ecosystems · ${formatNumber(totalItems)} drillable items · updated ${dateLabel(state.snapshot?.generatedAt)}`;
      }
    }
  }

  function renderCurrentView() {
    renderGraphChrome();
    const ecosystem = state.ecosystems.find((entry) => entry.id === state.ecosystemId);
    if (!ecosystem) {
      renderOverview();
      return;
    }
    if (state.itemId) {
      const item = (ecosystem.items || []).find((entry) => entry.id === state.itemId);
      if (item) {
        renderItemDetail(ecosystem, item);
        return;
      }
      state.itemId = null;
    }
    renderEcosystem(ecosystem);
  }

  function openEcosystem(id) {
    state.ecosystemId = id;
    state.itemId = null;
    state.group = null;
    state.query = "";
    state.kindFilter = "all";
    state.pageLimit = 80;
    state.chartId = null;
    state.itemChartId = null;
    renderCurrentView();
  }

  function openItem(id) {
    state.itemId = id;
    state.itemChartId = null;
    renderCurrentView();
  }

  function handleChartPoint(entry, ecosystem) {
    if (entry.itemId) {
      openItem(entry.itemId);
      return;
    }
    if (entry.drill) {
      state.group = { title: entry.drill.title || `Selected: ${entry.label}`, itemIds: entry.drill.itemIds || [] };
      state.pageLimit = 80;
      renderCurrentView();
      document.querySelector("#graph-item-list-wrap")?.closest(".graph-panel")?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function wireGraphEvents() {
    const root = document.getElementById("graph-explorer");
    if (!root) return;
    root.addEventListener("click", (event) => {
      const categoryTarget = event.target.closest("[data-graph-category]");
      if (categoryTarget) {
        state.categoryFilter = categoryTarget.dataset.graphCategory || "all";
        state.ecosystemId = null;
        state.itemId = null;
        state.group = null;
        renderCurrentView();
        return;
      }
      const target = event.target.closest("[data-graph-home],[data-graph-open],[data-graph-chart],[data-graph-item],[data-graph-back-to-ecosystem],[data-graph-kind],[data-graph-group-clear],[data-graph-more],[data-graph-item-chart]");
      if (!target) return;
      const ecosystem = state.ecosystems.find((entry) => entry.id === state.ecosystemId);
      if (target.matches("[data-graph-home]")) {
        state.ecosystemId = null;
        state.itemId = null;
        state.group = null;
        state.query = "";
        state.kindFilter = "all";
        state.pageLimit = 80;
        state.chartId = null;
        state.itemChartId = null;
        renderCurrentView();
        return;
      }
      if (target.matches("[data-graph-open]")) {
        if (target.dataset.graphOpen === state.ecosystemId && !state.itemId && !state.group) return;
        openEcosystem(target.dataset.graphOpen);
        return;
      }
      if (!ecosystem) return;
      if (target.matches("[data-graph-chart]")) {
        state.chartId = target.dataset.graphChart;
        renderEcosystem(ecosystem);
        renderGraphChrome();
        return;
      }
      if (target.matches("[data-graph-item]")) {
        openItem(target.dataset.graphItem);
        return;
      }
      if (target.matches("[data-graph-back-to-ecosystem]")) {
        state.itemId = null;
        state.itemChartId = null;
        renderCurrentView();
        return;
      }
      if (target.matches("[data-graph-kind]")) {
        state.kindFilter = target.dataset.graphKind;
        state.pageLimit = 80;
        renderEcosystem(ecosystem);
        renderGraphChrome();
        return;
      }
      if (target.matches("[data-graph-group-clear]")) {
        state.group = null;
        state.pageLimit = 80;
        renderCurrentView();
        return;
      }
      if (target.matches("[data-graph-more]")) {
        state.pageLimit += 120;
        renderItemList(ecosystem);
        return;
      }
      if (target.matches("[data-graph-item-chart]")) {
        state.itemChartId = target.dataset.graphItemChart;
        renderCurrentView();
      }
    });
    document.addEventListener("click", (event) => {
      const link = event.target.closest("[data-graph-link]");
      if (!link) return;
      const id = link.dataset.graphLink;
      if (!state.ecosystems.some((ecosystem) => ecosystem.id === id)) return;
      event.preventDefault();
      openEcosystem(id);
      document.getElementById("graph-explorer")?.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  }

  async function initGraphs() {
    if (state.initialized) return;
    const root = document.getElementById("graph-explorer");
    if (!root) return;
    state.initialized = true;
    wireGraphEvents();
    try {
      const snapshot = await loadJson("/v1/snapshot.json");
      state.snapshot = snapshot;
      const site = document.body.dataset.site === "balupton" ? "balupton" : "bevry";
      state.ecosystems = buildEcosystems(snapshot, site);
      renderCurrentView();
    } catch (error) {
      const view = document.getElementById("graph-view");
      if (view) view.innerHTML = `<p class="muted small">Could not load graph data: ${escapeHtml(error?.message || String(error))}</p>`;
      const status = document.getElementById("graph-status");
      if (status) status.textContent = "Unavailable";
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initGraphs);
  } else {
    initGraphs();
  }
})();
