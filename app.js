import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm";

const SUPABASE_URL = "https://hlsinxjatauwtkhtwgjc.supabase.co";
const SUPABASE_KEY = "sb_publishable_AVrObvy3Pyj4omZtd5ZcVA_zd6YDkL0";

const db = createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const when = (d) => (d ? new Date(d).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "not set");

const S = { biz: localStorage.getItem("lai_biz"), list: [], view: "overview", booted: false };
const NAV = [
  ["overview", "Overview"],
  ["research", "AI Research"],
  ["strategy", "Marketing Strategy"],
  ["campaigns", "Campaign Manager"],
  ["creative", "Ad Creative Studio"],
  ["video", "Videos"],
  ["accounts", "Social Accounts"],
  ["calendar", "Publishing Calendar"],
  ["analytics", "Analytics"],
  ["agents", "AI Agent Activity"],
  ["settings", "Settings"],
  ["assistant", "Assistant Access"],
];

let toastTimer = null;
function toast(msg) {
  const t = $("#toast");
  if (!t) return;
  t.textContent = String(msg ?? "");
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2400);
}

const must = (res) => {
  if (!res) throw new Error("Empty response from Supabase.");
  if (res.error) throw res.error;
  return res.data;
};

const rows = async (t, n = 30, f, orderCol = "created_at", asc = false) => {
  let q = db.from(t).select("*").eq("business_id", S.biz);
  if (f) q = f(q);
  if (orderCol) q = q.order(orderCol, { ascending: asc });
  if (n) q = q.limit(n);
  return must(await q);
};

const count = async (t, f) => {
  let q = db.from(t).select("id", { count: "exact", head: true }).eq("business_id", S.biz);
  if (f) q = f(q);
  const r = await q;
  if (r.error) throw r.error;
  return r.count ?? 0;
};

const empty = (msg) => `<p class="dim">${esc(msg)}</p>`;
const tag = (s) => `<span class="tag">${esc(s)}</span>`;
const btn = (label, act, id, cls = "", arg = "") =>
  `<button class="${cls}" data-act="${esc(act)}" data-id="${esc(id)}" data-arg="${esc(arg)}">${label}</button>`;

