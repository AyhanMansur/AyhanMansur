/* AyhanX Live Activity — frontend. Standalone: it does not touch script.js.
   Data comes from the Activity API (see activity-api/). If no API is configured, only GitHub
   is shown live straight from GitHub's public API; other platforms are reported as not connected. */
(function () {
  "use strict";
  const root = document.getElementById("activity");
  if (!root) return;

  const meta = document.querySelector('meta[name="activity-api"]');
  const API = ((meta && meta.content) || "").trim().replace(/\/+$/, "");
  const GH_USER = root.dataset.githubUser || "AyhanMansur";
  const REFRESH_MS = 5 * 60 * 1000;
  const COOLDOWN_MS = 20 * 1000;
  const PLATFORMS = ["github"];
  const NAMES = { github: "GitHub" };

  const ICONS = {
    github:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.57.1.78-.25.78-.55v-1.93c-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.75 2.7 1.25 3.36.96.1-.75.4-1.25.73-1.54-2.55-.29-5.24-1.28-5.24-5.68 0-1.26.45-2.28 1.18-3.08-.12-.29-.51-1.46.11-3.04 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 5.74 0c2.19-1.49 3.15-1.18 3.15-1.18.62 1.58.23 2.75.11 3.04.74.8 1.18 1.82 1.18 3.08 0 4.41-2.7 5.38-5.27 5.67.42.36.78 1.07.78 2.16v3.2c0 .3.21.66.79.55A10.52 10.52 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z"/></svg>',
    instagram:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="2.5" y="2.5" width="19" height="19" rx="5"/><circle cx="12" cy="12" r="4.6"/><circle cx="17.6" cy="6.4" r="1.1" fill="currentColor" stroke="none"/></svg>',
    telegram:
      '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M22.2 2.9 2.6 10.6c-1.2.5-1.2 1.2-.2 1.5l4.9 1.5 1.9 5.8c.2.6.5.8.9.8.4 0 .6-.2.9-.5l2.4-2.3 5 3.7c.9.5 1.5.3 1.8-.8l3.2-15.2c.4-1.4-.4-2-1.3-1.7ZM8.3 13.4l10.4-6.6c.5-.3 1 0 .6.4L10.6 15c-.3.3-.6.4-1 .1l-.1-.1-1.2-1.6Z"/></svg>',
    x: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>',
    refresh:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>',
    image:
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true" width="22" height="22"><rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg>',
  };

  const T = {
    en: {
      fig: "Fig. 04b — Live feed",
      title: 'Live <span class="accent">Activity</span>',
      subtitle:
        "Everything I'm building, sharing, and exploring — in one place.",
      navLabel: "Activity",
      live: "Live feed",
      sources: "sources",
      updated: "updated",
      cached: "showing last saved data",
      waiting: "Waiting for sources to connect",
      offline: "Can't reach the activity service",
      refreshing: "Refreshing…",
      refresh: "Refresh",
      refreshed: "Activity refreshed.",
      justNow: "just now",
      timeline: "Timeline",
      filterBy: "Filter timeline by platform",
      all: "All",
      more: "Show more",
      less: "Show less",
      tlEmpty: "No recent activity to show yet.",
      latestCommit: "Latest commit",
      viewCommit: "View commit",
      viewRepo: "Repository",
      profile: "Profile",
      commits: (n) => `${n} commit${n === 1 ? "" : "s"}`,
      pulse: (n) =>
        `${n} public action${n === 1 ? "" : "s"} in the last 14 days`,
      pulseNone: "No public actions in the last 14 days",
      contrib: (n) =>
        `${n} public action${n === 1 ? "" : "s"} in the last year`,
      contribNone: "No public actions in the last year",
      openPost: "Open post",
      openMessage: "Open on Telegram",
      openChannel: "Open channel",
      openProfile: "Open profile",
      curated: "curated",
      cachedChip: "cached",
      mediaAlt: "Attached media preview",
      offTitle: "Not connected yet",
      offBody:
        "This feed isn't set up on my site yet. You can follow it directly.",
      emptyTitle: "Nothing to show yet",
      emptyBody: "No public posts were found for this account.",
      errTitle: "Couldn't load this feed",
      errBody: "It will retry automatically. You can also retry now.",
      errReasons: {
        rate_limited:
          "The platform's rate limit was reached. It resets shortly.",
        token_expired: "The access token for this feed has expired.",
        access_denied:
          "The platform's API plan or credits don't allow this request.",
        auth: "The platform rejected the saved credentials.",
        budget: "The daily request budget for this feed is used up.",
      },
      retry: "Retry",
      loadX: "Load X timeline",
      created: (r) => `Created repository ${r}`,
      released: (t, r) => `Released ${t} of ${r}`,
      pr: (t) => `Pull request: ${t}`,
      push: (r) => `Pushed to ${r}`,
      post: "Telegram post",
      reel: "Instagram post",
    },
    fa: {
      fig: "شکل ۰۴b — فید زنده",
      title: '<span class="accent">فعالیت</span> زنده',
      subtitle: "هر آنچه می‌سازم، منتشر می‌کنم و کشف می‌کنم — در یک‌جا.",
      navLabel: "فعالیت",
      live: "فید زنده",
      sources: "منبع",
      updated: "به‌روزرسانی",
      cached: "نمایش آخرین داده ذخیره‌شده",
      waiting: "در انتظار اتصال منابع",
      offline: "دسترسی به سرویس فعالیت ممکن نیست",
      refreshing: "در حال به‌روزرسانی…",
      refresh: "تازه‌سازی",
      refreshed: "فعالیت‌ها به‌روز شد.",
      justNow: "همین الان",
      timeline: "خط زمانی",
      filterBy: "فیلتر خط زمانی بر اساس پلتفرم",
      all: "همه",
      more: "نمایش بیشتر",
      less: "نمایش کمتر",
      tlEmpty: "هنوز فعالیت اخیری برای نمایش نیست.",
      latestCommit: "آخرین کامیت",
      viewCommit: "مشاهده کامیت",
      viewRepo: "مخزن",
      profile: "پروفایل",
      commits: (n) => `${n} کامیت`,
      pulse: (n) => `${n} فعالیت عمومی در ۱۴ روز گذشته`,
      pulseNone: "فعالیت عمومی در ۱۴ روز گذشته نبوده",
      contrib: (n) => `${n} فعالیت عمومی در یک سال گذشته`,
      contribNone: "فعالیت عمومی در یک سال گذشته نبوده",
      openPost: "باز کردن پست",
      openMessage: "باز کردن در تلگرام",
      openChannel: "باز کردن کانال",
      openProfile: "باز کردن پروفایل",
      curated: "دستی",
      cachedChip: "ذخیره‌شده",
      mediaAlt: "پیش‌نمایش رسانه",
      offTitle: "هنوز متصل نشده",
      offBody:
        "این فید هنوز در سایت من راه‌اندازی نشده است. می‌توانید مستقیم دنبالش کنید.",
      emptyTitle: "هنوز چیزی برای نمایش نیست",
      emptyBody: "پست عمومی‌ای برای این حساب پیدا نشد.",
      errTitle: "بارگذاری این فید ممکن نشد",
      errBody:
        "به‌صورت خودکار دوباره تلاش می‌شود. می‌توانید همین حالا هم تلاش کنید.",
      errReasons: {
        rate_limited: "سقف درخواست پلتفرم پر شده و به‌زودی بازنشانی می‌شود.",
        token_expired: "توکن دسترسی این فید منقضی شده است.",
        access_denied:
          "پلن یا اعتبار API پلتفرم اجازهٔ این درخواست را نمی‌دهد.",
        auth: "پلتفرم اطلاعات ذخیره‌شده را نپذیرفت.",
        budget: "سقف درخواست روزانهٔ این فید پر شده است.",
      },
      retry: "تلاش دوباره",
      loadX: "بارگذاری تایم‌لاین X",
      created: (r) => `مخزن ${r} ساخته شد`,
      released: (t, r) => `نسخه ${t} از ${r} منتشر شد`,
      pr: (t) => `پول‌ریکوئست: ${t}`,
      push: (r) => `پوش به ${r}`,
      post: "پست تلگرام",
      reel: "پست اینستاگرام",
    },
  };

  let lang = document.documentElement.lang === "fa" ? "fa" : "en";
  const t = (k, ...a) => {
    const v = (T[lang] || T.en)[k] ?? T.en[k];
    return typeof v === "function" ? v(...a) : v;
  };

  const state = {
    data: null,
    everOk: false,
    loading: false,
    apiDown: false,
    fetchedAt: 0,
    filter: "all",
    expanded: false,
    lastManual: 0,
  };

  // ───────────── tiny DOM helpers (always textContent → no XSS) ─────────────
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    if (props)
      for (const [k, v] of Object.entries(props)) {
        if (v == null || v === false) continue;
        if (k === "class") el.className = v;
        else if (k === "text") el.textContent = v;
        else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
        else el.setAttribute(k, v === true ? "" : v);
      }
    for (const kid of kids.flat()) {
      if (kid == null || kid === false) continue;
      el.append(kid.nodeType ? kid : document.createTextNode(kid));
    }
    return el;
  }
  const tplEl = document.createElement("template");
  function icon(name) {
    tplEl.innerHTML = ICONS[name];
    return tplEl.content.firstElementChild.cloneNode(true);
  }
  function safeUrl(u) {
    if (!u) return null;
    try {
      const url = new URL(u, location.href);
      if (url.protocol === "https:") return url.href;
      if (url.protocol === "http:" && API && url.origin === new URL(API).origin)
        return url.href;
    } catch (e) {
      /* ignore */
    }
    return null;
  }
  const asset = (u) => safeUrl(u && u.startsWith("/") && API ? API + u : u);
  const link = (href, cls, kids, extra) => {
    const u = safeUrl(href);
    return u
      ? h(
          "a",
          {
            href: u,
            class: cls,
            target: "_blank",
            rel: "noopener noreferrer",
            ...extra,
          },
          kids,
        )
      : h("span", { class: cls }, kids);
  };

  function rel(iso) {
    const ms = Date.parse(iso);
    if (!ms) return "";
    const s = (Date.now() - ms) / 1000;
    const rtf = new Intl.RelativeTimeFormat(lang === "fa" ? "fa" : "en", {
      numeric: "auto",
    });
    if (s < 60) return t("justNow");
    if (s < 3600) return rtf.format(-Math.floor(s / 60), "minute");
    if (s < 86400) return rtf.format(-Math.floor(s / 3600), "hour");
    if (s < 30 * 86400) return rtf.format(-Math.floor(s / 86400), "day");
    if (s < 365 * 86400)
      return rtf.format(-Math.floor(s / (30 * 86400)), "month");
    return new Date(ms).toLocaleDateString(lang === "fa" ? "fa" : "en", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  }
  function timeEl(iso, cls) {
    const el = h("time", {
      class: cls || "la-time",
      datetime: iso,
      "data-ts": iso,
      title: new Date(iso).toLocaleString(lang === "fa" ? "fa" : "en"),
    });
    el.textContent = rel(iso);
    return el;
  }
  function tickTimes() {
    root.querySelectorAll("time[data-ts]").forEach((el) => {
      el.textContent = rel(el.dataset.ts);
    });
  }

  // ───────────── item text per kind ─────────────
  function itemText(it) {
    const m = it.meta || {};
    if (it.platform === "github") {
      const repo = (m.repo || "").split("/").pop() || "GitHub";
      if (it.kind === "repo") return t("created", repo);
      if (it.kind === "release") return t("released", m.tag, repo);
      if (it.kind === "pr") return t("pr", it.text || "");
      if (it.text) return it.text;
      // fallback when payload is sparse: build a label from meta
      return (
        t("push", repo) +
        (m.branch ? " on " + m.branch : "") +
        (m.sha ? "  #" + m.sha : "")
      );
    }
    if (it.text) return it.text;
    return it.platform === "instagram" ? t("reel") : t("post");
  }
  function itemMeta(it) {
    const m = it.meta || {};
    if (it.platform === "github")
      return [(m.repo || "").split("/").pop(), m.branch]
        .filter(Boolean)
        .join(" · ");
    return NAMES[it.platform];
  }

  // ───────────── card bodies ─────────────
  function skeleton() {
    return h(
      "div",
      { class: "la-skel", "aria-hidden": "true" },
      h("i"),
      h("i"),
      h("i"),
      h("i"),
    );
  }

  function notice(kind, key, p) {
    const profile =
      (p && p.profileUrl) ||
      root.querySelector(`[data-platform="${key}"]`).dataset.profile ||
      "";
    const reason = p && p.reason && T[lang].errReasons[p.reason];
    const title =
      kind === "error"
        ? t("errTitle")
        : kind === "empty"
          ? t("emptyTitle")
          : t("offTitle");
    const body =
      kind === "error"
        ? reason || t("errBody")
        : kind === "empty"
          ? t("emptyBody")
          : t("offBody");
    const actions = h("div", { class: "la-actions" });
    if (kind === "error")
      actions.append(
        h(
          "button",
          {
            type: "button",
            class: "la-btn",
            onclick: () => load({ manual: true }),
          },
          t("retry"),
        ),
      );
    if (key === "x" && kind !== "empty" && profile)
      actions.append(
        h(
          "button",
          {
            type: "button",
            class: "la-btn",
            onclick: (e) =>
              loadXEmbed(e.currentTarget.closest(".la-body"), profile),
          },
          t("loadX"),
        ),
      );
    if (profile)
      actions.append(
        link(profile, "la-btn", t("openProfile") + " " + NAMES[key]),
      );
    return h(
      "div",
      { class: "la-note", "data-kind": kind },
      h("h4", { text: title }),
      h("p", { text: body }),
      actions.children.length ? actions : null,
    );
  }

  let xScript = null;
  function loadXEmbed(container, profile) {
    const handle = profile.replace(/\/+$/, "").split("/").pop();
    if (!/^[A-Za-z0-9_]{1,15}$/.test(handle)) return;
    container.replaceChildren(
      h(
        "div",
        { class: "la-embed" },
        h(
          "a",
          {
            class: "twitter-timeline",
            "data-theme": "dark",
            "data-height": "320",
            "data-chrome": "noheader nofooter transparent",
            href: `https://twitter.com/${handle}?ref_src=twsrc%5Etfw`,
          },
          `Posts by @${handle}`,
        ),
      ),
    );
    if (window.twttr && window.twttr.widgets) {
      window.twttr.widgets.load(container);
      return;
    }
    if (!xScript) {
      xScript = document.createElement("script");
      xScript.async = true;
      xScript.src = "https://platform.twitter.com/widgets.js";
      document.head.append(xScript);
    }
  }

  /** GitHub-style contribution grid: 53 columns × 7 rows, oldest → newest left→right. */
  function contribGrid(weeks) {
    const total = weeks.reduce((a, w) => a + w.reduce((s, v) => s + v, 0), 0);
    const max = Math.max(1, ...weeks.flat());
    const MONTHS = [
      "Jan",
      "Feb",
      "Mar",
      "Apr",
      "May",
      "Jun",
      "Jul",
      "Aug",
      "Sep",
      "Oct",
      "Nov",
      "Dec",
    ];
    const grid = h("div", {
      class: "la-grid-contrib",
      role: "img",
      "aria-label": total ? t("contrib", total) : t("contribNone"),
    });
    const labels = h("div", { class: "la-contrib-months" });
    let lastLabel = "";
    weeks.forEach((col, wi) => {
      const cells = h("div", { class: "la-contrib-col" });
      col.forEach((v, di) => {
        const lvl = v === 0 ? 0 : Math.min(4, Math.ceil((v / max) * 4));
        const cell = h("i", {
          class: "lv" + lvl,
          title: v + " · " + di + " days ago",
        });
        cells.append(cell);
      });
      grid.append(cells);
      // Month label under first column of each new month
      const colDate = new Date(
        Date.now() - (weeks.length - 1 - wi) * 7 * 864e5,
      );
      const m = MONTHS[colDate.getMonth()];
      if (m !== lastLabel) {
        const idx = labels.querySelectorAll("span").length;
        labels.append(
          h("span", {
            class: "la-contrib-m",
            style: `margin-left:${idx === 0 ? 0 : 5 * 13}px`,
            text: m,
          }),
        );
        lastLabel = m;
      }
    });
    return h(
      "div",
      { class: "la-contrib" },
      h(
        "div",
        { class: "la-contrib-head" },
        labels,
        h(
          "div",
          { class: "la-contrib-legend" },
          h("span", { text: "Less" }),
          [0, 1, 2, 3, 4].map((i) => h("i", { class: "lv" + i })),
          h("span", { text: "More" }),
        ),
      ),
      grid,
      h("div", {
        class: "la-pulse-label",
        text: total ? t("contrib", total) : t("contribNone"),
      }),
    );
  }

  function renderGithub(p) {
    const c = p.items.find((i) => i.kind === "commit") || p.items[0];
    const m = c.meta || {};
    const act = p.meta && toWeeks(p.meta);
    const avatar = asset(p.meta && p.meta.avatar);
    return h(
      "div",
      {
        class: "la-body-inner",
        style: "display:flex;flex-direction:column;gap:12px;flex:1",
      },
      h(
        "div",
        { class: "la-commit" },
        avatar
          ? h("img", {
              class: "la-avatar",
              src: avatar,
              alt: "",
              width: 44,
              height: 44,
              loading: "lazy",
              decoding: "async",
              referrerpolicy: "no-referrer",
            })
          : null,
        h(
          "div",
          { style: "min-width:0" },
          link(
            m.repoUrl,
            "la-repo",
            m.repo ? m.repo.split("/").pop() : "GitHub",
          ),
          h(
            "div",
            { class: "la-time" },
            c.kind === "commit" ? t("latestCommit") + " · " : "",
            timeEl(c.date),
          ),
        ),
      ),
      h("p", { class: "la-text" }, link(c.url, null, itemText(c))),
      h(
        "div",
        { class: "la-meta" },
        m.branch ? h("span", { class: "la-tag" }, m.branch) : null,
        m.sha ? link(c.url, "la-tag", m.sha) : null,
        m.commitCount > 1
          ? h("span", { class: "la-tag" }, t("commits", m.commitCount))
          : null,
      ),
      act ? contribGrid(act.weeks) : null,
    );
  }

  function postBody(it, key) {
    const thumb = asset(it.thumb);
    return h(
      "div",
      { style: "display:flex;flex-direction:column;gap:12px;flex:1" },
      thumb
        ? h("img", {
            class: "la-media",
            src: thumb,
            alt: t("mediaAlt"),
            width: 640,
            height: 360,
            loading: "lazy",
            decoding: "async",
            referrerpolicy: "no-referrer",
          })
        : null,
      it.text ? h("p", { class: "la-text" }, it.text) : null,
      h(
        "div",
        { class: "la-meta" },
        timeEl(it.date),
        link(
          it.url,
          "la-link",
          key === "telegram" ? t("openMessage") : t("openPost"),
        ),
      ),
    );
  }

  function renderIg(p) {
    const items = p.items.slice(0, 6);
    return h(
      "div",
      { style: "display:flex;flex-direction:column;gap:12px;flex:1" },
      h(
        "div",
        { class: "la-ig-grid" },
        items.map((it) => {
          const th = asset(it.thumb);
          const label = (it.text || t("reel")) + " — " + rel(it.date);
          return link(
            it.url,
            "la-ig-cell",
            [
              th
                ? h("img", {
                    src: th,
                    alt: "",
                    width: 200,
                    height: 200,
                    loading: "lazy",
                    decoding: "async",
                    referrerpolicy: "no-referrer",
                  })
                : h("span", { class: "la-ig-ph" }, icon("image")),
              h(
                "span",
                { class: "la-ig-date", "aria-hidden": "true" },
                rel(it.date),
              ),
            ],
            { "aria-label": label },
          );
        }),
      ),
      items[0].text
        ? h(
            "p",
            { class: "la-text", style: "-webkit-line-clamp:2" },
            items[0].text,
          )
        : null,
      h("div", { class: "la-meta" }, timeEl(items[0].date)),
    );
  }

  const RENDER = {
    github: renderGithub,
    telegram: (p) => postBody(p.items[0], "telegram"),
    x: (p) => postBody(p.items[0], "x"),
    instagram: renderIg,
  };

  function renderCard(key) {
    const card = root.querySelector(`[data-platform="${key}"]`);
    const body = card.querySelector(".la-body");
    const chips = card.querySelector(".la-chips");
    chips.replaceChildren();
    const foot = card.querySelector(".la-foot");
    foot.replaceChildren();
    const sub = card.querySelector(".la-card-sub");
    let node,
      p = state.data && state.data.platforms && state.data.platforms[key];
    if (!state.data) node = skeleton();
    else if (!p) node = notice("error", key);
    else if (p.status === "ok" && p.items && p.items.length)
      node = RENDER[key](p);
    else if (p.status === "empty" || p.status === "ok")
      node = notice("empty", key, p);
    else if (p.status === "not_configured") node = notice("off", key, p);
    else node = notice("error", key, p);
    body.replaceChildren(node);
    card.setAttribute("aria-busy", state.data ? "false" : "true");

    const profile = (p && p.profileUrl) || card.dataset.profile;
    if (p && p.stale)
      chips.append(h("span", { class: "la-chip", text: t("cachedChip") }));
    if (p && p.meta && p.meta.curated)
      chips.append(h("span", { class: "la-chip", text: t("curated") }));
    if (profile) {
      foot.append(
        link(
          profile,
          "la-link",
          key === "telegram" ? t("openChannel") : t("openProfile"),
        ),
      );
      try {
        sub.textContent =
          key === "github"
            ? "@" + GH_USER
            : new URL(profile).pathname.replace(/^\/+|\/+$/g, "") ||
              new URL(profile).host;
      } catch (e) {
        /* ignore */
      }
    }
    if (key === "github" && p && p.items && p.items[0] && p.items[0].meta)
      foot.append(link(p.items[0].meta.repoUrl, "la-link", t("viewRepo")));
  }

  // ───────────── timeline ─────────────
  function renderTimeline() {
    const list = root.querySelector(".la-tl");
    const filters = root.querySelector(".la-filters");
    const moreWrap = root.querySelector(".la-more-wrap");
    const all = (state.data && state.data.timeline) || [];
    const present = PLATFORMS.filter((k) => all.some((i) => i.platform === k));
    if (state.filter !== "all" && !present.includes(state.filter))
      state.filter = "all";
    filters.replaceChildren(
      ...(present.length > 1 ? ["all", ...present] : []).map((k) =>
        h(
          "button",
          {
            type: "button",
            class: "la-filter",
            "aria-pressed": String(state.filter === k),
            onclick: () => {
              state.filter = k;
              state.expanded = false;
              renderTimeline();
            },
          },
          k === "all" ? t("all") : NAMES[k],
        ),
      ),
    );
    if (!state.data) {
      list.replaceChildren(
        h("li", { class: "la-item", "aria-hidden": "true" }, skeleton()),
      );
      moreWrap.replaceChildren();
      return;
    }
    const rows = all.filter(
      (i) => state.filter === "all" || i.platform === state.filter,
    );
    const shown = state.expanded ? rows : rows.slice(0, 8);
    if (!rows.length) {
      list.replaceChildren(
        h("li", { class: "la-empty-tl", text: t("tlEmpty") }),
      );
      moreWrap.replaceChildren();
      return;
    }
    list.replaceChildren(
      ...shown.map((it) => {
        const th = asset(it.thumb);
        return h(
          "li",
          { class: "la-item", "data-platform": it.platform },
          h("span", { class: "la-item-ico" }, icon(it.platform)),
          h(
            "div",
            { class: "la-item-main" },
            link(it.url, "la-item-link", itemText(it)),
            h(
              "div",
              { class: "la-item-meta" },
              h("span", {
                text:
                  NAMES[it.platform] +
                  (itemMeta(it) && it.platform === "github"
                    ? " · " + itemMeta(it)
                    : ""),
              }),
              timeEl(it.date, "la-time"),
            ),
          ),
          th && it.platform !== "github"
            ? h("img", {
                class: "la-thumb",
                src: th,
                alt: "",
                width: 52,
                height: 52,
                loading: "lazy",
                decoding: "async",
                referrerpolicy: "no-referrer",
              })
            : null,
        );
      }),
    );
    if (rows.length > 8) {
      moreWrap.replaceChildren(
        h(
          "button",
          {
            type: "button",
            class: "la-btn la-more",
            "aria-expanded": String(state.expanded),
            onclick: () => {
              state.expanded = !state.expanded;
              renderTimeline();
            },
          },
          state.expanded ? t("less") : t("more"),
        ),
      );
    } else {
      moreWrap.replaceChildren();
    }
  }

  function renderAll() {
    renderTimeline();
  }

  // ───────────── data loading ─────────────
  async function githubDirect() {
    const key = "la:gh:" + GH_USER;
    try {
      const c = JSON.parse(sessionStorage.getItem(key));
      if (c && Date.now() - c.at < 10 * 60 * 1000) return c.v;
    } catch (e) {
      /* ignore */
    }
    const res = await fetch(
      `https://api.github.com/users/${encodeURIComponent(GH_USER)}/events/public?per_page=100`,
      { headers: { Accept: "application/vnd.github+json" } },
    );
    if (!res.ok) {
      const e = new Error("github");
      e.reason =
        res.status === 403 || res.status === 429 ? "rate_limited" : "upstream";
      throw e;
    }
    const events = await res.json();
    const DAY = 864e5,
      NOW = Date.now(),
      WEEK = 7 * DAY;
    // 53 weekly buckets, oldest → newest
    const weeks = Array.from({ length: 53 }, () => new Array(7).fill(0));
    const items = [];
    let avatar = null;
    for (const ev of events) {
      const ts = Date.parse(ev.created_at);
      if (!ts || !ev.repo) continue;
      avatar = avatar || (ev.actor && ev.actor.avatar_url);
      if (ev.type !== "PushEvent") continue;
      const p = ev.payload || {},
        cs = p.commits || [],
        last = cs[cs.length - 1],
        sha = (last && last.sha) || p.head;
      if (!sha) continue;
      const n = Number(p.size) || cs.length || 1;
      const wi = Math.floor((NOW - ts) / WEEK);
      if (wi >= 0 && wi < 53) {
        const di = 6 - ((Math.floor((NOW - ts) / DAY) - wi * 7) % 7);
        weeks[49 - wi][Math.max(0, Math.min(6, di))] += n;
      }
      const repoFull = ev.repo.name;
      const branch = String(p.ref || "").replace(/^refs\/heads\//, "") || null;
      const lastMsg = last ? String(last.message || "").trim() : "";
      const label = lastMsg
        ? lastMsg.split("\n")[0].slice(0, 200)
        : "Push to " + repoFull + (branch ? " on " + branch : "");
      if (items.length < 8)
        items.push({
          id: "gh-" + ev.id,
          platform: "github",
          kind: "commit",
          text: label,
          url: `https://github.com/${repoFull}/commit/${sha}`,
          date: new Date(ts).toISOString(),
          meta: {
            repo: repoFull,
            repoUrl: "https://github.com/" + repoFull,
            branch,
            sha: sha.slice(0, 7),
            commitCount: n,
          },
        });
    }
    const total = weeks.flat().reduce((a, b) => a + b, 0);
    const v = {
      status: items.length ? "ok" : "empty",
      profileUrl: "https://github.com/" + GH_USER,
      items,
      meta: {
        avatar: avatar
          ? avatar + (avatar.includes("?") ? "&" : "?") + "s=96"
          : null,
        activity: { weeks, total },
      },
    };
    try {
      sessionStorage.setItem(key, JSON.stringify({ at: Date.now(), v }));
    } catch (e) {
      /* ignore */
    }
    return v;
  }

  /** Normalise GitHub activity meta from either source (API or direct) into 53×7 weeks. */
  function toWeeks(meta) {
    if (!meta) return null;
    const act = meta.activity;
    if (act && Array.isArray(act.weeks) && act.weeks.length === 53) {
      return {
        weeks: act.weeks,
        total: act.total || act.weeks.flat().reduce((a, b) => a + b, 0),
      };
    }
    // Old API shape: 14 days → pad into 53 weeks (most days will be zero)
    if (act && Array.isArray(act.days)) {
      const weeks = Array.from({ length: 53 }, () => new Array(7).fill(0));
      const days = act.days; // oldest first, 14 entries
      const DAY = 864e5,
        NOW = Date.now(),
        WEEK = 7 * DAY;
      for (let i = 0; i < days.length; i++) {
        const idx = days.length - 1 - i; // 0 = today
        const wi = Math.floor(idx / 7);
        if (wi >= 0 && wi < 53) {
          const di = 6 - (idx % 7);
          weeks[52 - wi][Math.max(0, Math.min(6, di))] += days[i] || 0;
        }
      }
      return { weeks, total: days.reduce((a, b) => a + b, 0) };
    }
    return null;
  }

  async function fetchData() {
    if (API) {
      try {
        const res = await fetch(API + "/api/activity", {
          headers: { Accept: "application/json" },
        });
        if (!res.ok) throw new Error("http " + res.status);
        const data = await res.json();
        // GitHub-only mode: strip non-GitHub platforms and filter timeline
        const gh = data.platforms && data.platforms.github;
        const timeline = (data.timeline || []).filter(
          (i) => i.platform === "github",
        );
        return {
          platforms: { github: gh || { status: "error", items: [] } },
          timeline,
        };
      } catch (e) {
        // API down or CORS-blocked → fall back to GitHub's public API directly.
        const platforms = {};
        try {
          platforms.github = await githubDirect();
        } catch (err) {
          platforms.github = { status: "error", reason: err.reason, items: [] };
        }
        return {
          platforms,
          timeline:
            platforms.github.status === "ok" ? platforms.github.items : [],
        };
      }
    }
    // No API configured: GitHub straight from its public API.
    const platforms = {};
    try {
      platforms.github = await githubDirect();
    } catch (e) {
      platforms.github = { status: "error", reason: e.reason, items: [] };
    }
    const timeline =
      platforms.github.status === "ok" ? platforms.github.items : [];
    return { platforms, timeline };
  }

  async function load({ manual } = {}) {
    if (state.loading) return;
    if (manual) {
      if (Date.now() - state.lastManual < COOLDOWN_MS && state.data) return;
      state.lastManual = Date.now();
    }
    state.loading = true;
    try {
      state.data = await fetchData();
      state.apiDown = false;
      state.everOk = true;
      state.fetchedAt = Date.now();
    } catch (e) {
      state.apiDown = true;
      if (!state.data) {
        // The API is unreachable on first load: still try GitHub directly so the section is not empty.
        const platforms = {};
        try {
          platforms.github = await githubDirect();
        } catch (err) {
          platforms.github = { status: "error", reason: err.reason, items: [] };
        }
        state.data = {
          platforms,
          timeline:
            platforms.github.status === "ok" ? platforms.github.items : [],
        };
        state.fetchedAt = Date.now();
      }
    } finally {
      state.loading = false;
      renderAll();
      const sr = root.querySelector(".la-sr[role=status]");
      if (sr && manual) sr.textContent = t("refreshed");
    }
  }

  // ───────────── static text + language ─────────────
  function applyStatic() {
    root.querySelectorAll("[data-la]").forEach((el) => {
      const v = T[lang][el.dataset.la];
      if (typeof v === "string") el.textContent = v;
    });
    root.querySelectorAll("[data-la-html]").forEach((el) => {
      const v = T[lang][el.dataset.laHtml];
      if (typeof v === "string") el.innerHTML = v;
    });
    document.querySelectorAll('[data-la="navLabel"]').forEach((el) => {
      el.textContent = T[lang].navLabel;
    });
    const f = root.querySelector(".la-filters");
    if (f) f.setAttribute("aria-label", t("filterBy"));
  }
  new MutationObserver(() => {
    const n = document.documentElement.lang === "fa" ? "fa" : "en";
    if (n !== lang) {
      lang = n;
      applyStatic();
      renderAll();
    }
  }).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["lang"],
  });
  applyStatic();
  document.querySelectorAll('[data-la="navLabel"]').forEach((el) => {
    el.textContent = T[lang].navLabel;
  });

  renderAll();

  // ───────────── scheduling: nothing is fetched until the section is near the viewport ─────────────
  let started = false;
  // data refreshes every REFRESH_MS; relative labels tick every minute
  let lastLoad = 0;
  function start2() {
    if (started) return;
    started = true;
    load();
    lastLoad = Date.now();
    setInterval(() => {
      if (document.hidden) return;
      tickTimes();
      if (Date.now() - lastLoad >= REFRESH_MS) {
        lastLoad = Date.now();
        load();
      }
    }, 60 * 1000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && Date.now() - lastLoad >= REFRESH_MS) {
        lastLoad = Date.now();
        load();
      }
    });
  }
  // Section is at the top of the page: load immediately.
  start2();
})();
