const { V, A, db, S, esc, tag, btn, rows, must, toast, when, empty } = window.LAI;

const call = async (fn, body) => {
  const { data, error } = await db.functions.invoke(fn, { body: { ...body, business_id: S.biz } });
  let msg = data?.error || data?.reason;
  if (error && !msg) { try { msg = (await error.context.json()).error; } catch { msg = error.message; } }
  if (msg || error) throw new Error(msg || "Request failed");
  return data;
};
const plat = (p) => { const n = String(p).toLowerCase(); return n.includes("tik") ? "tiktok" : n.includes("insta") || n.includes("reel") ? "instagram" : n.includes("face") ? "facebook" : n.includes("you") || n.includes("short") ? "youtube" : ""; };

A.gen = async () => { toast("Researching and writing an ad, about a minute"); await call("lai-generate", {}); toast("New ad is ready for your review"); };
A.strat = async (id, a) => { await call("lai-strategist", { action: a, id }); toast({ approve: "Approved", reject: "Rejected", send_to_studio: "Sent to creative studio" }[a]); };
A.strategy = async (id, objective) => { toast("Building a strategy, up to 2 minutes"); const r = await call("lai-strategist", { action: "generate", objective, research_report_id: id }); toast(r.flagged_for_review ? "Strategy ready, needs your review" : "Strategy ready"); };
A.prep = async (id) => {
  const c = must(await db.from("lai_campaigns").select("platforms").eq("id", id).single());
  const s = must(await db.from("lai_advertising_scripts").select("id,caption,hashtags").eq("campaign_id", id).order("created_at", { ascending: false }).limit(1));
  if (!s.length) throw new Error("This campaign has no script yet");
  const have = must(await db.from("lai_publishing_queue").select("platform").eq("campaign_id", id)).map((x) => x.platform);
  const want = [...new Set((c.platforms?.length ? c.platforms : ["tiktok", "instagram", "youtube"]).map(plat).filter(Boolean))].filter((p) => !have.includes(p));
  if (!want.length) throw new Error("Posts were already prepared");
  must(await db.from("lai_publishing_queue").insert(want.map((p) => ({ campaign_id: id, script_id: s[0].id, platform: p, caption: s[0].caption, hashtags: s[0].hashtags, status: "pending_approval", publish_mode: "manual", business_id: S.biz }))));
  await db.from("lai_campaigns").update({ status: "ready" }).eq("id", id);
  toast(want.length + " posts prepared, approve them in the Calendar");
};
A.metrics = async (id) => {
  const t = prompt("Enter 6 numbers separated by commas: views, likes, comments, shares, link clicks, sign-ups");
  if (t === null) return false;
  const n = t.split(",").map((x) => Number(x.trim()) || 0);
  const p = must(await db.from("lai_published_posts").select("campaign_id").eq("id", id).single());
  must(await db.from("lai_campaign_metrics").insert({ published_post_id: id, campaign_id: p.campaign_id, business_id: S.biz, views: n[0] || 0, likes: n[1] || 0, comments: n[2] || 0, shares: n[3] || 0, link_clicks: n[4] || 0, registrations: n[5] || 0, source: "manual" }));
  toast("Results saved");
};

const overview = V.overview;
V.overview = async () => `<div>${btn("Run research and create an ad", "gen", "", "p")}</div>` + (await overview());

V.research = async () => {
  const r = await rows("lai_research_reports");
  return `<h1>AI Research</h1>${r.length ? r.map((x) => `<div class="row"><div class="t">${esc(x.topic)}</div><div class="m">${esc((x.summary || "").slice(0, 220))}</div><div class="m">${when(x.created_at)}, ${(x.sources || []).length} sources</div>
    ${btn("Strategy: win diners", "strategy", x.id, "", "customer_acquisition")}${btn("Strategy: win restaurants", "strategy", x.id, "", "partner_acquisition")}</div>`).join("") : empty("No research yet. Tap Run research and create an ad on the Overview.")}`;
};