const V = {
  async overview() {
    const [rs, st, ca, as, rev1, rev2, rev3, pub1, po, ins, hold] = await Promise.all([
      count("lai_research_reports"),
      count("lai_strategies"),
      count("lai_campaigns"),
      count("lai_generated_assets"),
      count("lai_strategies", (q) => q.in("status", ["draft", "needs_review"])),
      count("lai_campaigns", (q) => q.eq("status", "awaiting_approval")),
      count("lai_publishing_queue", (q) => q.eq("status", "pending_approval")),
      count("lai_publishing_queue", (q) => q.in("status", ["approved", "ready_to_post"])),
      count("lai_published_posts"),
      count("lai_marketing_insights"),
      rows("lai_publishing_queue", 5, (q) => q.in("status", ["approved", "ready_to_post"])),
    ]);
    const steps = [
      ["Research", rs],
      ["Analyse", st],
      ["Plan", ca],
      ["Create", as],
      ["Review", rev1 + rev2 + rev3],
      ["Publish", pub1],
      ["Monitor", po],
      ["Learn", ins],
    ];
    const wait = rev1 + rev2 + rev3 + pub1;
    return `<h1>${wait ? `${wait} waiting for you` : "Nothing waiting for you"}</h1>
      <p class="dim">${wait ? "Approve strategies and campaigns, then post what is ready." : "The loop is idle. Run research to start the next cycle."}</p>
      <ul class="loop">${steps.map(([n, c]) => `<li class="${c ? "has" : ""}"><span>${esc(n)}</span><span class="n">${c}</span></li>`).join("")}</ul>
      ${
        hold.length
          ? `<h2>Ready to post</h2>${hold
              .map((q) => `<div class="row"><div class="t">${tag(q.platform)}${esc((q.caption || "").slice(0, 90))}</div></div>`)
              .join("")}<a href="#calendar" style="color:var(--lime)">Open the queue</a>`
          : ""
      }`;
  },
  async research() {
    const r = await rows("lai_research_reports");
    return `<h1>AI Research</h1>${
      r.length
        ? r
            .map(
              (x) =>
                `<div class="row"><div class="t">${esc(x.topic)}</div><div class="m">${esc((x.summary || "").slice(0, 220))}</div><div class="m">${when(x.created_at)}, ${(x.sources || []).length} sources</div></div>`
            )
            .join("")
        : empty("No research yet. The research agent arrives in Phase 4.")
    }`;
  },
  async strategy() {
    const r = await rows("lai_strategies");
    return `<h1>Marketing Strategy</h1>${
      r.length
        ? r
            .map(
              (x) =>
                `<div class="row"><div class="t">${esc(x.name)}</div><div class="m">${tag(x.status)}${x.quality_score != null ? tag("score " + x.quality_score) : ""}${tag(x.objective)}</div><div class="m">${esc(x.advertising_angle || "")}</div>
      ${["draft", "needs_review"].includes(x.status) ? btn("Approve", "strat", x.id, "p", "approve") + btn("Reject", "strat", x.id, "", "reject") : ""}${x.status === "approved" ? btn("Send to creative studio", "strat", x.id, "p", "send_to_studio") : ""}</div>`
            )
            .join("")
        : empty("No strategies yet.")
    }`;
  },
  async campaigns() {
    const r = await rows("lai_campaigns");
    return `<h1>Campaign Manager</h1>${
      r.length
        ? r
            .map(
              (x) =>
                `<div class="row"><div class="t">${esc(x.name)}</div><div class="m">${tag(x.status)}${(x.platforms || []).map(tag).join("")}</div><div class="m">${esc(x.angle || "")}</div>
      ${x.status === "awaiting_approval" ? btn("Approve", "camp", x.id, "p", "approved") + btn("Reject", "camp", x.id, "", "rejected") : ""}</div>`
            )
            .join("")
        : empty("No campaigns yet. Send an approved strategy to the creative studio.")
    }`;
  },
  async creative() {
    const r = await rows("lai_generated_assets");
    return `<h1>Ad Creative Studio</h1>${
      r.length
        ? r
            .map(
              (x) =>
                `<div class="row"><div class="t">${tag(x.asset_type)}${tag(x.status)}</div><div class="m">${esc(x.format || "")} ${esc(x.storage_path || "")}</div></div>`
            )
            .join("")
        : empty("No creatives yet. Image and script generation arrives in Phase 4.")
    }`;
  },
  async video() {
    const [campaigns, result] = await Promise.all([
      rows("lai_campaigns", 30),
      db.functions.invoke("lai-video", { body: { action: "list", business_id: S.biz } }),
    ]);
    if (result.error || result.data?.error) throw new Error(result.data?.error || result.error.message);
    const videos = result.data?.videos || [];
    const job = localStorage.getItem("lai_video_job");
    return `<h1>Video Production</h1>
      <p class="dim">Generate from an approved campaign script. Free providers only — LINEUP AI will not switch to a paid model.</p>
      ${job ? `<div class="row"><div class="t">A video job is in progress</div>${btn("Check generation status", "checkVideo", job, "p")}</div>` : ""}
      <h2>Approved campaigns</h2>
      ${campaigns.length ? campaigns.map(x => `<div class="row"><div class="t">${esc(x.name)}</div><div class="m">${tag(x.status)}</div>${btn("Generate free 30-second video", "generateVideo", x.id, "p")}</div>`).join("") : empty("No campaigns found for this business.")}
      <h2>Generated videos</h2>
      ${videos.length ? videos.map(x => `<div class="row"><div class="t">${tag(x.status)} ${esc(x.format || "video")}</div>${x.video_url ? `<video controls playsinline preload="metadata" style="width:100%;max-width:520px;border-radius:12px" src="${esc(x.video_url)}"></video>` : ""}<div class="m">${esc(x.storage_path || "")}</div></div>`).join("") : empty("No finished videos yet.")}
    `;
  },
  async accounts() {
    const r = await rows("lai_social_accounts");
    const plats = ["instagram", "facebook", "youtube", "tiktok", "x", "linkedin", "threads", "pinterest"];
    return `<h1>Social Accounts</h1>${
      r.length
        ? r
            .map(
              (x) =>
                `<div class="row"><div class="t">${tag(x.platform)}${esc(x.handle || x.account_name || "unnamed")}</div><div class="m">${esc(x.connection_mode)}, ${esc(x.status)}</div></div>`
            )
            .join("")
        : empty("No accounts yet. Add the ones you post to by hand.")
    }
      <h2>Add an account</h2><select id="np">${plats.map((p) => `<option value="${esc(p)}">${esc(p)}</option>`).join("")}</select> <input id="nh" placeholder="@handle"> ${btn("Add account", "acct", "", "p")}`;
  },
  async calendar() {
    const q = await rows("lai_publishing_queue", 60);
    const g = (f) => q.filter((x) => f.includes(x.status));
    const item = (x, acts) =>
      `<div class="row"><div class="t">${tag(x.platform)}${esc(x.caption || "(no caption)")}</div><div class="m">${(x.hashtags || []).map((h) => "#" + esc(h)).join(" ")}</div><div class="m">${x.scheduled_for ? "Best time: " + when(x.scheduled_for) : "No time set"}</div>${acts}</div>`;
    const sec = (t, a, f) => `<h2>${esc(t)}</h2>${a.length ? a.map(f).join("") : empty("None")}`;
    return `<h1>Publishing Calendar</h1>
      ${sec("Waiting for approval", g(["pending_approval"]), (x) => item(x, btn("Approve for posting", "qok", x.id, "p")))}
      ${sec("Ready to post", g(["approved", "ready_to_post"]), (x) =>
        item(
          x,
          btn("Copy caption", "copy", x.id, "", (x.caption || "") + "\n\n" + (x.hashtags || []).map((h) => "#" + h).join(" ")) +
            btn("I posted it", "posted", x.id, "p")
        )
      )}
      ${sec("Posted", g(["posted"]), (x) => item(x, x.posted_url ? `<a style="color:var(--lime)" href="${esc(x.posted_url)}" target="_blank" rel="noopener noreferrer">View post</a>` : ""))}`;
  },
  async analytics() {
    const m = await rows("lai_campaign_metrics", 500, null, "captured_at", false);
    const sum = (k) => m.reduce((a, x) => a + Number(x[k] || 0), 0);
    const f = [
      ["Views", "views"],
      ["Reach", "reach"],
      ["Likes", "likes"],
      ["Comments", "comments"],
      ["Shares", "shares"],
      ["Link clicks", "link_clicks"],
      ["Sign-ups", "registrations"],
    ];
    return `<h1>Analytics</h1>${
      m.length
        ? `<div class="grid">${f.map(([l, k]) => `<div><div class="big">${sum(k).toLocaleString()}</div><div class="dim">${esc(l)}</div></div>`).join("")}</div><h2>Latest entries</h2>${m
            .slice(0, 15)
            .map(
              (x) =>
                `<div class="row"><div class="m">${when(x.captured_at)} ${tag(x.source)} ${Number(x.views || 0).toLocaleString()} views, ${Number(x.registrations || 0).toLocaleString()} sign-ups</div></div>`
            )
            .join("")}`
        : empty("No results yet. Once you post, add the numbers here or let the platform sync fill them.")
    }`;
  },
  async agents() {
    const r = await rows("lai_agent_runs", 40);
    return `<h1>AI Agent Activity</h1>${
      r.length
        ? r
            .map(
              (x) =>
                `<div class="row"><div class="t">${tag(x.agent)}${esc(x.action)} ${tag(x.status)}</div><div class="m">${when(x.created_at)}${x.latency_ms ? ", " + x.latency_ms + " ms" : ""}</div>${x.error ? `<div class="err m">${esc(x.error)}</div>` : ""}</div>`
            )
            .join("")
        : empty("No agent activity yet.")
    }`;
  },
  async settings() {
    const s = must(await db.from("lai_business_settings").select("*").eq("business_id", S.biz).maybeSingle());
    const b = S.list.find((x) => x.id === S.biz);
    if (!s) return `<h1>Settings</h1>${empty("No settings row for this business.")}`;
    const sw = (k, l, d) =>
      `<div class="sw"><div>${esc(l)}<div class="m dim">${esc(d)}</div></div><input type="checkbox" data-set="${esc(k)}" ${s[k] ? "checked" : ""} style="width:24px;height:24px;accent-color:#b8f52e"></div>`;
    return `<h1>Settings</h1><p class="dim">${esc(b?.name || "")}</p>
      ${sw("paused", "Pause all automation", "Nothing runs on its own while this is on")}
      ${sw("auto_publish", "Auto-publish", "Skip the manual posting step where a platform is connected")}
      ${sw("daily_research", "Daily research", "")}${sw("daily_concepts", "Daily ad concepts", "")}${sw("daily_analytics", "Daily analytics", "")}${sw("weekly_review", "Weekly review", "")}
      <div class="sw"><div>Runs per day<div class="m dim">Keeps free-tier usage in check</div></div><input type="number" min="0" max="500" value="${Number(s.max_runs_per_day ?? 0)}" data-set="max_runs_per_day" style="width:90px"></div>
      <button data-act="out">Sign out</button>`;
  },
};

