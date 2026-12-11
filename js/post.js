/* Snip "Post everywhere": one set of details, tailored for each app, then a fast checklist to post. */
const POST = (() => {
  // cap = caption limit, title = separate title limit, dur = max seconds (common default), tags = max hashtags, sched = app has its own scheduling
  const PLAT = [
    { id: 'tiktok', n: 'TikTok', c: '#010101', url: 'https://www.tiktok.com/upload', cap: 4000, dur: 600, vert: 1, sched: 1 },
    { id: 'youtube', n: 'YouTube', c: '#ff0000', url: 'https://www.youtube.com/upload', title: 100, cap: 5000, sched: 1, thumb: 1, yt: 1 },
    { id: 'instagram', n: 'Instagram', c: '#d62976', url: 'https://www.instagram.com/', cap: 2200, tags: 30, dur: 180, vert: 1, sched: 1 },
    { id: 'facebook', n: 'Facebook', c: '#1877f2', url: 'https://www.facebook.com/reels/create', cap: 5000, vert: 1, sched: 1, thumb: 1 },
    { id: 'x', n: 'X', c: '#000000', url: 'https://x.com/compose/post', cap: 280, tags: 3, dur: 140, sched: 1 },
    { id: 'truth', n: 'Truth Social', c: '#5448ee', url: 'https://truthsocial.com/', cap: 500, tags: 5 },
    { id: 'threads', n: 'Threads', c: '#101010', url: 'https://www.threads.net/', cap: 500, tags: 1, dur: 300, sched: 1 },
    { id: 'snapchat', n: 'Snapchat', c: '#fffc00', ink: '#111', url: 'https://my.snapchat.com/', cap: 160, tags: 3, dur: 60, vert: 1 },
    { id: 'pinterest', n: 'Pinterest', c: '#e60023', url: 'https://www.pinterest.com/pin-creation-tool/', title: 100, cap: 500, sched: 1, thumb: 1 },
    { id: 'linkedin', n: 'LinkedIn', c: '#0a66c2', url: 'https://www.linkedin.com/feed/', cap: 3000, dur: 600, sched: 1 },
    { id: 'rumble', n: 'Rumble', c: '#85c742', url: 'https://rumble.com/upload.php', title: 100, cap: 5000, thumb: 1 },
    { id: 'bluesky', n: 'Bluesky', c: '#1185fe', url: 'https://bsky.app/', cap: 300, tags: 3, dur: 180 }
  ];
  const CATS = ['Film & Animation', 'Autos & Vehicles', 'Music', 'Pets & Animals', 'Sports', 'Travel & Events', 'Gaming', 'People & Blogs', 'Comedy', 'Entertainment', 'News & Politics', 'Howto & Style', 'Education', 'Science & Technology', 'Nonprofits & Activism'];
  let ACC = {}; try { ACC = JSON.parse(localStorage.getItem('snip.accounts') || '{}'); } catch (e) { }
  const saveAcc = () => { try { localStorage.setItem('snip.accounts', JSON.stringify(ACC)); } catch (e) { } };
  let SAMPLE = null; try { window.claude && window.claude.use && window.claude.use('sample').then(s => { SAMPLE = s; if (!$('#post').hidden) paint(); }).catch(() => { }); } catch (e) { }
  let thumbBlob = null, thumbUrl = '', step = 'edit';
  /* ----- auto-posting through Upload-Post (official app connections; Snip never sees passwords) ----- */
  const UP = 'https://api.upload-post.com/api', UPID = { tiktok: 'tiktok', youtube: 'youtube', instagram: 'instagram', facebook: 'facebook', x: 'x', threads: 'threads', linkedin: 'linkedin', pinterest: 'pinterest', bluesky: 'bluesky' };
  const YTCAT = { 'Film & Animation': 1, 'Autos & Vehicles': 2, 'Music': 10, 'Pets & Animals': 15, 'Sports': 17, 'Travel & Events': 19, 'Gaming': 20, 'People & Blogs': 22, 'Comedy': 23, 'Entertainment': 24, 'News & Politics': 25, 'Howto & Style': 26, 'Education': 27, 'Science & Technology': 28, 'Nonprofits & Activism': 29 };
  const inClaude = !!window.claude;
  // phones (outside Claude) can hand the video straight to TikTok, Instagram, YouTube… through the share sheet
  const canShareFiles = (() => { try { return !inClaude && !!navigator.canShare && navigator.canShare({ files: [new File([new Blob(['x'])], 'a.mp4', { type: 'video/mp4' })] }); } catch (e) { return false; } })();
  let AP = {}; try { AP = JSON.parse(localStorage.getItem('snip.autopost') || '{}'); } catch (e) { }
  const saveAP = () => { try { localStorage.setItem('snip.autopost', JSON.stringify(AP)); } catch (e) { } };
  const ST = { busy: false, msg: '', link: '', results: null };
  async function api(path, opt = {}) {
    const r = await fetch(UP + path, { ...opt, headers: { Authorization: 'Apikey ' + AP.key, ...(opt.headers || {}) } });
    let j = null; try { j = await r.json(); } catch (e) { }
    if (!r.ok) { let m = j && (j.message || j.error || j.detail); if (m && typeof m !== 'string') m = JSON.stringify(m); const e = new Error(m || ('Error ' + r.status)); e.status = r.status; throw e; }
    return j || {};
  }
  async function apRefresh() {
    AP.user = AP.user || 'snip';
    let j; try { j = await api('/uploadposts/users/' + encodeURIComponent(AP.user)); }
    catch (e) { if (e.status !== 404) throw e; await api('/uploadposts/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: AP.user, display_name: 'Snip' }) }); j = await api('/uploadposts/users/' + encodeURIComponent(AP.user)); }
    const prof = j.profile || j.user || (Array.isArray(j.profiles) ? j.profiles[0] : j) || {}, sa = prof.social_accounts || {};
    AP.connected = {};
    for (const [k, v] of Object.entries(sa)) { if (!v) continue; const h = typeof v === 'object' ? (v.handle || v.username || v.display_name || 'connected') : String(v); if (!(typeof v === 'object' && v.reauth_required)) AP.connected[k] = h; }
    AP.ok = true; saveAP();
  }
  async function apAction(fn, busyMsg) { ST.busy = true; ST.msg = busyMsg; paint(); try { await fn(); } catch (e) { ST.msg = e.status === 401 ? 'That API key was not accepted. Check it in your Upload-Post dashboard.' : (e.message === 'Failed to fetch' ? 'Could not reach Upload-Post. Check your internet connection.' : e.message); ST.busy = false; paint(); return; } ST.busy = false; paint(); }
  const autoTargets = () => sel().filter(p => UPID[p.id] && AP.connected && AP.connected[UPID[p.id]] && !(p.id === 'pinterest' && !AP.board));
  async function apPost() {
    const v = vid(), d = pp(), targets = autoTargets(); if (!v || !targets.length) return;
    const fd = new FormData(), has = id => targets.some(p => p.id === id), P_ = id => PLAT.find(p => p.id === id);
    fd.append('user', AP.user); targets.forEach(p => fd.append('platform[]', UPID[p.id]));
    fd.append('video', new File([v.blob], 'snip-video.' + v.ext, { type: v.blob.type }));
    fd.append('title', (d.title || d.desc || P.name || 'New video').slice(0, 100)); fd.append('description', d.desc || '');
    if (has('youtube')) { const y = P_('youtube'); fd.append('youtube_title', (d.title || P.name || 'New video').slice(0, 100)); fd.append('youtube_description', caption(y)); tagsArr().forEach(t => fd.append('tags[]', t)); fd.append('categoryId', String(YTCAT[d.cat] || 22)); fd.append('privacyStatus', d.vis === 'private' || d.vis === 'friends' ? 'private' : d.vis === 'unlisted' ? 'unlisted' : 'public'); fd.append('selfDeclaredMadeForKids', d.kids ? 'true' : 'false'); if (thumbBlob) fd.append('thumbnail', new File([thumbBlob], 'thumbnail.png', { type: 'image/png' })); }
    if (has('tiktok')) { fd.append('tiktok_title', caption(P_('tiktok'))); fd.append('privacy_level', { public: 'PUBLIC_TO_EVERYONE', unlisted: 'MUTUAL_FOLLOW_FRIENDS', friends: 'MUTUAL_FOLLOW_FRIENDS', private: 'SELF_ONLY' }[d.vis] || 'PUBLIC_TO_EVERYONE'); if (!d.comments) fd.append('disable_comment', 'true'); }
    if (has('instagram')) { fd.append('instagram_description', caption(P_('instagram'))); fd.append('media_type', 'REELS'); }
    if (has('facebook')) { fd.append('facebook_description', caption(P_('facebook'))); fd.append('facebook_media_type', P.aspect === '16:9' ? 'VIDEO' : 'REELS'); }
    if (has('x')) fd.append('x_title', caption(P_('x')));
    if (has('threads')) fd.append('threads_title', caption(P_('threads')));
    if (has('bluesky')) fd.append('bluesky_title', caption(P_('bluesky')));
    if (has('linkedin')) { fd.append('linkedin_description', caption(P_('linkedin'))); fd.append('visibility', d.vis === 'public' ? 'PUBLIC' : 'CONNECTIONS'); }
    if (has('pinterest')) { fd.append('pinterest_board_id', AP.board); fd.append('pinterest_title', (d.title || '').slice(0, 100)); fd.append('pinterest_description', caption(P_('pinterest'))); }
    if (d.when && new Date(d.when) > new Date()) { fd.append('scheduled_date', new Date(d.when).toISOString()); try { fd.append('timezone', Intl.DateTimeFormat().resolvedOptions().timeZone); } catch (e) { } }
    else fd.append('async_upload', 'true');
    ST.results = null;
    await apAction(async () => {
      const j = await api('/upload', { method: 'POST', body: fd });
      if (j.job_id) { targets.forEach(p => d.done[p.id] = true); changed(); ST.msg = 'Scheduled for ' + new Date(d.when).toLocaleString() + ' on ' + targets.map(p => p.n).join(', ') + '.'; return; }
      let res = j.results || null;
      if (j.request_id && !res) {
        for (let i = 0; i < 120; i++) {
          ST.msg = 'Uploading to ' + targets.map(p => p.n).join(', ') + '… (' + (i * 5) + 's)'; paint();
          await new Promise(r => setTimeout(r, 5000));
          const s2 = await api('/uploadposts/status?request_id=' + encodeURIComponent(j.request_id));
          if (['completed', 'failed', 'not_found'].includes(s2.status)) { res = s2.results || s2; break; }
        }
      }
      const list = Array.isArray(res) ? res : Object.entries(res || {}).filter(([, v]) => v && typeof v === 'object').map(([k, v]) => ({ platform: k, ...v }));
      ST.results = list.map(r => ({ p: PLAT.find(p => UPID[p.id] === r.platform) || { n: r.platform }, ok: !!r.success, url: r.url || r.post_url || '', err: r.error || r.message || '' }));
      ST.results.forEach(r => { if (r.ok && r.p.id) d.done[r.p.id] = true; }); changed(); buzz();
      const ok = ST.results.filter(r => r.ok).length; ST.msg = ok + ' of ' + ST.results.length + ' posted' + (ok < ST.results.length ? '. Check the errors below.' : '!');
    }, 'Sending your video…');
  }
  function apSection() {
    const where = location.hostname.endsWith('github.io') ? '' : ' (the GitHub Pages version)';
    let h = `<section class="pcard"><h3>Auto-post with one button</h3>`;
    if (inClaude) return h + `<p class="hint" style="margin:0">Auto-posting runs on the public Snip website: <a href="https://eianandrews32-commits.github.io/snip/" target="_blank" rel="noopener">open Snip on the web</a>. Pages inside Claude can't send videos to other websites, so here use the checklist in step 4.</p></section>`;
    if (!AP.key) return h + `<p class="hint">Snip posts through <b>Upload-Post</b>, a service TikTok, YouTube, Instagram and the others have approved. You sign in to each app on that app's own page; Snip never sees your passwords.</p>
      <ol class="psteps"><li>Make a free account at <a href="https://www.upload-post.com" target="_blank" rel="noopener">upload-post.com</a>. Free = 10 posts a month; TikTok needs their Basic plan ($24/month).</li><li>In their dashboard, open <b>API Keys</b> and copy your key.</li><li>Paste it here:</li></ol>
      <div class="pai"><input type="password" id="apKey" placeholder="Upload-Post API key" autocomplete="off"><button class="btn pri" data-ap="save">Save</button></div><p class="hint">Saved only in this browser on this device.</p></section>`;
    const con = Object.entries(AP.connected || {});
    h += `<p class="hint">Connected: ${con.length ? con.map(([k, v]) => `<span class="pcon">${esc(((PLAT.find(p => UPID[p.id] === k) || {}).n) || k)} ${esc(v)}</span>`).join(' ') : 'nothing yet'}</p>
      <div class="acts"><button class="btn pri sm" data-ap="connect" ${ST.busy ? 'disabled' : ''}>Connect accounts</button><button class="btn sm" data-ap="refresh" ${ST.busy ? 'disabled' : ''}>Refresh</button><button class="btn sm" data-ap="forget">Remove key</button></div>
      ${ST.link ? `<a class="big" style="display:grid;place-items:center;text-decoration:none" href="${esc(ST.link)}" target="_blank" rel="noopener">Open the connect page ↗</a><p class="hint">Sign in to each app there, then come back and tap Refresh.</p>` : ''}
      ${pp().apps.pinterest ? `<label class="pl">Pinterest board ID (needed to post to Pinterest)</label><input type="text" data-apb value="${esc(AP.board || '')}" placeholder="e.g. 1234567890">` : ''}
      ${ST.msg && !ST.results ? `<div class="status">${esc(ST.msg)}</div>` : ''}</section>`;
    return h;
  }
  function apGo() {
    if (inClaude || !AP.key) return '';
    const v = vid(), t = autoTargets(), manual = sel().filter(p => !t.includes(p));
    return `<div class="pauto"><button class="big" data-ap="post" ${!v || !t.length || ST.busy ? 'disabled' : ''}>${ST.busy ? 'Posting…' : `Post to ${t.length} app${t.length === 1 ? '' : 's'} now`}</button>
      <p class="hint">${t.length ? 'Goes to: ' + t.map(p => p.n).join(', ') + '.' : 'Connect at least one selected app above.'}${!v ? ' Export the video first.' : ''}${manual.length ? ' Post by hand below: ' + manual.map(p => p.n).join(', ') + (manual.some(p => p.id === 'truth') ? ' (Truth Social has no way for apps to post).' : '.') : ''}</p>
      ${ST.msg && (ST.busy || ST.results) ? `<div class="status">${esc(ST.msg)}</div>` : ''}
      ${ST.results ? ST.results.map(r => `<div class="status">${r.ok ? '✓' : '✗'} <b>${esc(r.p.n)}</b> ${r.ok ? (r.url && /^https:/.test(r.url) ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">View post</a>` : 'posted') : esc(r.err || 'failed')}</div>`).join('') : ''}</div>`;
  }
  const pp = () => P.post || (P.post = { title: '', desc: '', tags: '', vis: 'public', comments: true, kids: false, cat: 'People & Blogs', when: '', loc: '', links: false, apps: { tiktok: true, youtube: true, instagram: true }, custom: {}, done: {} });
  const vid = () => E.lastExport && E.lastExport.pid === P.id ? E.lastExport : null;
  const tagsArr = () => (pp().tags || '').split(/[\s,]+/).map(t => t.replace(/^#+/, '').replace(/[^\p{L}\p{N}_]/gu, '')).filter(Boolean);
  function links(except) { const l = PLAT.filter(p => p.id !== except && ACC[p.id]).map(p => `${p.n} ${ACC[p.id]}`); return l.length ? 'Follow me: ' + l.join(' · ') : ''; }
  function caption(pl) {
    const d = pp(); if (d.custom[pl.id]) return d.custom[pl.id];
    const tags = tagsArr().slice(0, pl.tags || 30).map(t => '#' + t).join(' ');
    const parts = []; if (!pl.title && d.title) parts.push(d.title); if (d.desc) parts.push(d.desc); if (d.loc) parts.push('📍 ' + d.loc);
    if (d.links) { const l = links(pl.id); if (l) parts.push(l); } if (tags) parts.push(tags);
    let txt = parts.join('\n\n');
    if (txt.length > pl.cap) { const head = (d.title || d.desc || '').split(/(?<=[.!?])\s/)[0]; const t3 = tagsArr().slice(0, Math.min(3, pl.tags || 3)).map(t => '#' + t).join(' '); txt = (head + (t3 ? '\n\n' + t3 : '')).trim(); if (txt.length > pl.cap) txt = txt.slice(0, pl.cap - 1).trimEnd() + '…'; }
    return txt;
  }
  function warnings(pl) {
    const w = [], v = vid(), d = pp(), T = total(), mm = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
    if (pl.dur && T > pl.dur) w.push(`Video is ${mm(T)}. ${pl.n} usually allows up to ${mm(pl.dur)} here: trim it or post a shorter cut.`);
    if (pl.vert && P.aspect === '16:9') w.push(`${pl.n} works best with vertical 9:16 video.`);
    if (pl.yt) { if (!d.title) w.push('Add a title. YouTube needs one.'); if (P.aspect !== '16:9' && T <= 180) w.push('This will post as a YouTube Short (vertical and 3 minutes or less).'); }
    if (pl.title && d.title.length > pl.title) w.push(`Title is ${d.title.length} characters; ${pl.n} allows ${pl.title}.`);
    if (pl.tags && tagsArr().length > pl.tags) w.push(`Only the first ${pl.tags} hashtag${pl.tags > 1 ? 's are' : ' is'} used here.`);
    const c = caption(pl); if (!d.custom[pl.id] && c.endsWith('…')) w.push(`Shortened to fit ${pl.cap} characters. Tap Customise to write your own.`);
    if (!v) w.push('Export the video first.');
    return w;
  }
  const sel = () => PLAT.filter(p => pp().apps[p.id]);
  function paint() {
    const d = pp(), v = vid(), apps = sel(), done = apps.filter(p => d.done[p.id]).length;
    let h = `<div class="pwrap">
    <section class="pcard pvid">
      <div class="pmedia">${v ? `<video src="${v.url}" controls playsinline></video>` : `<div class="pnovid">No export yet</div>`}${thumbUrl ? `<img src="${thumbUrl}" alt="Thumbnail">` : ''}</div>
      <div><h2 style="margin:0 0 4px">${esc(P.name)}</h2><p class="hint">${fmt(total())} · ${P.aspect}${v ? ` · ${v.ext.toUpperCase()} ready` : ''}</p>
      <div class="acts">${v ? `<button class="btn sm" data-p="reexport">Export again</button>` : `<button class="btn pri" data-p="export">Export video first</button>`}<button class="btn sm" data-p="thumbFrame">Thumbnail from video</button><button class="btn sm" data-p="thumbMake">Thumbnail maker</button>${thumbUrl ? '<button class="btn sm" data-p="thumbNone">No thumbnail</button>' : ''}</div></div>
    </section>
    ${apSection()}
    <section class="pcard"><h3>1. Where to post</h3><div class="ptiles">${PLAT.map(p => `<button class="ptile ${d.apps[p.id] ? 'on' : ''}" data-app="${p.id}" style="--pc:${p.c};--pi:${p.ink || '#fff'}"><b>${p.n.split(' ').map(w => w[0]).join('')}</b>${p.n}</button>`).join('')}</div>
      <details class="pacc"><summary>Your usernames (optional, for “follow me” links)</summary><p class="hint">Only your public @username. Saved on this device only.</p><div class="pgrid">${PLAT.map(p => `<label>${p.n}<input type="text" data-acc="${p.id}" value="${esc(ACC[p.id] || '')}" placeholder="@yourname" autocomplete="off"></label>`).join('')}</div></details>
    </section>
    <section class="pcard"><h3>2. Details</h3>
      ${SAMPLE ? `<div class="pai"><input type="text" id="aiAbout" placeholder="What's your video about? e.g. my dog's first beach day"><button class="btn pri" data-p="ai">✨ Write it for me</button></div>` : ''}
      <label class="pl">Title<span>${d.title.length}/100</span></label><input type="text" data-f="title" value="${esc(d.title)}" maxlength="150" placeholder="Give your video a catchy name">
      <label class="pl">Description / caption</label><textarea data-f="desc" rows="4" placeholder="Tell people what it's about">${esc(d.desc)}</textarea>
      <label class="pl">Hashtags</label><input type="text" data-f="tags" value="${esc(d.tags)}" placeholder="#fyp #travel #summer">
      <div class="pgrid">
        <label>Who can see it<select data-f="vis"><option value="public" ${d.vis === 'public' ? 'selected' : ''}>Everyone</option><option value="unlisted" ${d.vis === 'unlisted' ? 'selected' : ''}>Unlisted / link only</option><option value="friends" ${d.vis === 'friends' ? 'selected' : ''}>Friends</option><option value="private" ${d.vis === 'private' ? 'selected' : ''}>Only me</option></select></label>
        <label>YouTube category<select data-f="cat">${CATS.map(c => `<option ${d.cat === c ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label>Schedule (optional)<input type="datetime-local" data-f="when" value="${esc(d.when)}"></label>
        <label>Location (optional)<input type="text" data-f="loc" value="${esc(d.loc)}" placeholder="City or place"></label>
      </div>
      <button class="tg ${d.comments ? 'on' : ''}" data-tgf="comments"><span>Allow comments</span><i></i></button>
      <button class="tg ${d.kids ? 'on' : ''}" data-tgf="kids"><span>Made for kids<small>YouTube asks every upload</small></span><i></i></button>
      <button class="tg ${d.links ? 'on' : ''}" data-tgf="links"><span>Add my other accounts<small>Adds “Follow me” with your usernames</small></span><i></i></button>
    </section>
    <section class="pcard"><h3>3. Check each app</h3>${apps.length ? apps.map(p => { const c = caption(p), w = warnings(p); return `<div class="pprev" style="--pc:${p.c}"><div class="ph3"><b>${p.n}</b><span class="${c.length > p.cap ? 'bad' : ''}">${c.length}/${p.cap}</span></div>${p.title ? `<div class="ptitle">${esc(d.title || 'No title yet')}</div>` : ''}<pre>${esc(c) || '<span class="hint">Caption is empty</span>'}</pre>${w.map(x => `<div class="pwarn">${esc(x)}</div>`).join('')}<details ${d.custom[p.id] ? 'open' : ''}><summary>Customise for ${p.n}</summary><textarea data-custom="${p.id}" rows="3" placeholder="Leave empty to use the caption above">${esc(d.custom[p.id] || '')}</textarea></details></div>`; }).join('') : '<div class="empty">Pick at least one app above.</div>'}</section>
    <section class="pcard" id="pgo"><h3>4. Post</h3>${d.when ? `<p class="hint">Scheduled for ${esc(new Date(d.when).toLocaleString())}. In each app, use its Schedule option and pick this time.</p>` : ''}
      ${apGo()}${freeGo(apps, d, v)}<div class="bar"><i style="width:${apps.length ? done / apps.length * 100 : 0}%"></i></div><p class="hint">${done} of ${apps.length} posted</p>
      ${apps.map((p, i) => `<div class="pstep ${d.done[p.id] ? 'done' : ''}" style="--pc:${p.c}"><div class="pnum">${d.done[p.id] ? '✓' : i + 1}</div><div class="pbody"><b>${p.n}</b>${ACC[p.id] ? ` <small>${esc(ACC[p.id])}</small>` : ''}<div class="acts">
        <button class="btn pri sm" data-share="${p.id}" ${v ? '' : 'disabled'}>${canShareFiles ? 'Share to ' + p.n : 'Copy caption + save video'}</button>
        ${p.title ? `<button class="btn sm" data-copy="title">Copy title</button>` : ''}${p.yt && tagsArr().length ? `<button class="btn sm" data-copy="ytags">Copy tags</button>` : ''}${p.thumb && thumbBlob ? `<button class="btn sm" data-p="saveThumb">Save thumbnail</button>` : ''}
        <a class="btn sm" href="${p.url}" target="_blank" rel="noopener">Open ${p.n}</a>
        <button class="btn sm" data-done="${p.id}">${d.done[p.id] ? 'Undo' : 'Mark posted'}</button></div>
        <p class="hint" style="margin:0">${tipFor(p)}</p></div></div>`).join('')}
      <div class="acts" style="margin-top:10px"><button class="btn sm" data-p="copyAll">Copy all details</button><button class="btn sm" data-p="resetDone">Start over</button></div>
    </section></div>`;
    $('#postBody').innerHTML = h;
  }
  function freeGo(apps, d, v) {
    const next = apps.find(p => !d.done[p.id]); if (!apps.length) return '';
    if (!next) return `<div class="status">✓ Posted to all ${apps.length} apps. Nice!</div>`;
    return `<div class="pfree"><b>Free: 2 taps per app</b><p class="hint" style="margin:4px 0 8px">${canShareFiles ? `Tap the button, pick <b>${next.n}</b> in the list that pops up, then paste the caption (already copied) and post. Come back here for the next app.` : inClaude ? 'Tap the button to copy the caption and save the video, then open the app, pick the video and paste.' : 'Tap the button to copy the caption and save the video. Then open the app, pick the video and paste. (On a phone, this opens the app list directly.)'}</p>
      <button class="big" data-next="${next.id}" ${v ? '' : 'disabled'} style="background:${next.c};color:${next.ink || '#fff'}">${canShareFiles ? 'Share to ' + next.n : 'Get ready for ' + next.n} (${apps.indexOf(next) + 1} of ${apps.length})</button>${!canShareFiles ? `<div class="acts"><a class="btn" style="flex:1" href="${next.url}" target="_blank" rel="noopener">Open ${next.n} ↗</a><button class="btn" data-done="${next.id}">Posted, next app ✓</button></div>` : `<button class="btn sm" data-done="${next.id}" style="margin-top:6px">Skip / already posted</button>`}</div>`;
  }
  function tipFor(p) {
    if (canShareFiles) return `Tap Share to ${p.n}, choose ${p.n} in the list, paste the caption (already copied), then post.`;
    const ios = isIOS, ph = ios ? 'In the share sheet, tap Save Video (or pick the app directly).' : 'The video saves to your Downloads.';
    const steps = { tiktok: 'Open TikTok → + → Upload, pick the video, paste the caption.', youtube: 'Open YouTube → Create → Upload, paste the title and description, add the thumbnail.', instagram: 'Open Instagram → + → Reel, pick the video, paste the caption.', facebook: 'Open Facebook → Reel → Create, pick the video, paste the caption.', x: 'Open X → Post, add the video, paste the text.', truth: 'Open Truth Social → new Truth, attach the video, paste the text.', threads: 'Open Threads → new thread, attach the video, paste.', snapchat: 'Open Snapchat → Spotlight upload, pick the video, paste.', pinterest: 'Create Pin, upload the video, paste the title and description.', linkedin: 'Start a post → Video, pick the file, paste.', rumble: 'Upload, pick the file, paste the title and description.', bluesky: 'New post, attach the video, paste the text.' };
    return ph + ' ' + steps[p.id];
  }
  async function copy(t) { try { await navigator.clipboard.writeText(t); toast('Copied'); return true; } catch (e) { toast('Copy was blocked here. Long-press the text to copy it.'); return false; } }
  async function share(p) {
    const v = vid(); if (!v) return; const d = pp(), cap = caption(p);
    await copy(p.title && d.title ? cap : cap);
    const name = `${(P.name || 'video').replace(/[^\w-]+/g, '-').slice(0, 30)}-${p.id}.${v.ext}`;
    // outside the Claude app, the phone's share sheet can send straight to TikTok, Instagram, YouTube…
    const file = new File([v.blob], name, { type: v.blob.type });
    if (canShareFiles && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: pp().title || undefined, text: cap }); return true; } catch (e) { if (e && e.name === 'AbortError') return false; } }
    saveFile(v.blob, name); return false;
  }
  async function thumbFromFrame() { render0(); const c = mk(1280, 720), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1280, 720); const k = Math.max(1280 / cv.width, 720 / cv.height); if (P.aspect === '16:9') g.drawImage(cv, 0, 0, 1280, 720); else { g.filter = 'blur(20px)'; g.drawImage(cv, (1280 - cv.width * k) / 2, (720 - cv.height * k) / 2, cv.width * k, cv.height * k); g.filter = 'none'; const k2 = 720 / cv.height; g.drawImage(cv, (1280 - cv.width * k2) / 2, 0, cv.width * k2, 720); } setThumb(await new Promise(r => c.toBlob(r, 'image/png'))); }
  function render0() { syncMedia(E.t, false); render(E.t, { exporting: true }); }
  function setThumb(b) { thumbBlob = b; if (thumbUrl) URL.revokeObjectURL(thumbUrl); thumbUrl = b ? URL.createObjectURL(b) : ''; paint(); }
  async function ai() {
    const about = ($('#aiAbout') || {}).value || '';
    const txt = P.layers.filter(l => l.kind === 'text').map(l => l.text).slice(0, 8).join(' | ');
    const ask = `Write social media post details for a short video. Reply with JSON only: {"title": string under 70 characters, "description": 1-3 friendly sentences, "hashtags": array of 6-10 relevant hashtags without the # sign}.\nVideo info: about = ${JSON.stringify(about)}; on-screen text = ${JSON.stringify(txt)}; length ${Math.round(total())} seconds; shape ${P.aspect}; music = ${JSON.stringify(P.music && P.music.name || 'none')}.`;
    const b = $('[data-p="ai"]'); if (b) { b.disabled = true; b.textContent = 'Writing…'; }
    try {
      let v; try { v = await SAMPLE.json(ask); } catch (e) { const r = await SAMPLE(ask); v = JSON.parse((r.text.match(/\{[\s\S]*\}/) || ['{}'])[0]); }
      const d = pp(); if (v.title) d.title = String(v.title).slice(0, 100); if (v.description) d.desc = String(v.description); if (Array.isArray(v.hashtags)) d.tags = v.hashtags.map(t => '#' + String(t).replace(/^#+/, '').replace(/\s+/g, '')).join(' ');
      changed(); paint(); toast('Done: check and edit anything you like');
    } catch (e) { toast(e && e.code === 'rate_limited' ? 'Too many requests. Try again in a minute.' : 'Could not write it right now.'); if (b) { b.disabled = false; b.textContent = '✨ Write it for me'; } }
  }
  const body = () => $('#postBody');
  function bind() {
    body().addEventListener('input', e => {
      const t = e.target, d = pp();
      if (t.dataset.f) { d[t.dataset.f] = t.value; changed(); if (t.dataset.f === 'title') { const s = t.previousElementSibling && t.previousElementSibling.querySelector('span'); if (s) s.textContent = t.value.length + '/100'; } refreshPreviews(); }
      if (t.dataset.custom) { d.custom[t.dataset.custom] = t.value; changed(); }
      if (t.dataset.apb != null) { AP.board = t.value.trim(); saveAP(); }
      if (t.dataset.acc) { const v = t.value.trim(); ACC[t.dataset.acc] = v && !v.startsWith('@') && !/^https?:/.test(v) ? '@' + v : v; if (!v) delete ACC[t.dataset.acc]; saveAcc(); }
    });
    body().addEventListener('change', e => { if (e.target.dataset.custom || e.target.dataset.f === 'vis' || e.target.dataset.f === 'when') paint(); });
    body().addEventListener('click', async e => {
      const b = e.target.closest('button'); if (!b) return; const d = pp(), x = b.dataset;
      if (x.app) { d.apps[x.app] = !d.apps[x.app]; changed(); paint(); }
      if (x.tgf) { d[x.tgf] = !d[x.tgf]; changed(); paint(); }
      if (x.done) { d.done[x.done] = !d.done[x.done]; changed(); paint(); buzz(); }
      if (x.share) share(PLAT.find(p => p.id === x.share));
      if (x.next) { const p = PLAT.find(q => q.id === x.next); const ok = await share(p); if (ok || !canShareFiles) { if (ok) { d.done[p.id] = true; changed(); buzz(); } paint(); } }
      if (x.copy === 'title') copy(d.title);
      if (x.copy === 'ytags') copy(tagsArr().join(', ').slice(0, 500));
      if (x.ap) {
        if (x.ap === 'save') { const k = ($('#apKey') || {}).value || ''; if (!k.trim()) return toast('Paste your API key first'); AP.key = k.trim(); saveAP(); apAction(apRefresh, 'Checking your key…').then(() => { if (AP.ok) toast('Upload-Post connected'); }); }
        if (x.ap === 'refresh') apAction(apRefresh, 'Checking your connected accounts…');
        if (x.ap === 'connect') apAction(async () => { await apRefresh(); const j = await api('/uploadposts/users/generate-jwt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: AP.user, redirect_url: location.href.split('#')[0], connect_title: 'Connect your apps to Snip', platforms: Object.values(UPID) }) }); ST.link = j.access_url || ''; ST.msg = ''; }, 'Making your connect link…');
        if (x.ap === 'forget') confirmBox('Remove your Upload-Post key from this device? Your connected accounts stay connected at Upload-Post.', 'Remove', async () => { AP = {}; saveAP(); ST.link = ''; ST.msg = ''; paint(); });
        if (x.ap === 'post') apPost();
        return;
      }
      switch (x.p) {
        case 'export': case 'reexport': E.afterExport = 'post'; exQ = SET.quality; exportUI('start'); break;
        case 'thumbFrame': thumbFromFrame(); break;
        case 'thumbMake': window.thumbReturn = 'post'; show('thumb'); break;
        case 'thumbNone': setThumb(null); break;
        case 'saveThumb': saveFile(thumbBlob, `thumbnail-${stamp()}.png`); break;
        case 'ai': ai(); break;
        case 'copyAll': copy([d.title, d.desc, tagsArr().map(t => '#' + t).join(' '), d.loc && '📍 ' + d.loc].filter(Boolean).join('\n\n')); break;
        case 'resetDone': d.done = {}; changed(); paint(); break;
      }
    });
  }
  let rt; function refreshPreviews() { clearTimeout(rt); rt = setTimeout(() => { const y = window.scrollY, f = document.activeElement, fs = f && f.dataset && f.dataset.f, pos = f && f.selectionStart; paint(); window.scrollTo(0, y); if (fs) { const n = body().querySelector(`[data-f="${fs}"]`); if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } } } }, 500); }
  bind();
  $('#postBack').onclick = () => show('editor');
  return { open() { step = 'edit'; if (!pp().title && P.name && !/^Project /.test(P.name)) pp().title = P.name; paint(); }, setThumb, render: paint, PLAT };
})();