V.campaigns = async () => {
  const r = await rows("lai_campaigns");
  const sc = r.length ? must(await db.from("lai_advertising_scripts").select("campaign_id,hook,caption").in("campaign_id", r.map((x) => x.id)).order("created_at", { ascending: false })) : [];
  return `<h1>Campaign Manager</h1>${r.length ? r.map((x) => { const s = sc.find((y) => y.campaign_id === x.id); return `<div class="row"><div class="t">${esc(x.name)}</div><div class="m">${tag(x.status)}${(x.platforms || []).map(tag).join("")}</div><div class="m">${esc(x.angle || "")}</div>
    ${s ? `<div class="m">Hook: ${esc(s.hook || "")}</div><div class="m">Caption: ${esc((s.caption || "").slice(0, 160))}</div>` : ""}
    ${x.status === "awaiting_approval" ? btn("Approve", "camp", x.id, "p", "approved") + btn("Reject", "camp", x.id, "", "rejected") : ""}${x.status === "approved" ? btn("Prepare posts", "prep", x.id, "p") : ""}</div>`; }).join("") : empty("No campaigns yet.")}`;
};

const analytics = V.analytics;
V.analytics = async () => {
  const p = await rows("lai_published_posts", 15);
  return (await analytics()) + `<h2>Add results for a post</h2>${p.length ? p.map((x) => `<div class="row"><div class="t">${tag(x.platform)}${when(x.published_at)}</div>${btn("Add results", "metrics", x.id, "p")}</div>`).join("") : empty("Posts you mark as posted will appear here.")}`;
};

A.posted = async (id) => {
  const url = prompt("Paste the link to your post (or leave blank)");
  if (url === null) return false;
  const now = new Date().toISOString();
  const q = must(await db.from("lai_publishing_queue").update({ status: "posted", posted_url: url || null, posted_at: now }).eq("id", id).select().single());
  must(await db.from("lai_published_posts").insert({ queue_id: id, campaign_id: q.campaign_id, platform: q.platform, post_url: url || null, published_at: now, business_id: S.biz, source: "manual" }));
  toast("Marked as posted");
};


// Video Production: campaign-backed generation through the lai-video Edge Function.
A.video = async () => {
  const picker = document.querySelector("#videoCampaign");
  const campaignId = picker?.value || "";
  if (!campaignId) throw new Error("Choose a campaign with an advertising script first.");
  toast("Sending the ad to the video generator…");
  const result = await call("lai-video", { campaign_id: campaignId });
  if (!result?.ok) throw new Error(result?.error || "Video generation did not complete.");
  toast("Video generated and saved to LINEUP AI.");
};

V.video = async () => {
  const campaigns = await rows("lai_campaigns", 50);
  const ids = campaigns.map((x) => x.id);
  const scripts = ids.length
    ? must(await db.from("lai_advertising_scripts").select("campaign_id,hook,created_at").in("campaign_id", ids).order("created_at", { ascending: false }))
    : [];
  const eligible = campaigns.filter((c) => scripts.some((s) => s.campaign_id === c.id));
  let videos = [];
  try {
    const listed = await call("lai-video", { action: "list" });
    videos = Array.isArray(listed?.videos) ? listed.videos : [];
  } catch (e) {
    // Keep the production screen usable even if listing is temporarily unavailable.
    console.warn("Could not load generated videos:", e?.message || e);
  }
  const options = eligible.map((c) =>
    `<option value="${esc(c.id)}">${esc(c.name)}</option>`
  ).join("");
  const videoCards = videos.length
    ? videos.map((v) => `<div class="row">
        <div class="t">${tag(v.status || "generated")}${esc(v.format || "MP4")}</div>
        <div class="m">${when(v.created_at)}</div>
        ${v.video_url ? `<video controls playsinline preload="metadata" src="${esc(v.video_url)}" style="display:block;width:100%;max-width:520px;border-radius:14px;margin-top:10px;background:#000"></video>` : empty("Video saved, but its preview link could not be created.")}
      </div>`).join("")
    : empty("No generated videos yet. Choose a campaign above to create the first one.");
  return `<h1>Video Production</h1>
    <p class="dim">Generate a short vertical video from an existing campaign and its advertising script. The video is saved in your private Supabase storage.</p>
    ${eligible.length
      ? `<div class="row"><label for="videoCampaign" class="m">Campaign with a script</label><br><select id="videoCampaign" style="width:100%;margin-top:8px">${options}</select><br>${btn("Generate video ad", "video", "", "p")}</div>`
      : empty("No campaign with an advertising script is available yet. Create a campaign and generate its script first.")}
    <h2>Generated videos</h2>${videoCards}
    <p class="m dim">Generation depends on the Google video model and API access configured in Supabase. Provider errors will be shown instead of pretending a video was created.</p>`;
};