const A = {
  async strat(id, a) {
    const { data, error } = await db.functions.invoke("lai-strategist", { body: { action: a, id } });
    if (error || data?.error) throw new Error(data?.error || error.message);
    if (a === "send_to_studio" && data?.campaign_id) {
      await db.from("lai_campaigns").update({ business_id: S.biz }).eq("id", data.campaign_id);
    }
    toast(a === "approve" ? "Approved" : a === "reject" ? "Rejected" : "Sent to creative studio");
  },
  async camp(id, st) {
    must(await db.from("lai_campaigns").update({ status: st, updated_at: new Date().toISOString() }).eq("id", id));
    toast(st === "approved" ? "Approved" : "Rejected");
  },
  async qok(id) {
    const { data: userData } = await db.auth.getUser();
    const uid = userData?.user?.id ?? null;
    must(
      await db
        .from("lai_publishing_queue")
        .update({ status: "ready_to_post", publish_mode: "manual", approved_by: uid, approved_at: new Date().toISOString() })
        .eq("id", id)
    );
    toast("Moved to Ready to post");
  },
  async copy(_id, text) {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    toast("Caption copied");
    return false;
  },
  async posted(id) {
    const url = prompt("Paste the link to your post (or leave blank)");
    if (url === null) return false;
    const q = must(
      await db
        .from("lai_publishing_queue")
        .update({ status: "posted", posted_url: url.trim() || null, posted_at: new Date().toISOString() })
        .eq("id", id)
        .select()
        .single()
    );
    must(
      await db.from("lai_published_posts").insert({
        queue_id: id,
        campaign_id: q.campaign_id,
        platform: q.platform,
        post_url: url.trim() || null,
        business_id: S.biz,
        source: "manual",
      })
    );
    toast("Marked as posted");
  },
  async generateVideo(id) {
    const { data, error } = await db.functions.invoke("lai-video", { body: { campaign_id: id } });
    if (error || data?.error) throw new Error(data?.error || error.message);
    if (data?.job_id) localStorage.setItem("lai_video_job", data.job_id);
    toast("Free video job started. Check its status in a moment.");
  },
  async checkVideo(id) {
    const { data, error } = await db.functions.invoke("lai-video", { body: { action: "poll", job_id: id } });
    if (error || data?.error) throw new Error(data?.error || error.message);
    if (data?.status === "completed") {
      localStorage.removeItem("lai_video_job");
      toast("Your video is ready!");
    } else {
      toast("Still generating. Check again shortly.");
    }
  },
  async acct() {
    const np = $("#np");
    const nh = $("#nh");
    const h = nh ? nh.value.trim() : "";
    must(
      await db.from("lai_social_accounts").insert({
        business_id: S.biz,
        platform: np ? np.value : "instagram",
        handle: h || null,
        account_name: h || null,
        status: "connected",
        connection_mode: "manual",
      })
    );
    toast("Account added");
  },
  async out() {
    await db.auth.signOut();
    localStorage.removeItem("lai_biz");
    S.biz = null;
    S.list = [];
    login("Signed out.");
  },
};

