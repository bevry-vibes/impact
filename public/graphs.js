// Interactive drill-down graph explorer for impact.
// Builds ecosystem/platform graphs and item-level drill-downs from the complete public snapshot.

(function () {
  "use strict";

  const state = {
    snapshot: null,
    ecosystems: [],
    ecosystemId: null,
    itemId: null,
    chartId: null,
    itemChartId: null,
    query: "",
    kindFilter: "all",
    group: null,
    pageLimit: 80,
    initialized: false,
  };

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
      items.push({
        id: `channel:${channel.id}`,
        label: channel.name || channel.id,
        sublabel: `${formatNumber(channel.subscribers)} subscribers · ${formatNumber(channel.videos)} videos · ${formatCompact(channel.views)} views`,
        kind: "Channel",
        searchText: [channel.name, channel.handle, channel.description, "channel"].join(" "),
        url: channel.canonicalUrl || channel.url,
        metrics: [
          metric("Subscribers", channel.subscribers),
          metric("Videos", channel.videos),
          metric("Total views", channel.views, "compact"),
          metric("Avg views per video", n(channel.videos) ? n(channel.views) / n(channel.videos) : 0),
        ],
        charts: [
          seriesChart("channel-audience", "Channel audience", [
            point("Subscribers", channel.subscribers),
            point("Videos", channel.videos),
            point("Total views", channel.views, { format: "compact" }),
          ], { layout: "h-bars", note: "Current recorded channel totals from the public YouTube channel page." }),
        ],
        details: [
          { label: "Handle", value: channel.handle || "—" },
          { label: "Joined", value: channel.joinedAt || "—" },
          { label: "Country", value: channel.country || "—" },
          { label: "Description", value: channel.description || "—" },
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
    ];
    return {
      id: "youtube",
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
        ],
        charts: numericPoints.length ? [seriesChart("funding-metrics", "Recorded funding metrics", numericPoints, { layout: "h-bars", note: "Recorded values from the public funding source." })] : [],
        details: [
          { label: "Category", value: source.category || "—" },
          { label: "Kind", value: source.kind || "—" },
          { label: "History", value: source.history || "—" },
          { label: "Note", value: source.note || "—" },
        ],
        datasetId: "funding-options",
      };
    });
    return {
      id: "funding-options",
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
          ], { layout: "h-bars", note: "Yearly averages cover the entire career since the first invoice, including years with no invoice; all-time totals span multiple years." }),
        ],
        details: [
          { label: "Currency", value: code },
          { label: "Invoices", value: formatNumber(row.invoices) },
          { label: "Career-year avg (since first invoice)", value: formatCode(row.averagePerCareerYear ?? row.averagePerSpanYear) },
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
      })), { format: (value) => formatCurrencyAmount(value, currency), description: `Recorded billing in the primary currency (${currency}). Yearly averages divide by every year from the first invoice through the last invoice for this entity, including years with no invoice; all-time totals span multiple years.` }),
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
      label: `Consulting · ${data.label}`,
      kicker: "Consulting & billing (anonymised)",
      description: data.projectScope === "bevry"
        ? "Anonymised billing for Bevry projects only: recorded Sponsorship invoices for DocPad and Bevry (2013–2014). Consulting on non-Bevry projects is counted under Benjamin Lupton even when a Bevry Pty Ltd invoice was issued. Bevry Pty Ltd shut down on 23 June 2015 (Changes to Bevry); ongoing Bevry and Benjamin Lupton work continues under his sole trader. Client names, contacts, projects, and invoice IDs stay private."
        : "Anonymised billing for Benjamin Lupton's non-Bevry projects: client consulting, workshops, reimbursements, affiliate/coaching, and sole-trader work, including non-Bevry client invoices issued under Bevry Pty Ltd. Not all sole-trader invoices are related to Bevry work; Bevry project billing is shown separately as Bevry projects. Client names, contacts, projects, and invoice IDs stay private.",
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
        metric("Career years (first–last invoice)", metrics.careerYears ?? metrics.spanYears),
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
        url: null,
        metrics: [metric("Amount", amount, "currencyCents")],
        charts: [
          seriesChart("tidelift-payment", "Payment amount", [point(payment.date || `Payment ${index + 1}`, amount, { format: "currencyCents" })], { layout: "h-bars", note: "Visible Hyperwallet receipt entries from the historical snapshot." }),
        ],
        details: [
          { label: "Date", value: payment.date || "—" },
          { label: "Description", value: payment.description || "—" },
        ],
        datasetId: "tidelift-packages",
      });
    });
    const charts = [
      seriesChart("package-income", "Estimated monthly income by package", [...packages].sort((a, b) => n(b.estimatedMonthlyIncomeCents) - n(a.estimatedMonthlyIncomeCents)).map((pkg) => point(pkg.name, pkg.estimatedMonthlyIncomeCents, {
        format: "currencyCents",
        itemId: `package:${pkg.name}`,
        detail: `${formatCurrencyCents(pkg.estimatedMonthlyIncomeCents)} per month — click to open this package`,
      })), { layout: "h-bars", format: "currencyCents" }),
      seriesChart("receipts", "Visible TideLift payments", payments.map((payment, index) => point(payment.date || `Payment ${index + 1}`, payment.amountCents, {
        format: "currencyCents",
        itemId: `payment:${index}`,
        detail: `${formatCurrencyCents(payment.amountCents)} — ${payment.description || "payment"}`,
      })), { layout: "h-bars", format: "currencyCents" }),
      seriesChart("maintainer-impact", "Maintainer impact (historical snapshot)", Object.entries(metrics.maintainerImpact || {}).map(([key, value]) => point(
        key.replace(/([A-Z])/g, " $1").replace(/^./, (character) => character.toUpperCase()),
        value,
      )), { layout: "h-bars" }),
    ];
    return {
      id: "tidelift",
      label: "TideLift · Historical snapshot",
      kicker: "Defunct funding platform",
      description: "Historical owner-verified TideLift lifter income, funded packages, and receipts. The TideLift lifter program is defunct as of December 2026.",
      sourceUrl: data.source?.incomeUrl || "https://tidelift.com/lifter/income",
      datasetId: "tidelift-packages",
      itemNoun: "packages and payments",
      metrics: [
        metric("Status", "Defunct since December 2026"),
        metric("Estimated monthly income", metrics.estimatedMonthlyIncomeCents, "currencyCents"),
        metric("Funded packages", metrics.fundedPackages),
        metric("Total liftings", metrics.totalLiftings),
        metric("Visible receipts total", metrics.receiptsVisibleTotalCents, "currencyCents"),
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
    add(buildDiscourseEcosystem(snapshot));
    add(buildCloudflareEcosystem(snapshot, isBevry));
    add(buildYoutubeEcosystem(snapshot, isBevry));
    if (!isBevry) {
      add(buildTwitchEcosystem(snapshot));
      add(buildMediumEcosystem(snapshot));
      add(buildBlueskyEcosystem(snapshot));
      add(buildInaturalistEcosystem(snapshot));
    }
    add(buildCratesEcosystem(snapshot, isBevry));
    add(buildSponsorSourceEcosystem(snapshot, "github", isBevry));
    add(buildSponsorSourceEcosystem(snapshot, "opencollective", isBevry));
    add(buildFundingEcosystem(snapshot));
    add(buildBillingEcosystem(snapshot, "bevry"));
    if (!isBevry) add(buildBillingEcosystem(snapshot, "balupton"));
    add(buildTideliftEcosystem(snapshot));
    return list.map((ecosystem) => ({ ...ecosystem, items: (ecosystem.items || []).map((item) => ({ ...item })) }));
  }

  // ---- Rendering ---------------------------------------------------------

  function renderMetrics(metrics) {
    if (!Array.isArray(metrics) || !metrics.length) return "";
    return `<div class="graph-metrics">${metrics.map((entry) => `<div class="graph-metric"><span>${escapeHtml(entry.label)}</span><strong>${escapeHtml(fmtValue(entry.value, entry.format))}</strong></div>`).join("")}</div>`;
  }

  function renderMiniBars(chart) {
    const points = (chart?.points || []).slice(0, 18);
    if (!points.length) return "";
    const max = Math.max(...points.map((entry) => Math.abs(n(entry.value))), 1);
    const width = 180;
    const height = 44;
    const gap = 2;
    const barWidth = Math.max(2, (width - gap * (points.length - 1)) / points.length);
    const rects = points.map((entry, index) => {
      const barHeight = Math.max(2, (Math.abs(n(entry.value)) / max) * (height - 4));
      const x = index * (barWidth + gap);
      const y = height - barHeight;
      return `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${barHeight.toFixed(1)}" rx="1"></rect>`;
    }).join("");
    return `<svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" aria-hidden="true" focusable="false">${rects}</svg>`;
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
    view.innerHTML = `
      <p class="muted small">Click any ecosystem card to open its interactive charts and item drill-down. ${formatNumber(state.ecosystems.length)} ecosystems · ${formatNumber(totalItems)} drillable items behind the numbers. Charts use recorded public data; where a platform exposes no historical series, the graph shows current values and says so.</p>
      <div class="graph-card-grid">${state.ecosystems.map((ecosystem) => {
        const primary = ecosystem.charts?.[0];
        return `<button type="button" class="graph-card" data-graph-open="${escapeHtml(ecosystem.id)}">
          <span class="graph-card-kicker">${escapeHtml(ecosystem.kicker || "Ecosystem")}</span>
          <strong>${escapeHtml(ecosystem.label)}</strong>
          <span class="graph-card-desc">${escapeHtml(ecosystem.description || "")}</span>
          <span class="graph-card-metrics">${(ecosystem.metrics || []).slice(0, 3).map((entry) => `<span><b>${escapeHtml(fmtValue(entry.value, entry.format))}</b> ${escapeHtml(entry.label)}</span>`).join("")}</span>
          <span class="graph-card-spark">${renderMiniBars(primary)}</span>
          <span class="graph-card-cta">${ecosystem.items?.length ? `Drill into ${formatNumber(ecosystem.items.length)} ${escapeHtml(ecosystem.itemNoun || "items")} →` : "Open graph →"}</span>
        </button>`;
      }).join("")}</div>`;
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
      if (ecosystem) parts.push('<button type="button" data-graph-home>All ecosystems</button>');
      else parts.push('<span aria-current="page">All ecosystems</span>');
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