// Assistant Access: business-owner-controlled, expiring permissions and request approvals.
const assistantCall = async (body) => call("lai-assistant-access", body);
V.assistant = async () => {
  const state = await assistantCall({ action: "get" });
  const grant = state.grant;
  const scopes = [
    ["read_campaigns", "Read campaigns", "View campaign names, status and ad scripts."],
    ["read_analytics", "Read analytics", "View campaign performance and results."],
    ["create_ads", "Create ad drafts", "Create text and creative drafts for review."],
    ["generate_videos", "Generate videos", "Use configured video providers; may consume API credits."],
    ["edit_campaigns", "Edit campaigns", "Change campaign details and settings."],
    ["publish_content", "Publish content", "Publish to connected social accounts. Keep disabled unless explicitly needed."],
  ];
  const active = !!grant?.enabled && (!grant.expires_at || new Date(grant.expires_at) > new Date());
  const selected = new Set(active ? (grant.scopes || []) : []);
  const pending = (state.requests || []).filter((r) => r.status === "pending" && new Date(r.expires_at) > new Date());
  const history = (state.requests || []).filter((r) => r.status !== "pending");
  return `<h1>Assistant Access</h1>
    <p class="dim">Choose exactly what the assistant may do for this business. Access expires after 7 days and can be revoked at any time.</p>
    <div class="row"><div class="t">${active ? tag("Access enabled") : tag("Access disabled")}</div>
      <div class="m">${active ? "Expires " + when(grant.expires_at) : "No active permission grant."}</div></div>
    <h2>Permissions</h2>
    ${scopes.map(([key, label, desc]) => `<div class="sw"><div><strong>${esc(label)}</strong><div class="m dim">${esc(desc)}</div></div><input type="checkbox" data-assistant-scope="${key}" ${selected.has(key) ? "checked" : ""} style="width:24px;height:24px;accent-color:#b8f52e"></div>`).join("")}
    <p class="m dim">Publishing is a high-impact action. It remains off unless you explicitly enable it. Video generation may incur Google API charges.</p>
    ${btn("Save permissions for 7 days", "assistantSave", "", "p")}
    ${active ? btn("Revoke all assistant access", "assistantRevoke", "") : ""}
    <h2>Requests awaiting your approval</h2>
    ${pending.length ? pending.map((r) => `<div class="row"><div class="t">${esc(r.action)}</div><div>${esc(r.summary)}</div><div class="m">${tag("Pending")}Expires ${when(r.expires_at)}</div>${btn("Approve this action", "assistantDecision", r.id, "p", "approved")}${btn("Deny", "assistantDecision", r.id, "", "denied")}</div>`).join("") : empty("No pending requests.")}
    <h2>Recent request history</h2>
    ${history.length ? history.slice(0, 10).map((r) => `<div class="row"><div class="t">${esc(r.action)} ${tag(r.status)}</div><div class="m">${when(r.requested_at)} · ${esc(r.summary)}</div></div>`).join("") : empty("No requests recorded yet.")}
    <div class="row"><strong>Connection status</strong><p class="m dim">The permission manager is live in Supabase. A separate authenticated ChatGPT connector is still required before this chat can submit requests or execute approved actions. This screen does not give ChatGPT unrestricted database access.</p></div>`;
};
A.assistantSave = async () => {
  const scopes = [...document.querySelectorAll("[data-assistant-scope]:checked")].map((x) => x.dataset.assistantScope);
  if (!scopes.length) throw new Error("Choose at least one permission, or use Revoke.");
  const r = await assistantCall({ action: "save_grant", enabled: true, scopes });
  toast("Permissions saved. Expires " + when(r.grant?.expires_at));
};
A.assistantRevoke = async () => {
  if (!confirm("Revoke all LINEUP AI assistant permissions for this business?")) return false;
  await assistantCall({ action: "revoke" });
  toast("All assistant access revoked.");
};
A.assistantDecision = async (id, decision) => {
  await assistantCall({ action: "decide", request_id: id, decision });
  toast(decision === "approved" ? "Request approved." : "Request denied.");
};