function syncNav() {
  const h = location.hash.replace(/^#/, "");
  S.view = V[h] ? h : "overview";
  document.querySelectorAll("nav a").forEach((a) => {
    const active = a.dataset.v === S.view;
    a.classList.toggle("on", active);
    if (active) a.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  });
}

async function render() {
  const m = $("#main");
  if (!m) return;
  syncNav();
  m.innerHTML = empty("Loading");
  try {
    m.innerHTML = S.biz
      ? await V[S.view]()
      : "<h1>No business yet</h1>" + empty("Your account is not a member of any business. Ask an owner to add you.");
  } catch (e) {
    m.innerHTML = `<p class="err">${esc(e?.message || e)}</p>`;
  }
}

function shell() {
  const app = $("#app");
  if (!app) return;
  app.innerHTML = `<header><div class="logo">LINEUP <b>AI</b></div><select id="biz" aria-label="Business">${S.list
    .map((b) => `<option value="${esc(b.id)}" ${b.id === S.biz ? "selected" : ""}>${esc(b.name)}</option>`)
    .join("")}</select></header>
    <nav>${NAV.map(([v, l]) => `<a href="#${esc(v)}" data-v="${esc(v)}">${esc(l)}</a>`).join("")}</nav><main id="main"></main>`;

  const bizSel = $("#biz");
  if (bizSel) {
    bizSel.onchange = (e) => {
      S.biz = e.target.value || null;
      if (S.biz) localStorage.setItem("lai_biz", S.biz);
      else localStorage.removeItem("lai_biz");
      render();
    };
  }

  const main = $("#main");
  if (main && !main.dataset.bound) {
    main.dataset.bound = "1";
    main.addEventListener("click", async (e) => {
      const b = e.target.closest("button[data-act]");
      if (!b) return;
      const { act, id, arg } = b.dataset;
      if (!A[act]) return;
      b.disabled = true;
      try {
        const keep = await A[act](id, arg);
        if (keep !== false) await render();
      } catch (err) {
        toast("Failed: " + (err?.message || err));
      } finally {
        b.disabled = false;
      }
    });

    main.addEventListener("change", async (e) => {
      const k = e.target.dataset?.set;
      if (!k || !S.biz) return;
      const v = e.target.type === "checkbox" ? e.target.checked : Number(e.target.value);
      const { error } = await db.from("lai_business_settings").update({ [k]: v }).eq("business_id", S.biz);
      toast(error ? "Could not save: " + error.message : "Saved");
    });
  }

  if (!window.__laiHashBound) {
    window.__laiHashBound = true;
    window.addEventListener("hashchange", render);
  }
  render();
}

function login(msg = "") {
  const app = $("#app");
  if (!app) return;
  app.innerHTML = `<div class="login"><div class="logo" style="font-size:30px">LINEUP <b>AI</b></div><p class="dim">Sign in to run your marketing team.</p>
    <input id="em" type="email" placeholder="Email" autocomplete="username"><input id="pw" type="password" placeholder="Password" autocomplete="current-password">
    <p class="err" id="le">${esc(msg)}</p><button class="p" id="go">Sign in</button><button id="ml">Email me a sign-in link</button></div>`;

  const signIn = async () => {
    const email = $("#em")?.value.trim() || "";
    const password = $("#pw")?.value || "";
    if (!email || !password) return login("Enter both email and password.");
    const { error } = await db.auth.signInWithPassword({ email, password });
    if (error) return login(error.message);
    await boot();
  };

  $("#go").onclick = signIn;
  $("#pw").onkeydown = (e) => {
    if (e.key === "Enter") signIn();
  };
  $("#ml").onclick = async () => {
    const email = $("#em")?.value.trim() || "";
    if (!email) {
      $("#le").textContent = "Enter your email first.";
      return;
    }
    const { error } = await db.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: location.origin + location.pathname },
    });
    $("#le").textContent = error ? error.message : "Check your email for the link.";
  };
}

async function boot() {
  try {
    const { data, error } = await db.auth.getSession();
    if (error) return login(error.message);
    if (!data?.session) return login();

    try {
      S.list = must(await db.from("lai_businesses").select("id,name").order("name"));
      if (!S.list.some((b) => b.id === S.biz)) {
        S.biz = S.list[0]?.id || null;
        if (S.biz) localStorage.setItem("lai_biz", S.biz);
      }
    } catch (e) {
      return login(e?.message || "Could not load businesses.");
    }
    shell();
  } catch (e) {
    const app = $("#app");
    if (app) app.innerHTML = `<div class="login"><p class="err">Startup error: ${esc(e?.message || e)}</p></div>`;
  }
}

window.addEventListener("error", (e) => {
  toast("Error: " + (e.message || "Unexpected error"));
});
window.addEventListener("unhandledrejection", (e) => {
  toast("Error: " + (e.reason?.message || e.reason || "Unhandled promise rejection"));
});

db.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_OUT" || !session) {
    S.biz = null;
    S.list = [];
    login();
  } else if (event === "SIGNED_IN" && S.booted) {
    boot();
  }
});

S.booted = true;
window.LAI = { V, A, db, S, esc, tag, btn, rows, count, must, toast, when, empty, render };
await import("./extras.js?v=20261222-video-fix"); boot();
