'use strict';

const ICONS = {
  home: '<path class="fillable" d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5.5 5.5"/>',
  bell: '<path class="fillable" d="M6 9a6 6 0 0 1 12 0c0 5 2 7 2 8H4c0-1 2-3 2-8z"/><path d="M9.5 20.5a2.6 2.6 0 0 0 5 0"/>',
  bookmark: '<path class="fillable" d="M5 3h14v18l-7-5-7 5z"/>',
  user: '<circle class="fillable" cx="12" cy="7.5" r="4"/><path class="fillable" d="M4 21c0-5 3.5-7 8-7s8 2 8 7z"/>',
  more: '<circle cx="12" cy="12" r="9.5"/><path d="M7.5 12h.01M12 12h.01M16.5 12h.01"/>',
  dots: '<path stroke-width="3" d="M5 12h.01M12 12h.01M19 12h.01"/>',
  plus: '<path d="M12 4v16M4 12h16"/>',
  back: '<path d="M20 12H4M11 5l-7 7 7 7"/>',
  x: '<path d="M5 5l14 14M19 5 5 19"/>',
  play: '<path d="M8 5v14l11-7z" fill="currentColor"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m4 18 6-5 4 3 3-3 4 4"/>',
  poll: '<circle cx="5" cy="7" r="2"/><circle cx="5" cy="17" r="2"/><path d="M11 7h10M11 17h10"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 2 2.5 3 4 3s3-1 4-3M9 9h.01M15 9h.01"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  reply: '<path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 21l2-5.5A8.5 8.5 0 1 1 21 11.5z"/>',
  mail: '<path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 21l2-5.5A8.5 8.5 0 1 1 21 11.5z"/><path d="M8 10h8M8 13.5h5"/>',
  repost: '<path d="M4 9l3.5-4L11 9M7.5 5v11a2 2 0 0 0 2 2H13M20 15l-3.5 4L13 15M16.5 19V8a2 2 0 0 0-2-2H11"/>',
  mic: '<rect x="8.5" y="2.5" width="7" height="12" rx="3.5"/><path d="M5 11.5a7 7 0 0 0 14 0M12 18.5V22"/>',
  up: '<path d="M12 20V4M5 11l7-7 7 7"/>',
  heart: '<path d="M12 20.5S3 15 3 8.7A4.7 4.7 0 0 1 12 7a4.7 4.7 0 0 1 9 1.7c0 6.3-9 11.8-9 11.8z"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

// ask는 좁은 화면에서만 보입니다. 넓은 화면은 오른쪽 채팅 칸을 씁니다.
const MENU = { home: 'home', ask: 'search', explore: 'search', notifications: 'bell', bookmarks: 'bookmark', profile: 'user', more: 'more' };

const $ = (id) => document.getElementById(id);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const narrow = matchMedia('(max-width: 1000px)');

// posts, queued, name은 서버에서 가져오고 lang은 이 브라우저에 저장합니다.
// self: 내 사진과 색, followers: 나를 팔로우한 사람, blocks: 내가 차단한 사람
// inbox: 메시지를 주고받은 사람들
// seen: 이때까지 온 알림은 모두 읽은 것, read: 그 뒤에 하나씩 읽은 알림(supabase/profile.sql)
const NOBODY = { name: '', self: null, follows: [], followers: [], hiddenFollowers: 0, blocks: [], seen: 0, read: [], inbox: [] };
let state = { posts: [], queued: [], ...NOBODY, ...store.load() };
let me = null; // 로그인한 계정이나 익명 계정
let guest = false; // 로그인하지 않고 닉네임만 정한 익명 계정
let joining = false; // 익명 계정을 만드는 중
let nameFor = null; // 닉네임을 확인한 계정
let draftOwner = null; // 쓰던 내용의 주인
let signingOut = false;
let status = 'loading'; // loading, ready, error
let changes = 0; // 내용이 바뀐 횟수. 오래된 응답이 방금 바꾼 내용을 덮지 않게 합니다.
let saving = 0; // 서버에 저장하는 중인 일
let stale = false; // 저장하는 중이라 미뤄 둔 새로 가져오기가 있음
let view = 'home'; // 여기부터는 새로고침하면 처음으로 돌아가는 화면 상태
let tab = 'all';
let shelf = 'saved';
let noticeTab = 'all';
let openId = null;
let openUser = null; // 프로필을 보고 있는 사람. 'me'는 내 프로필
let openTalk = null; // 메시지를 보고 있는 상대
let talk = null; // 연 대화 { id, list: 메시지들(불러오는 중이면 null), most: 가져올 수, failed }
let card = null; // 마지막으로 연 프로필 { id, data }. data가 undefined면 불러오는 중, null이면 없는 사람
let trail = []; // 글이나 프로필을 열기 전에 보던 화면들
let started = false;
let menuId = null;
let reportId = null; // 신고할 글 번호, 또는 { user: 신고할 사람 }, { comment: 신고할 댓글 }, { message: 신고할 메시지 }
let editing = null;
let photoUrl = null;
let clip = null; // 붙인 동영상 { url: 보여 줄 주소, blob, type, end: 확장자 }. 고치는 글에 이미 있던 것은 url만 있습니다. 첫 장면은 photoUrl에 둡니다.
let upload = null; // 동영상을 올리는 중이면 멈추는 장치
let poll = null; // 쓰고 있는 투표
let photoJob = 0; // 줄이는 중인 사진. 취소하면 번호가 바뀌어 결과를 버립니다.
let photoBusy = false;
let commentPost = null; // 댓글을 쓰던 글
const flipped = new Set(); // 원문으로 보는 글과 댓글
const translating = new Set(); // 번역을 기다리는 글과 댓글
const translateAgain = new Set(); // 번역하는 동안 고쳐서 한 번 더 번역할 글

if (!TEXT[state.lang]) state.lang = Object.keys(TEXT).find((lang) => navigator.language.startsWith(lang)) || 'en';
const t = (key, ...args) => {
  const value = TEXT[state.lang][key];
  return typeof value === 'function' ? value(...args) : value;
};

const avatar = (x) => `<span class="avatar" style="--c:${esc(x.color)}" aria-hidden="true">${x.face ? `<img src="${esc(x.face)}" alt="">` : esc([...x.name][0] || '')}</span>`;
const byline = (x) => `<b>${esc(x.name)}</b>${x.sample ? `<span class="tag">${t('sample')}</span>` : ''}`;
// 누르면 그 사람의 프로필이 열리는 동그라미와 이름. 예시 글은 쓴 사람이 없어 열리지 않습니다.
const faceLink = (x, id = x.author) => (id ? `<a class="who" href="#user/${id}" tabindex="-1" aria-hidden="true">${avatar(x)}</a>` : avatar(x));
const nameLink = (x, id = x.author) => (id ? `<a class="who" href="#user/${id}" aria-label="${esc(t('openProfile', x.name))}"><b>${esc(x.name)}</b></a>` : byline(x));
const visible = (p) => !p.hidden;
const findPost = (id) => state.posts.find((p) => p.id === Number(id) && visible(p));

function ago(at) {
  const minutes = Math.floor((Date.now() - at) / 60000);
  if (minutes < 1) return t('now');
  if (minutes < 60) return t('minutes', minutes);
  if (minutes < 1440) return t('hours', Math.floor(minutes / 60));
  if (minutes < 10080) return t('days', Math.floor(minutes / 1440));
  return new Date(at).toLocaleDateString(state.lang);
}

/* ---------- 서버와 맞추기 ---------- */

const failed = (error) => {
  console.error(error);
  toast(t({ poll_locked: 'pollLocked', cannot_follow: 'cannotFollow', dm_closed: 'talkClosed', dm_off: 'talkOff', dm_limit: 'talkLimit', dm_fast: 'talkFast',
    video_login: 'videoLogin', video_daily: 'videoDaily', video_full: 'videoFull', video_stopped: 'videoStopped' }[error?.message] || (navigator.onLine ? 'failed' : 'offline')));
};

let loadJob = 0;
let lastLoaded = '';
let latest = ''; // 마지막으로 불러온 최근 글들
let tried = ''; // 이것 때문에 다시 불러와 본 최근 글들. 실패했으면 1분마다 하는 확인에 맡깁니다.
let loadingFrom = 0; // 불러오기를 시작한 시각. 끝나면 0입니다.
// quiet: 주기적으로 확인할 때. 새 글은 바로 끼워 넣지 않고 '새 글이 N건 올라왔습니다'로 알립니다.
async function refresh(quiet) {
  if (!db || (quiet && saving)) return;
  const job = loadJob += 1;
  const stamp = changes;
  loadingFrom = Date.now();
  if (cardId() && card?.id !== cardId()) card = { id: cardId() };
  let next;
  try {
    next = await server.load(me, card?.id, isMember());
  } catch (error) {
    if (job !== loadJob) return;
    loadingFrom = 0;
    if (status === 'ready') {
      console.error(error);
      if (card && card.data === undefined) { card.failed = true; render(); }
      if (!quiet) toast(t('error'));
      return;
    }
    console.error(error);
    status = 'error';
    return render();
  }
  if (job !== loadJob) return;
  loadingFrom = 0;
  if (saving) {
    stale = true;
    return;
  }
  if (stamp !== changes) return refresh(quiet);
  stale = false;
  latest = next.latest;
  tried = '';
  const known = new Set(state.posts.map((p) => p.id));
  const first = status !== 'ready';
  // 글을 지우면 300개 밖에 있던 옛 글이 올라옵니다. 보던 것보다 오래된 글은 새 글로 세지 않습니다.
  const recent = state.posts.filter((p) => !p.extra).map((p) => p.at);
  const oldest = recent.length ? Math.min(...recent) : 0;
  const isNew = (p) => !first && !p.mine && !p.extra && p.at > oldest && !known.has(p.id) && !(openUser && p.author === card?.id);
  status = 'ready';
  if (next.inbox) inboxReady = isMember();
  else next.inbox = state.inbox; // 목록만 불러오지 못했으면 전 것을 둡니다.
  for (const key of Object.keys(NOBODY)) state[key] = next[key];
  if (card) card = { id: card.id, data: next.card };
  nameFor = me;
  state.queued = next.posts.filter(isNew);
  state.posts = next.posts.filter((p) => !state.queued.includes(p));
  // 투표의 남은 시간도 바뀌면 다시 그립니다.
  const loaded = JSON.stringify([state, card, state.posts.map((p) => p.poll && timeLeft(p.poll.ends))]);
  if (quiet && loaded === lastLoaded) return;
  lastLoaded = loaded;
  const focused = document.activeElement?.closest('#posts [data-act]');
  render();
  if (focused) refocus(focused.closest('.post').dataset.id, focused.dataset.act, focused.dataset.n);
}

// 최근 글의 번호만 가볍게 물어보고, 바뀌었을 때만 전부 다시 불러옵니다.
let checking = false;
async function checkLatest() {
  // 이미 불러오는 중이면 그 결과를 기다립니다. 20초가 넘으면 멈춘 것으로 봅니다.
  const busy = () => document.hidden || saving || status !== 'ready' || Date.now() - loadingFrom < 20000;
  if (checking || busy()) return;
  checking = true;
  const job = loadJob;
  try {
    const now = await server.latest();
    if (job === loadJob && !busy() && now !== latest && now !== tried) {
      tried = now;
      refresh(true);
    }
  } catch (error) {
    console.error(error); // 연결이 끊겼으면 다음 번에 다시 물어봅니다.
  }
  checking = false;
}

// 저장이 끝나면 서버 내용을 다시 가져옵니다. 실패하면 false를 돌려줍니다.
async function send(work) {
  saving += 1;
  changes += 1;
  let result;
  try {
    result = await work();
    if (result === undefined || result === null) result = true;
  } catch (error) {
    failed(error);
    result = false;
  }
  saving -= 1;
  changes += 1;
  if (result) await refresh();
  else if (stale) refresh(true);
  return result;
}

// 좋아요, 저장, 재게시, 숨기기는 화면을 먼저 바꾸고 차례대로 저장합니다. 실패하면 되돌립니다.
let markLine = Promise.resolve();
const pendingMarks = new Map(); // 저장을 기다리는 표시와, 서버에 있는 값
const FLAGS = { like: 'liked', save: 'saved', repost: 'repostd', hide: 'hidden' };
function mark(p, kind, on) {
  const set = (value) => {
    if (p[FLAGS[kind]] === value) return;
    p[FLAGS[kind]] = value;
    if (kind in p) p[kind] += value ? 1 : -1;
  };
  const account = me;
  const key = `${p.id} ${kind}`;
  const pending = pendingMarks.get(key) || { count: 0, value: p[FLAGS[kind]] };
  pendingMarks.set(key, pending);
  pending.count += 1;
  set(on);
  render();
  saving += 1;
  changes += 1;
  markLine = markLine.then(() => server.mark(account, p.id, kind, on)).then(() => { pending.value = on; }, failed).finally(() => {
    pending.count -= 1;
    if (!pending.count) {
      pendingMarks.delete(key);
      if (account === me && p[FLAGS[kind]] !== pending.value) {
        set(pending.value);
        render();
      }
    }
    saving -= 1;
    changes += 1;
    if (stale && !saving) refresh();
  });
  return markLine;
}

/* ---------- 화면 그리기 ---------- */

const keyOf = (x) => `${x.dm ? 'message' : x.comments ? 'post' : 'comment'} ${x.id}`;
// 화면 언어로 된 번역. 원문 보기를 눌렀으면 없습니다.
const shownTranslation = (x) => (flipped.has(keyOf(x)) ? null : x.translated?.[state.lang]);
// 두 언어가 섞였으면 null입니다.
const guessLang = (text) => {
  const ko = /[가-힣]/.test(text);
  const vi = /[ăđơưạ-ỹ]/i.test(text.normalize('NFC'));
  return ko === vi ? null : ko ? 'ko' : 'vi';
};
const languageName = (code) => {
  try { return new Intl.DisplayNames([state.lang], { type: 'language' }).of(code); } catch { return code; }
};

function translationHtml(x) {
  const bar = (label, act, button) => `<div class="translated"><i>${icon('globe')}</i>${label}${act ? ` <button type="button" data-act="${act}">${button}</button>` : ''}</div>`;
  if (x.translated?.[state.lang]) {
    return shownTranslation(x) ? bar(t('translatedFrom', esc(languageName(x.lang))), 'original', t('showOriginal')) : bar(t('isOriginal'), 'original', t('showTranslation'));
  }
  if (translating.has(keyOf(x))) return bar(t('translating'));
  // 아직 번역되지 않은 다른 언어의 글
  const text = [x.text, x.review?.good, x.review?.bad, ...(x.poll?.options || []).map((o) => o.text)].filter(Boolean).join(' ');
  const needs = me && !x.translated && /\p{L}/u.test(text) && guessLang(text) !== state.lang;
  return needs ? bar('', 'translate', t('translate')) : '';
}

// 글 속의 인터넷 주소를 새 탭으로 여는 링크로 바꿉니다. 주소 뒤에 붙은 조사와 문장 부호는 뺍니다.
function linkHtml(text) {
  let html = '';
  let end = 0;
  for (const found of text.matchAll(/(^|[^\w@.\/-])((?:https?:\/\/|www\.)[\w\u00c0-\u036f\u1e00-\u1eff\-.~:\/?#[\]@!$&'()*+,;=%]+)/gi)) {
    const start = found.index + found[1].length;
    let url = found[2];
    const extra = () => /[.,:;!?'*([]$/.test(url) || (url.endsWith(')') && url.split(')').length > url.split('(').length) || (url.endsWith(']') && url.split(']').length > url.split('[').length);
    while (extra()) url = url.slice(0, -1);
    const href = /^http/i.test(url) ? url : `https://${url}`;
    if (!/^https?:\/\/(?:[a-z\d](?:[a-z\d-]*[a-z\d])?\.)+[a-z][a-z\d-]*[a-z\d](?::\d{1,5})?(?:[\/?#]|$)/i.test(href)) continue;
    html += `${esc(text.slice(end, start))}<a class="link" href="${esc(href)}" target="_blank" rel="noopener noreferrer nofollow ugc">${esc(url)}</a>`;
    end = start + url.length;
  }
  return html + esc(text.slice(end));
}

const heldHtml = (x) => (x.held ? `<p class="held">${t('held')}</p>` : '');

const textHtml = (x) => {
  const tr = shownTranslation(x);
  const lang = tr ? state.lang : x.lang;
  return x.text ? `<p class="post-text"${lang ? ` lang="${esc(lang)}"` : ''}>${linkHtml(tr ? tr.body : x.text)}</p>` : '';
};

const reviewRows = (r) => [
  ['area', r.area], ['type', t('types')[r.type]], ['rent', r.rent !== null && t('money', r.rent)], ['deposit', r.deposit !== null && t('money', r.deposit)],
  ['how', t('hows')[r.how]], ['year', r.year && t('yearOf', r.year)], ['good', r.good], ['bad', r.bad],
].filter((row) => row[1]);

function timeLeft(ends) {
  const minutes = Math.max(1, Math.ceil((ends - Date.now()) / 60000));
  if (minutes < 60) return t('leftMinutes', minutes);
  if (minutes < 1440) return t('leftHours', Math.floor(minutes / 60));
  return t('leftDays', Math.floor(minutes / 1440));
}

// 투표하기 전에는 고르는 단추, 투표했거나 끝난 뒤에는 결과를 보여 줍니다.
function pollHtml(p) {
  const { options, counts, total, mine, known, ends } = p.poll;
  const tr = shownTranslation(p);
  const over = p.poll.closed || Date.now() >= ends;
  const most = counts && Math.max(...counts);
  const rows = options.map((o, i) => {
    const text = esc(tr?.[`option${i + 1}`] || o.text);
    const image = o.photo ? `<img src="${esc(o.photo)}" alt="">` : '';
    if (!counts) return `<button type="button" class="choice" data-act="vote" data-n="${i + 1}" ${over || !known ? 'disabled' : ''}>${image}<span>${text}</span></button>`;
    const share = total ? Math.round((counts[i] / total) * 100) : 0;
    return `<li class="result${total && counts[i] === most ? ' top' : ''}" style="--share:${share}%">${image}<span>${text}${mine === i + 1 ? ` <b class="my-vote">${t('myVote')}</b>` : ''}</span><b>${share}%</b></li>`;
  }).join('');
  return `<div class="poll" tabindex="-1">${counts ? `<ul>${rows}</ul>` : `<div role="group" aria-label="${t('poll')}">${rows}</div>`}
    <small>${known ? `${t('votes', total)} · ${over ? t('pollEnded') : timeLeft(ends)}` : t('pollUnknown')}</small></div>`;
}

function postHtml(p) {
  const act = (name, ic, label, count) =>
    `<button type="button" data-act="${name}" ${name === 'reply' ? '' : `aria-pressed="${!!p[`${name}d`]}"`} aria-label="${label}${count === undefined ? '' : ` ${count}`}"><i>${icon(ic)}</i>${count || ''}</button>`;
  const tr = shownTranslation(p);
  const paper = p.paper && (p.paper[tr ? state.lang : p.lang] || p.paper.ko);
  const items = p.mine ? [['edit', 'edit'], ['remove', 'remove']] : [...(p.author ? [['follow', isFollowed(p) ? 'unfollow' : 'follow']] : []), ['report', 'report'], ['hide', 'hide']];
  return `<article class="post" data-id="${p.id}">
    ${faceLink(p)}
    <div class="post-body">
      <div class="post-head">${nameLink(p)}<small><a href="#post/${p.id}" aria-label="${esc(t('openPost', p.name))}, ${esc(ago(p.at))}">${esc(ago(p.at))}</a>${p.edited ? ` · ${t('edited')}` : ''}</small>
        <button type="button" data-act="menu" aria-label="${t('postMenu')}" aria-expanded="${menuId === p.id}">${icon('dots')}</button></div>
      ${menuId === p.id ? `<div class="pop">${items.map(([a, label]) => `<button type="button" data-act="${a}">${t(label)}</button>`).join('')}</div>` : ''}
      ${heldHtml(p)}${translationHtml(p)}
      ${textHtml(p)}
      ${p.review ? `<div class="review"><dl>${reviewRows({ ...p.review, ...tr }).map(([k, v]) => `<dt>${t(k)}</dt><dd${p.lang && !tr && (k === 'good' || k === 'bad') ? ` lang="${esc(p.lang)}"` : ''}>${k === 'good' || k === 'bad' ? linkHtml(v) : esc(v)}</dd>`).join('')}</dl></div>` : ''}
      ${p.poll ? pollHtml(p) : ''}
      ${p.videoUrl ? `<div class="clip"><video class="photo" playsinline preload="none" poster="${esc(p.photoUrl)}" src="${esc(p.videoUrl)}" aria-label="${t('videoAlt')}"></video><button type="button" data-play aria-label="${t('playVideo')}">${icon('play')}</button></div>` : p.photoUrl ? `<img class="photo" src="${esc(p.photoUrl)}" alt="${t('photoAlt')}">` : ''}
      ${paper ? `<div class="paper"><h2>${esc(paper[0])}</h2><ul>${paper.slice(1).map((i) => `<li>${esc(i)}</li>`).join('')}</ul></div>` : ''}
      <div class="actions">
        ${act('reply', 'reply', t('comments'), p.comments.length)}
        ${act('repost', 'repost', t('repost'), p.repost)}
        ${act('like', 'heart', t('like'), p.like)}
        ${act('save', 'bookmark', t('save'))}
      </div>
    </div>
  </article>`;
}

const commentHtml = (c) => `<li class="comment" data-comment="${c.id}">${faceLink(c)}
  <div><div class="post-head">${nameLink(c)}<small>${esc(ago(c.at))}</small>
    ${c.mine ? `<button type="button" data-act="remove-comment" aria-label="${t('deleteComment')}">${icon('x')}</button>` : `<button type="button" class="text" data-act="report" aria-label="${esc(t('reportComment', c.name))}">${t('report')}</button>`}</div>
  ${heldHtml(c)}${translationHtml(c)}${textHtml(c)}</div></li>`;

// 글에 '@내 닉네임'이 있는지 봅니다. '@민수야'는 민수, '@민수정'은 그런 닉네임이 있으면 민수정을 부른 것으로 봅니다.
function mentionsMe(text, names) {
  if (!text?.includes('@')) return false;
  const low = (s) => (s || '').normalize('NFC').toLowerCase();
  const my = low(state.name);
  if (!my) return false;
  const longer = names.map(low).filter((n) => n.length > my.length && n.startsWith(my));
  const word = /[\p{Script=Latin}\p{N}_]/u; // 라틴 글자 이름은 낱말이 끝나는 곳까지 같아야 합니다. 이메일 주소의 @는 뺍니다.
  return low(text).split('@').some((rest, i, parts) => i && !/[\p{Script=Latin}\p{N}._-]$/u.test(parts[i - 1])
    && rest.startsWith(my) && !longer.some((n) => rest.startsWith(n)) && !(word.test(my.at(-1)) && word.test(rest[my.length] || '')));
}
// 알림: 다른 사람이 내 글에 남긴 댓글, 글이나 댓글에서 나를 부른 것(멘션), 나를 팔로우한 것. c는 그 댓글이나 글입니다.
// key는 서버에 읽음으로 적는 이름, fresh는 아직 안 읽었는지입니다.
function findNotices() {
  const posts = [...state.queued, ...state.posts]; // 아직 목록에 펼치지 않은 새 글도 봅니다.
  const names = posts.flatMap((p) => [p, ...p.comments]).map((x) => x.name);
  const read = new Set(state.read);
  return [
    ...posts.filter((p) => visible(p) && !p.extra).flatMap((p) => [p, ...p.comments].filter((c) => !c.mine)
      .map((c) => ({ key: `${c === p ? 'p' : 'c'}${c.id}`, at: c.at, p, c, mention: mentionsMe(c.text, names) }))
      .filter((n) => n.mention || (p.mine && n.c !== p))),
    ...state.followers.map((f) => ({ key: `f${f.id}`, at: f.at, c: f })),
  ].map((n) => ({ ...n, fresh: n.at > state.seen && !read.has(n.key) })).sort((a, b) => b.at - a.at);
}
// 칸 전체를 누르면 글로, 동그라미와 이름을 누르면 그 사람의 프로필로 갑니다.
const noticeHtml = ({ key, p, c, mention, fresh }) => `<div class="notice${fresh ? ' fresh' : ''}" data-key="${key}">${faceLink(c, c.author || c.id)}<div>${nameLink(c, c.author || c.id)} <small>${esc(ago(c.at))}</small>${fresh ? `<span class="unseen">${t('unread')}</span>` : ''}<br>
  <a class="go" href="#${p ? `post/${p.id}` : `user/${c.id}`}">${t(!p ? 'newFollower' : mention ? 'newMention' : 'newComment')}${p ? `<span class="hit-text">${esc(shownTranslation(c)?.body || c.text)}</span>` : ''}</a></div></div>`;
const countText = (n) => (n > 99 ? '99+' : String(n));

// 읽음은 화면을 먼저 바꾸고 저장합니다. 저장하지 못하면 다음에 가져올 때 안 읽은 것으로 돌아갑니다.
async function saveRead(work) {
  saving += 1;
  changes += 1;
  setTimeout(render); // 누른 링크가 먼저 열리게 합니다.
  await work().catch((error) => { console.error(error); lastLoaded = ''; });
  saving -= 1;
  changes += 1;
  if (stale && !saving) refresh(true);
}
function readNotice(key) {
  if (!findNotices().some((n) => n.key === key && n.fresh)) return;
  state.read = [...state.read, key];
  saveRead(() => server.readNotice(key));
}
$('readAll').addEventListener('click', () => {
  const [newest] = findNotices();
  if (!newest) return;
  state.seen = Math.max(state.seen, newest.at);
  saveRead(() => server.readAllNotices(newest.at));
  document.querySelector(`[data-notice="${noticeTab}"]`).focus();
});

const isFollowed = (p) => state.follows.some((f) => f.id === p.author);
const inTab = (p) => (tab === 'all' ? !p.extra : !!p.author && isFollowed(p));
const followButton = (f) => {
  const on = state.follows.some((x) => x.id === f.id);
  return `<button type="button" class="${on ? 'btn-line' : 'btn-dark'} follow" data-person="${esc(f.id)}" aria-label="${esc(t(on ? 'unfollowName' : 'followName', f.name))}">${t(on ? 'unfollow' : 'follow')}</button>`;
};
const personHtml = (button) => (f) => `<div class="follow-row">${faceLink(f, f.id)}<span>${nameLink(f, f.id)}</span>${button(f)}</div>`;
const unblockButton = (f) => `<button type="button" class="btn-line" data-unblock="${esc(f.id)}" aria-label="${esc(t('unblockName', f.name))}">${t('unblock')}</button>`;
// 팔로잉, 팔로워, 차단한 사람. 본인만 봅니다.
const peopleHtml = () => [['followingN', state.follows, followButton], ['followersN', state.followers, followButton], ['blocksN', state.blocks, unblockButton]]
  .map(([title, list, button]) => {
    const hidden = title === 'followersN' ? state.hiddenFollowers : 0;
    return list.length + hidden ? `<h2 class="group">${t(title, list.length + hidden)}</h2>${list.map(personHtml(button)).join('')}${hidden ? `<p class="note">${t('hiddenFollowers', hidden)}</p>` : ''}` : '';
  }).join('');

/* 유저 프로필 */
const userId = () => (openUser === 'me' ? me : openUser);
const cardId = () => openTalk || userId(); // 프로필이 필요한 사람
const isMember = () => !!me && !guest;
const siteInfo = () => window.siteInfo?.() || {}; // 지도 사이트 안에서는 fit.js가 대학교 목록을 줍니다.
const uniName = (name) => (state.lang !== 'ko' && siteInfo().unis?.find((u) => u.name === name)?.en) || name;
const nationName = (code) => {
  try { return new Intl.DisplayNames([state.lang], { type: 'region' }).of(code); } catch { return code; }
};
function cardHtml(c, buttons) {
  const facts = [[t('uni'), c.uni && uniName(c.uni)], [t('nation'), c.nation && nationName(c.nation)], [t('langs'), c.langs?.map(languageName).join(', ')],
    [t('joined'), new Date(c.joined).toLocaleDateString(state.lang, { year: 'numeric', month: 'long', timeZone: 'Asia/Seoul' })]].filter((f) => f[1]);
  return `<div class="cover${c.coverUrl ? ' with-image' : ''}" style="--c:${esc(c.color)}">${c.coverUrl ? `<img src="${esc(c.coverUrl)}" alt="">` : ''}</div>
    <div class="card-top">${avatar(c)}<div class="card-acts">${buttons}</div></div>
    <h2>${esc(c.name)}</h2>
    ${c.bio ? `<p class="bio">${linkHtml(c.bio)}</p>` : ''}
    <dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
    <p class="counts"><span><b>${c.following}</b> ${t('following')}</span> <span><b>${c.followers}</b> ${t('followers')}</span></p>`;
}
const isBlocked = (id) => state.blocks.some((b) => b.id === id);
function userCardHtml(c) {
  const act = (name, label, kind = 'btn-line') => `<button type="button" class="${kind}" data-user-act="${name}">${t(label)}</button>`;
  if (c.id === me) return cardHtml(c, guest ? act('login', 'loginToEdit') : act('edit', 'editProfile') + act('people', 'peopleList')) + (guest ? '' : `<p class="note">${t('cardNote')}</p>`);
  const menu = `<button type="button" class="card-menu" data-user-act="menu" aria-label="${t('userMenu')}" aria-expanded="${menuId === 'user'}">${icon('dots')}</button>
    ${menuId === 'user' ? `<div class="pop">${isBlocked(c.id) ? '' : `<button type="button" data-user-act="block">${t('block')}</button>`}<button type="button" data-user-act="report">${t('reportUser')}</button></div>` : ''}`;
  // 상대가 받지 않거나 닉네임만 정한 사람이면 단추를 보이지 않습니다.
  const write = !isBlocked(c.id) && ['ok', 'off', 'login'].includes(c.dm) ? `<button type="button" class="card-menu" data-user-act="talk" aria-label="${esc(t('talkWith', c.name))}" title="${t('talk')}">${icon('mail')}</button>` : '';
  return cardHtml(c, menu + write + (isBlocked(c.id) ? unblockButton(c) : followButton(c)));
}

/* 메시지 */
const unreadTalks = () => state.inbox.reduce((sum, x) => sum + x.unread, 0);
const unreadCount = () => findNotices().filter((n) => n.fresh).length + unreadTalks(); // 메뉴의 '알림'에 적는 수
const inboxHtml = (x) => `<div class="notice${x.unread ? ' fresh' : ''}" data-talk="${x.id}">${faceLink(x, x.id)}<div>${nameLink(x, x.id)} <small>${esc(ago(x.last.at))}</small>${x.unread ? `<em class="count">${countText(x.unread)}<span class="unseen">${t('unread')}</span></em>` : ''}<br>
  <a class="go" href="#talk/${x.id}" aria-label="${esc(t('openTalk', x.name))}"><span class="hit-text">${x.last.mine ? `${t('meSaid')} ` : ''}${esc((!x.last.mine && x.last.translated?.[state.lang]?.body) || x.last.text)}</span></a></div></div>`;
const clock = (at) => new Date(at).toLocaleTimeString(state.lang, { hour: 'numeric', minute: '2-digit' });
const dayOf = (at) => new Date(at).toLocaleDateString(state.lang, { year: 'numeric', month: 'long', day: 'numeric' });
const messageHtml = (m, i, list) => `${i && dayOf(list[i - 1].at) === dayOf(m.at) ? '' : `<li class="day">${dayOf(m.at)}</li>`}<li class="message${m.mine ? ' mine' : ''}" data-message="${m.id}">
  <div class="bubble">${m.mine ? '' : translationHtml(m)}${textHtml(m)}</div>
  <small>${m.mine ? `<span class="unseen">${t('meSaid')}</span>` : ''}${clock(m.at)} <button type="button" data-act="${m.mine ? 'remove' : 'report'}" aria-label="${t(m.mine ? 'removeMessage' : 'reportMessage')}">${t(m.mine ? 'remove' : 'report')}</button></small></li>`;

let drawnName = '';
// 지금 그려진 유저 프로필과 글 목록. 같으면 다시 그리지 않아 누르던 단추가 바뀌지 않습니다.
let drawnCard = '';
let drawnPosts = '';
// 다시 그려도 보던 동영상은 이어서 나오게 그 칸을 그대로 옮겨 넣습니다.
function drawPosts(html) {
  // 전체 화면으로 보는 중에 칸을 바꾸면 전체 화면이 풀리므로, 끝난 뒤에 그립니다.
  if (all('video', $('posts')).some((v) => v === document.fullscreenElement || v.webkitDisplayingFullscreen)) return;
  drawnPosts = html;
  const focused = document.activeElement;
  const watched = all('video', $('posts')).filter((v) => !v.paused || v.currentTime);
  $('posts').innerHTML = html;
  for (const v of watched) all('video', $('posts')).find((x) => x.getAttribute('src') === v.getAttribute('src'))?.parentElement.replaceWith(v.parentElement);
  if (watched.includes(focused) && focused.isConnected) focused.focus({ preventScroll: true });
}
// 누르기 전에는 가운데에 재생 단추만 둡니다. 브라우저의 조작 단추는 받기 전의 동영상을 가운데를 눌러 재생할 수 없습니다.
function playClip(button) {
  const player = button.parentElement.querySelector('video');
  button.remove();
  player.controls = true;
  player.focus({ preventScroll: true });
  player.play().catch((error) => console.error(error)); // 재생할 수 없으면 error에서 알립니다.
}
for (const type of ['fullscreenchange', 'webkitendfullscreen']) document.addEventListener(type, () => setTimeout(render), true);
document.addEventListener('play', (e) => { for (const v of all('video')) if (v !== e.target) v.pause(); }, true);
// 지도 같은 다른 메뉴로 가면 이 화면은 숨기만 하므로 직접 멈춥니다.
document.addEventListener('timeupdate', (e) => { if (window.frameElement?.getClientRects().length === 0) e.target.pause(); }, true);
document.addEventListener('error', (e) => { if (e.target.matches?.('#posts video')) toast(t('videoFailed')); }, true);

let drawn = ''; // 지금 그려진 대화. 같으면 다시 그리지 않아 고른 글자와 스크롤이 그대로 남습니다.
const MOST_MESSAGES = 1000; // 서버가 한 번에 주는 수
function drawTalk() {
  const who = card?.id === openTalk ? card : null;
  const c = who?.data;
  const wait = !isMember() ? 'talkLogin' : status === 'error' || who?.failed ? 'error' : !who || c === undefined ? 'loading' : !c ? 'noUser' : isBlocked(c.id) ? 'talkBlocked' : '';
  const list = !wait && talk?.id === openTalk ? talk.list : null;
  // 보낼 수 없어도 전에 나눈 대화는 볼 수 있습니다.
  const stop = wait || c.dm === 'ok' ? '' : c.dm === 'off' ? 'talkOff' : 'talkClosed';
  $('talkForm').hidden = !!wait || !!stop;
  $('talkNote').hidden = !!wait;
  $('talkStop').hidden = !stop;
  $('talkStop').textContent = stop && t(stop);
  const name = c ? `${faceLink(c, c.id)}${nameLink(c, c.id)}${wait || c.id === me ? '' : `<button type="button" class="btn-line" data-user-act="block" aria-label="${esc(t('blockName', c.name))}">${t('block')}</button>`}` : '';
  if (name !== drawnName) { drawnName = name; $('talkWho').innerHTML = name; }
  $('talkText').placeholder = t('talkIn');
  const buttons = wait === 'talkLogin' ? `<button type="button" class="btn-dark retry" data-user-act="login">${t('login')}</button>` : wait === 'talkBlocked' ? unblockButton(c) : wait === 'error' ? `<button type="button" class="btn-line retry" data-retry>${t('retry')}</button>` : '';
  const html = wait ? `<li class="empty">${t(wait)}</li>${buttons && `<li class="talk-act">${buttons}</li>`}` : !list ? `<li class="empty">${t(talk?.failed ? 'talkFailed' : 'loading')}</li>`
    : `${list.length >= talk.got && talk.most < MOST_MESSAGES ? `<li class="talk-act"><button type="button" class="btn-line" data-act="older">${t('olderTalk')}</button></li>` : ''}${list.map(messageHtml).join('') || `<li class="empty">${t('emptyTalk')}</li>`}`;
  if (html === drawn) return;
  const page = document.documentElement;
  const down = page.scrollHeight - page.clientHeight - scrollY; // 아래 끝까지 남은 거리
  const first = $('talkList').querySelector('[data-message]')?.dataset.message;
  const focused = $('talkList').contains(document.activeElement) && document.activeElement.closest('[data-message]')?.dataset.message;
  const act = focused && document.activeElement.dataset.act;
  drawn = html;
  $('talkList').innerHTML = html;
  if (focused) $('talkList').querySelector(`[data-message="${focused}"] [data-act="${act}"]`)?.focus({ preventScroll: true });
  // 끝을 보고 있었으면 새 메시지를 따라가고, 앞의 것을 더 불러왔으면 보던 자리를 지킵니다.
  const older = first && list?.[0] && list[0].id < Number(first) && list.some((m) => m.id === Number(first));
  if (!first || down < 80) scrollTo(0, page.scrollHeight);
  else if (older) scrollTo(0, page.scrollHeight - page.clientHeight - down);
}

function render() {
  const shown = view === 'ask' && !narrow.matches ? 'home' : view;
  const home = shown === 'home';
  const single = shown === 'post';
  const profile = shown === 'profile';
  const user = shown === 'user';
  const talking = shown === 'talk';
  const notices = findNotices();
  const fresh = { all: notices.filter((n) => n.fresh).length, mention: notices.filter((n) => n.fresh && n.mention).length, messages: unreadTalks() };
  const post = single && findPost(openId);
  const waiting = state.queued.filter(visible);

  document.body.classList.toggle('asking', shown === 'ask');
  $('homeTop').hidden = !home;
  $('back').hidden = !single && !user && !talking;
  $('backTitle').textContent = t(talking ? 'talk' : user ? 'profile' : 'post');
  $('readAll').hidden = shown !== 'notifications' || noticeTab === 'messages' || !fresh.all;
  all('[data-count]').forEach((el) => {
    const n = fresh[el.dataset.count];
    el.hidden = !n;
    el.innerHTML = `${countText(n)}<span class="unseen">${t('unread')}</span>`;
  });
  $('shelf').hidden = shown !== 'bookmarks';
  $('noticeTabs').hidden = shown !== 'notifications';
  $('viewTitle').hidden = home || single || user || talking;
  $('viewTitle').textContent = user || talking ? '' : t(shown);
  $('posts').classList.toggle('single', single);
  for (const [key, value] of [['shelf', shelf], ['notice', noticeTab], ['tab', tab], ['lang', state.lang]]) {
    all(`[data-${key}]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset[key] === value));
  }

  const mapLabel = { ko: '추천', vi: 'Gợi ý', en: 'Recommendations' }[state.lang];
  const mapLink = `<a href="../" aria-label="${mapLabel}"><span><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg></i><b>${mapLabel}</b></span></a>`;
  $('menu').innerHTML = Object.entries(MENU).map(([key, ic]) =>
    (key === 'notifications' ? mapLink : '') +
    `<a data-key="${key}" href="#${key}" aria-label="${t(key)}" ${key === shown ? 'aria-current="page"' : ''}><span><i class="${key === 'home' && waiting.length ? 'dot' : ''}">${icon(ic)}</i><b>${t(key)}</b>${key === 'notifications' && fresh.all + fresh.messages ? `<em class="count">${countText(fresh.all + fresh.messages)}</em>` : ''}</span></a>`).join('');
  const inTabCount = waiting.filter(home ? inTab : () => true).length;
  $('newPosts').hidden = !inTabCount || (!home && shown !== 'explore');
  $('newPosts').textContent = t('newPosts', inTabCount);

  all('[data-me="avatar"]').forEach((el) => {
    el.style.setProperty('--c', state.self?.color || (me ? colorOf(me) : '#8b98a5'));
    if (state.self?.face) el.innerHTML = `<img src="${esc(state.self.face)}" alt="">`;
    else if (state.name) el.textContent = [...state.name][0];
    else el.innerHTML = icon('user');
  });
  all('[data-me="name"]').forEach((el) => { el.textContent = state.name || t(me ? 'noName' : 'signedOut'); });

  const inView = {
    home: inTab,
    explore: (p) => !p.extra,
    bookmarks: (p) => ({ saved: p.saved, liked: p.liked, mine: p.mine, follows: false })[shelf],
    post: (p) => p === post,
    profile: (p) => p.mine,
    user: (p) => !!p.author && p.author === userId(),
  }[shown] || (() => false);
  const list = state.posts.filter((p) => visible(p) && inView(p));
  const theirs = user && card?.id === userId() ? card : null;
  const userEmpty = () => (!userId() ? 'needLogin' : theirs?.failed ? 'error' : theirs?.data === undefined ? 'loading' : !theirs.data ? (card.id === me ? 'nickTitle' : 'noUser') : isBlocked(card.id) ? 'emptyBlocked' : card.id === me ? 'emptyProfile' : 'emptyUser');
  const inbox = shown === 'notifications' && noticeTab === 'messages';
  const empty = inbox && !isMember() && status === 'ready' ? 'talkLogin' : status !== 'ready' ? (db ? status : 'notConnected') : !me && (profile || shown === 'notifications' || shown === 'bookmarks') ? 'needLogin' : user ? userEmpty() : home && tab === 'following' ? (state.follows.length ? 'emptyFollowed' : 'emptyFollowing') : {
    bookmarks: { saved: 'emptySaved', liked: 'emptyLiked', mine: 'emptyProfile', follows: 'emptyFollows' }[shelf],
    post: 'emptyPost', profile: 'emptyProfile', notifications: inbox ? (inboxReady ? 'emptyInbox' : 'loading') : noticeTab === 'mention' ? 'emptyMentions' : 'emptyNotifications', more: 'emptyMore',
  }[shown] || 'emptyList';
  const shownNotices = inbox ? (status === 'ready' ? state.inbox : []) : shown === 'notifications' ? notices.filter((n) => noticeTab === 'all' || n.mention) : [];
  const people = shown === 'bookmarks' && shelf === 'follows' && status === 'ready' ? peopleHtml() : '';
  $('userCard').hidden = !theirs?.data || status !== 'ready';
  const cardNow = $('userCard').hidden ? '' : userCardHtml(theirs.data);
  if (cardNow !== drawnCard) { drawnCard = cardNow; $('userCard').innerHTML = cardNow; }
  $('posts').hidden = talking;
  $('talk').hidden = !talking;
  if (talking) drawTalk();
  const postsNow = shownNotices.map(inbox ? inboxHtml : noticeHtml).join('') || people || (theirs && !theirs.data ? '' : list.map(postHtml).join('')) || `<p class="empty${empty === 'error' ? ' bad' : ''}">${t(empty)}</p>${empty === 'error' ? `<button type="button" class="btn-line retry" data-retry>${t('retry')}</button>` : empty === 'talkLogin' ? `<button type="button" class="btn-dark retry" data-user-act="login">${t('login')}</button>` : empty === 'nickTitle' ? `<button type="button" class="btn-line retry" data-user-act="name">${t('nickTitleShort')}</button>` : ''}`;
  if (postsNow !== drawnPosts) drawPosts(postsNow);

  $('comments').hidden = !post;
  if (post) {
    $('commentCount').textContent = t('commentsN', post.comments.length);
    $('commentList').innerHTML = post.comments.map(commentHtml).join('') || `<li class="empty">${t('noComments')}</li>`;
  }
  $('profileCard').hidden = !profile;
  $('signIn').hidden = !!me && !guest;
  $('changeName').hidden = !me || !$('nameForm').hidden;
  $('signOut').hidden = !me || guest; // 익명 계정은 로그아웃하면 다시 쓸 수 없습니다.
  const hiddenCount = state.posts.filter((p) => p.hidden).length;
  $('showHidden').hidden = !hiddenCount;
  $('showHidden').textContent = t('hiddenN', hiddenCount);
}

function applyLanguage() {
  document.documentElement.lang = state.lang;
  document.title = t('title');
  all('[data-t]').forEach((el) => { el.textContent = t(el.dataset.t); });
  all('[data-t-label]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.tLabel)));
  all('[data-t-title]').forEach((el) => { el.title = t(el.dataset.tTitle); });
  all('[data-t-hint]').forEach((el) => { el.placeholder = t(el.dataset.tHint); });
  all('[data-t-alt]').forEach((el) => { el.alt = t(el.dataset.tAlt); });
  $('reasons').innerHTML = Object.entries(t('reasons')).map(([k, v]) => `<label><input type="radio" name="reason" value="${k}" required> ${v}</label>`).join('');
  $('send').textContent = t(editing ? 'saveEdit' : 'publish');
  $('switchLang').value = state.lang;
  drawPoll();
  if ($('editCard').open) drawChoices();
}

function setLanguage(lang) {
  state.lang = lang;
  store.save(state);
  applyLanguage();
  render();
}

let toastTimer;
function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('on'), 2600);
}

/* ---------- 화면 이동 ---------- */

function route() {
  const key = location.hash.slice(1);
  const postId = /^post\/(\d+)$/.exec(key);
  const user = /^user\/(me|[0-9a-f-]{36})$/.exec(key);
  const talkTo = /^talk\/([0-9a-f-]{36})$/.exec(key);
  const last = { view, id: openId ?? openUser ?? openTalk, y: scrollY };
  const fromMenu = $('menu').contains(document.activeElement);
  view = postId ? 'post' : user ? 'user' : talkTo ? 'talk' : Object.hasOwn(MENU, key) ? key : 'home';
  openId = postId && Number(postId[1]);
  openUser = user && user[1];
  openTalk = talkTo && talkTo[1];
  menuId = null;
  const now = { view, id: openId ?? openUser ?? openTalk };
  const same = (a, b) => !!a && a.view === b.view && a.id === b.id;
  if (same(last, now)) return render();
  if ($('editCard').open && cardState() === before) $('editCard').close(); // 고치던 내용이 있으면 지우지 않게 열어 둡니다.

  const inner = (x) => x.view === 'post' || x.view === 'user' || x.view === 'talk'; // 뒤로 가기가 있는 화면
  const from = started && inner(last) && same(trail.at(-1), now) ? trail.pop() : null; // 뒤로 옴
  if (!from) trail = inner(now) && started ? [...trail, last].slice(-30) : [];
  if (inner(now) && !history.state) history.replaceState({ inApp: started }, '');
  if (view === 'post') {
    showQueued((p) => p.id === openId);
    if (commentPost !== openId) $('commentForm').reset();
    commentPost = openId;
  }
  if (user && userId()) {
    if (card?.id !== userId()) card = { id: userId() };
    showQueued((p) => p.author === userId());
    if (started) refresh();
  }
  if (openTalk) {
    if (card?.id !== openTalk) card = { id: openTalk };
    if (talk?.id !== openTalk) { talk = { id: openTalk, list: null, most: 100 }; $('talkForm').reset(); }
    drawn = '';
    $('talkList').textContent = '';
    if (started) { refresh(); loadTalk(); }
  }
  if (view === 'notifications' && started) loadInbox();
  render();
  if (!openTalk) scrollTo(0, from ? from.y : 0);
  if (from && last.view === 'post' && view !== 'post') document.querySelector(`.post[data-id="${last.id}"] .post-head small a`)?.focus({ preventScroll: true });
  else if (inner(now)) $('back').focus({ preventScroll: true });
  else if (fromMenu) $('menu').querySelector('[aria-current]')?.focus({ preventScroll: true });
}

function go(key) {
  location.hash = key;
  route();
}

/* ---------- 로그인 ---------- */

function showDialog(id) {
  // 창을 닫을 때 글 쓰는 칸으로 돌아가 다시 열리지 않게 합니다.
  document.activeElement?.blur();
  if (!$(id).open) $(id).showModal();
}

// 닉네임을 정했는지 확인하고, 아니면 닉네임 창을 엽니다. 로그인은 하지 않아도 됩니다.
function canWrite() {
  if (!db) toast(t('notConnected'));
  else if (status !== 'ready') toast(t(status));
  else if (!me) askName();
  else if (nameFor !== me) {
    toast(t('loading'));
    refresh();
  } else if (!state.name) askName();
  else return true;
  return false;
}

async function signIn() {
  if (!db) return toast(t('notConnected'));
  sessionStorage.setItem('gj-community.back', location.hash);
  const { error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
  if (error) failed(error);
}

function changeAccount(id) {
  if (id === me) return;
  upload?.abort();
  me = id;
  changes += 1;
  Object.assign(state, NOBODY);
  if (card) card = { id: card.id };
  talkJob += 1;
  inboxJob += 1;
  talkSince = inboxSince = 0;
  inboxReady = false;
  if (talk) talk = { id: talk.id, list: null, most: 100 };
  drawn = '';
  $('talkList').textContent = '';
  // 이전 계정의 표시가 남지 않게 합니다.
  for (const p of [...state.posts, ...state.queued]) {
    Object.assign(p, { mine: false, liked: false, saved: false, repostd: false, hidden: false });
    if (p.poll) Object.assign(p.poll, { mine: null, counts: p.poll.closed ? p.poll.counts : null });
  }
  // 다른 탭에서 로그아웃했거나 로그인이 풀렸을 때는 쓰던 내용을 남겨 둡니다.
  if (signingOut || (id && draftOwner && id !== draftOwner)) {
    resetComposer();
    $('commentForm').reset();
    $('talkForm').reset();
    $('chatLog').textContent = '';
    askJob += 1;
    asking = false;
    sizeQuestion();
  }
  if (id) draftOwner = id;
  editName(false);
  if (!joining) all('dialog[open]').forEach((d) => d.close());
  render();
}

function leavePost() {
  if (history.state?.inApp) return history.back();
  // 브라우저 기록의 바로 앞이 커뮤니티가 아닐 때는 이 화면에 오기 전에 보던 곳으로 직접 갑니다.
  const to = trail.at(-1);
  go(!to ? 'home' : to.id ? `${to.view}/${to.id}` : to.view);
  if (openId || openUser || openTalk) history.replaceState({ inApp: false }, '');
}

/* ---------- 글쓰기 ---------- */

const form = $('composer');
const draft = $('draft');

const isPollEdit = () => state.posts.some((p) => p.id === editing && p.poll);
// 후기 표가 있는 예전 글은 본문이 비어 있어도 됩니다.
// 투표를 넣은 글은 질문과 선택지를 모두 적어야 합니다.
const isEmpty = () => (poll ? !draft.value.trim() || poll.some((o) => !o.text.trim() || o.busy) || pollLength() < 5
  : !draft.value.trim() && (!photoUrl || isPollEdit()) && !state.posts.some((p) => p.id === editing && p.review));

function syncComposer() {
  draft.style.height = 'auto';
  draft.style.height = `${draft.scrollHeight}px`;
  $('send').disabled = photoBusy || isEmpty();
}

// video: 동영상이면 url은 첫 장면입니다.
function setPhoto(url, video = null) {
  photoJob += 1;
  photoBusy = false;
  photoUrl = url;
  if (clip?.blob && clip !== video) URL.revokeObjectURL(clip.url);
  clip = video;
  $('preview').hidden = !url;
  const [image, player] = $('preview').querySelectorAll('img, video');
  image.hidden = !!clip;
  player.hidden = !clip;
  if (clip) {
    player.poster = url;
    player.preload = clip.blob ? 'metadata' : 'none';
    player.src = clip.url;
  } else {
    player.removeAttribute('src');
    player.load(); // 재생하던 동영상을 놓아줍니다.
    if (url) image.src = url;
  }
  $('removePhoto').dataset.tLabel = clip ? 'removeVideo' : 'removePhoto'; // 언어를 바꿔도 이름이 맞게 합니다.
  $('removePhoto').setAttribute('aria-label', t($('removePhoto').dataset.tLabel));
  $('photo').value = '';
  if (url) form.classList.add('active');
  syncComposer();
}

/* 투표 만들기. poll은 선택지 목록 [{ text, photo: 줄인 사진 주소, busy }]이고, 투표를 넣지 않으면 null입니다. */
const MOST_OPTIONS = 4;
const TIMES = { pollDays: [7, 1440], pollHours: [23, 60], pollMinutes: [59, 1] };
let pollFor = null; // 사진을 고르는 중인 선택지
const pollLength = () => Object.entries(TIMES).reduce((sum, [id, [, minutes]]) => sum + Number($(id).value) * minutes, 0);

function drawPoll() {
  $('pollBox').hidden = !poll;
  $('pickPoll').setAttribute('aria-expanded', !!poll);
  $('pickPoll').disabled = !!editing;
  draft.placeholder = t(poll ? 'pollAsk' : 'draft');
  if (!poll) return $('pollOptions').replaceChildren();
  $('pollOptions').innerHTML = poll.map((o, i) => `<div class="poll-option">
    <button type="button" class="poll-photo" data-poll-photo="${i}" aria-label="${t(o.photo ? 'dropOptionPhoto' : 'optionPhoto', i + 1)}" ${o.busy ? 'disabled' : ''}>${o.photo ? `<img src="${esc(o.photo)}" alt=""><i>${icon('x')}</i>` : icon('image')}</button>
    <span class="poll-text"><input maxlength="25" data-poll-text="${i}" aria-label="${t('option', i + 1)}" placeholder="${t('option', i + 1)}" value="${esc(o.text)}">
    ${i > 1 ? `<button type="button" data-poll-less="${i}" aria-label="${t('dropOption', i + 1)}">${icon('x')}</button>` : ''}</span>
    <span class="poll-end">${i === poll.length - 1 && i < MOST_OPTIONS - 1 ? `<button type="button" data-poll-more aria-label="${t('addOption')}">${icon('plus')}</button>` : ''}</span></div>`).join('');
}

function setPoll(options) {
  poll = options;
  pollFor = null;
  // 새로 열거나 지우면 기간을 하루로 되돌립니다.
  for (const id of Object.keys(TIMES)) Object.assign($(id), { value: id === 'pollDays' ? 1 : 0, disabled: false });
  drawPoll();
  syncComposer();
}

// 7일을 고르면 시간과 분은 0으로, 5분보다 짧으면 5분으로 맞춥니다.
function fixPollTime() {
  const whole = $('pollDays').value === '7';
  for (const id of ['pollHours', 'pollMinutes']) {
    if (whole) $(id).value = 0;
    $(id).disabled = whole;
  }
  if (pollLength() < 5) $('pollMinutes').value = 5;
}

for (const [id, [most]] of Object.entries(TIMES)) $(id).innerHTML = Array.from({ length: most + 1 }, (_, n) => `<option>${n}</option>`).join('');
$('pickPoll').addEventListener('click', () => {
  if (poll) return $('pollOptions').querySelector('input').focus();
  form.classList.add('active');
  setPoll([{ text: '' }, { text: '' }]);
  $('pollOptions').querySelector('input').focus();
});
$('dropPoll').addEventListener('click', () => { setPoll(null); draft.focus(); });
$('pollBox').addEventListener('input', (e) => { if (e.target.dataset.pollText) poll[e.target.dataset.pollText].text = e.target.value; });
$('pollBox').addEventListener('change', (e) => {
  if (!Object.hasOwn(TIMES, e.target.id)) return;
  fixPollTime();
  syncComposer();
});
$('pollBox').addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset.pollText) e.preventDefault(); }); // 쓰는 도중에 올라가지 않게 합니다.
$('pollBox').addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  const { pollPhoto, pollLess } = button.dataset;
  if (pollPhoto) {
    const option = poll[pollPhoto];
    if (!option.photo) {
      pollFor = option;
      return $('pollPhoto').click();
    }
    option.photo = null;
  } else if (pollLess) poll.splice(pollLess, 1);
  else if ('pollMore' in button.dataset) poll.push({ text: '' });
  else return;
  drawPoll();
  syncComposer();
  const inputs = all('input', $('pollOptions'));
  if (pollPhoto) $('pollOptions').querySelector(`[data-poll-photo="${pollPhoto}"]`).focus();
  else inputs.at(-1).focus();
});
$('pollPhoto').addEventListener('change', async (e) => {
  const [file] = e.target.files;
  const option = pollFor;
  e.target.value = '';
  if (!file || !option) return;
  option.busy = true;
  drawPoll();
  syncComposer();
  const url = await shrinkPhoto(file, 600).catch(() => null);
  option.busy = false;
  if (!poll?.includes(option)) return; // 줄이는 동안 투표나 선택지를 지움
  option.photo = url;
  if (!url) toast(t('imageOnly'));
  drawPoll();
  syncComposer();
});

function showEmojis(on) {
  $('emojiBox').hidden = !on;
  $('pickEmoji').setAttribute('aria-expanded', on);
}

function resetComposer() {
  editing = null;
  setPoll(null);
  form.reset();
  setPhoto(null);
  showEmojis(false);
  form.classList.remove('active');
  $('send').textContent = t('publish');
}

const isWritten = () => !!photoUrl || !!editing || !!draft.value.trim() || !!poll?.some((o) => o.text.trim() || o.photo || o.busy);

function startEdit(p) {
  if (form.inert) return;
  if (p.poll?.total) { render(); return toast(t('pollLocked')); } // 서버도 막습니다.
  if (isWritten() && !confirm(t('askDiscard'))) return;
  resetComposer();
  editing = p.id;
  drawPoll();
  go('home');
  draft.value = p.text;
  form.classList.add('active');
  $('send').textContent = t('saveEdit');
  setPhoto(p.photoUrl || null, p.videoUrl ? { url: p.videoUrl } : null);
  scrollTo(0, 0);
  draft.focus();
}

// 사진을 줄여서 저장합니다. 다시 그리기 때문에 촬영 위치 같은 정보도 빠집니다.
async function shrinkPhoto(file, most = 1080) {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, most / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const context = canvas.getContext('2d');
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

/* 동영상 붙이기. 크기, 형식, 하루 개수는 서버도 확인합니다(supabase/video.sql). */
const MOST_BYTES = 30 * 1024 * 1024;
const MOST_SECONDS = 60;
const VIDEO_TYPES = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm' };
const isVideo = (file) => file.type.startsWith('video/') || Object.hasOwn(VIDEO_TYPES, file.name.split('.').pop().toLowerCase());

// MP4와 MOV에서 휴대폰이 촬영 위치를 적는 칸(udta, meta, uuid)을 비웁니다. 자리는 그대로 두어 영상에는 영향이 없습니다.
// 형식은 파일 이름이 아니라 내용으로 정합니다.
async function dropPlace(file, type) {
  const blanks = [];
  let opened = false; // 영상 정보(moov)를 읽었는지
  const walk = async (from, to, inside) => {
    while (from + 8 <= to) {
      const head = new DataView(await file.slice(from, Math.min(from + 16, to)).arrayBuffer());
      const name = String.fromCharCode(...new Uint8Array(head.buffer, 4, 4));
      let size = head.getUint32(0);
      let start = 8;
      if (size === 1 && head.byteLength === 16) {
        size = head.getUint32(8) * 2 ** 32 + head.getUint32(12);
        start = 16;
      } else if (!size) size = inside ? 8 : to - from; // 안쪽의 0은 빈자리, 맨 바깥의 0은 끝까지입니다.
      if (size < start || from + size > to) {
        if (opened && !inside) return; // 끝에 다른 것이 붙었거나 조금 잘린 파일도 재생됩니다.
        throw new Error('videoOnly');
      }
      if (['udta', 'meta', 'uuid'].includes(name)) blanks.push([from + 4, new TextEncoder().encode('free')], [from + start, new Uint8Array(size - start)]);
      else if (['moov', 'trak', 'mdia'].includes(name)) await walk(from + start, from + size, true);
      if (name === 'moov') opened = true;
      from += size;
    }
  };
  const isWebm = [...new Uint8Array(await file.slice(0, 4).arrayBuffer())].join() === '26,69,223,163';
  if (!isWebm) await walk(0, file.size);
  const realType = isWebm ? 'video/webm' : type === 'video/webm' ? 'video/mp4' : type;
  const parts = [];
  let done = 0;
  for (const [at, bytes] of blanks) {
    parts.push(file.slice(done, at), bytes);
    done = at + bytes.length;
  }
  return new Blob([...parts, file.slice(done)], { type: realType });
}

// 고른 동영상을 확인하고 { photo: 첫 장면, video: clip }을 돌려줍니다. 올릴 수 없으면 안내 문구의 이름을 던집니다.
async function readVideo(file) {
  const end = file.name.split('.').pop().toLowerCase();
  const type = Object.values(VIDEO_TYPES).includes(file.type) ? file.type : !file.type || file.type === 'video/x-m4v' ? VIDEO_TYPES[end] : null;
  if (!type) throw new Error('videoOnly');
  if (file.size > MOST_BYTES) throw new Error('videoBig');
  const blob = await dropPlace(file, type);
  const url = URL.createObjectURL(blob);
  const player = document.createElement('video');
  const until = (event) => new Promise((resolve, reject) => {
    const stop = setTimeout(() => reject(new Error('videoOnly')), 20000);
    player.addEventListener(event, () => { clearTimeout(stop); resolve(); }, { once: true });
    player.addEventListener('error', () => { clearTimeout(stop); reject(new Error('videoOnly')); }, { once: true });
  });
  try {
    Object.assign(player, { muted: true, playsInline: true, preload: 'auto' });
    const [opened, ready] = [until('loadedmetadata'), until('loadeddata')];
    ready.catch(() => {});
    player.src = url;
    await opened;
    if (player.duration === Infinity) { // 브라우저로 녹화한 WebM은 끝까지 가 봐야 길이를 압니다.
      const moved = until('seeked');
      player.currentTime = 1e7;
      await moved;
      if (player.duration === Infinity) throw new Error('videoOnly');
    }
    if (player.duration > MOST_SECONDS + 0.5) throw new Error('videoLong');
    if (!player.videoWidth) throw new Error('videoOnly');
    // 아이폰은 재생을 시작해야 장면을 불러옵니다. 저전력 모드라 막히면 바로 장면을 찾고, 아무 답이 없으면 ready의 제한 시간에 멈춥니다.
    await Promise.race([player.play().then(() => ready, () => {}), ready]);
    if (player.error) throw new Error('videoOnly');
    player.pause();
    const moved = until('seeked');
    player.currentTime = Math.min(0.1, player.duration / 2);
    await moved;
    const scale = Math.min(1, 1080 / Math.max(player.videoWidth, player.videoHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(player.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(player.videoHeight * scale));
    canvas.getContext('2d').drawImage(player, 0, 0, canvas.width, canvas.height);
    return { photo: canvas.toDataURL('image/jpeg', 0.8), video: { url, blob, type: blob.type, end: Object.keys(VIDEO_TYPES).find((k) => VIDEO_TYPES[k] === blob.type) } };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  } finally {
    player.removeAttribute('src');
    player.load();
  }
}

// 올리는 동안 얼마나 올렸는지 보여 주고, 취소할 수 있게 합니다.
async function sendVideo(account, video) {
  upload = new AbortController();
  const show = (n) => {
    $('uploadBar').value = n;
    $('uploadText').textContent = t('uploadingN', n);
  };
  show(0);
  $('uploading').hidden = false;
  try {
    return await server.addVideo(account, video, show, upload.signal);
  } catch (error) {
    if (account === me) failed(error);
    return null;
  } finally {
    upload = null;
    $('uploading').hidden = true;
  }
}
$('stopUpload').addEventListener('click', () => upload?.abort());
addEventListener('beforeunload', (e) => {
  if (!upload) return;
  e.preventDefault();
  e.returnValue = '';
});

$('pickPhoto').addEventListener('click', () => $('photo').click());
$('photo').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const video = isVideo(file);
  if (video && !isMember()) {
    e.target.value = '';
    toast(t('videoLogin'));
    return showDialog('login');
  }
  const job = photoJob += 1;
  photoBusy = true;
  form.classList.add('active');
  syncComposer();
  if (video) toast(t('videoReading'));
  let problem = 'imageOnly';
  const made = await (video ? readVideo(file) : shrinkPhoto(file).then((photo) => ({ photo, video: null }))).catch((error) => {
    if (video) problem = ['videoBig', 'videoLong'].includes(error.message) ? error.message : 'videoOnly';
    return null;
  });
  if (job !== photoJob) return made?.video && URL.revokeObjectURL(made.video.url);
  if (made) return setPhoto(made.photo, made.video);
  setPhoto(photoUrl, clip);
  toast(t(problem));
});
$('removePhoto').addEventListener('click', () => setPhoto(null));

$('emojiBox').innerHTML = EMOJIS.map((e) => `<button type="button" aria-label="${e}">${e}</button>`).join('');
$('pickEmoji').addEventListener('click', () => showEmojis($('emojiBox').hidden));
$('emojiBox').addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button || draft.value.length + button.textContent.length > draft.maxLength) return;
  draft.setRangeText(button.textContent, draft.selectionStart, draft.selectionEnd, 'end');
  form.classList.add('active');
  syncComposer();
});

// 도구 단추는 다 누른 뒤에 칸을 펼칩니다. 누르는 중에 펼치면 단추가 밀려 클릭이 빗나갑니다.
form.addEventListener('focusin', (e) => { if (!e.target.closest('.composer-bar')) form.classList.add('active'); });
form.querySelector('.composer-bar').addEventListener('click', () => form.classList.add('active'));
form.addEventListener('input', syncComposer);
// 칸의 폭이 바뀌면 안내 문구나 쓰던 글의 줄 수도 바뀌므로 높이를 다시 맞춥니다.
let draftWidth = 0;
new ResizeObserver(() => {
  if (draft.clientWidth === draftWidth) return;
  draftWidth = draft.clientWidth;
  if (draftWidth) syncComposer();
}).observe(draft);
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (form.inert || !canWrite()) return;
  if (isEmpty()) return;
  const id = editing;
  const old = id && state.posts.find((p) => p.id === id);
  if (id && !old) return toast(t('emptyPost')); // 다른 곳에서 지운 글
  // 새 글은 모두 자유게시글입니다. 예전 글을 고칠 때는 원래 분류와 후기 표를 그대로 둡니다.
  const content = { text: draft.value.trim(), photo: null, cat: old?.cat || 'free', kind: old?.kind, review: old?.review };
  const newPoll = !id && poll && { minutes: pollLength(), options: poll.map((o) => ({ text: o.text.trim(), photo: o.photo })) };
  const samePhoto = !!photoUrl && photoUrl === old?.photoUrl;
  if (samePhoto) content.photo = old.photo;
  const account = me;
  form.inert = true;
  $('send').textContent = t('sending');
  let newVideo = null;
  if (clip?.blob) {
    newVideo = await sendVideo(account, clip);
    if (newVideo && account !== me) {
      server.removeVideo(newVideo);
      newVideo = null;
    }
    if (!newVideo) {
      form.inert = false;
      $('send').textContent = t(editing ? 'saveEdit' : 'publish');
      return;
    }
  }
  if (newVideo || old?.video) content.video = newVideo || (clip ? old.video : null);
  const saved = await send(async () => {
    const newPhoto = photoUrl && !samePhoto ? await (await fetch(photoUrl)).blob() : null;
    for (const o of newPoll ? newPoll.options : []) if (o.photo) o.photo = await (await fetch(o.photo)).blob();
    const done = await server.savePost(account, content, id, newPhoto, newPoll, newVideo);
    if (done && old?.photo && !samePhoto) server.removePhoto(old.photo);
    if (done && old?.video && content.video !== old.video) server.removeVideo(old.video);
    return done || 'gone';
  });
  form.inert = false;
  $('send').textContent = t(editing ? 'saveEdit' : 'publish');
  if (account !== me || !saved) return;
  if (saved === 'gone') return toast(t('emptyPost'));
  tab = 'all';
  resetComposer();
  toast(t(id ? 'editSaved' : 'posted'));
  translate({ id: saved, comments: [] }, true);
});

$('cancelPost').addEventListener('click', () => {
  if (!isWritten() || confirm(t('askDiscard'))) resetComposer();
});
$('sidePost').addEventListener('click', () => {
  if (!canWrite()) return;
  if (view !== 'home') go('home');
  scrollTo(0, 0);
  draft.focus();
});

/* ---------- 글 목록과 메뉴 ---------- */

const refocus = (id, act, n) => document.querySelector(`.post[data-id="${id}"] [data-act="${act}"]${n ? `[data-n="${n}"]` : ''}`)?.focus({ preventScroll: true });

async function hidePost(p, message) {
  const done = mark(p, 'hide', true);
  toast(t(message));
  if (view === 'post' && openId === p.id) leavePost();
  await done;
}

function flip(x) {
  const key = keyOf(x);
  if (!flipped.delete(key)) flipped.add(key);
  render();
}

// 글을 올린 뒤에는 조용히 번역하고, 버튼을 눌렀을 때는 실패를 알려 줍니다.
async function translate(x, quiet) {
  const key = keyOf(x);
  const busy = translating.has(key);
  (busy ? translateAgain : translating).add(key);
  render();
  if (busy) return;
  try {
    await server.translate(...key.split(' ').map((v, i) => (i ? Number(v) : v)));
    await (x.dm ? loadTalk() : refresh(true));
  } catch (error) {
    console.error(error);
    if (quiet !== true) toast(t(error.context?.status === 429 ? 'translateLimit' : 'translateFailed'));
  }
  translating.delete(key);
  if (translateAgain.delete(key)) return translate(x, true);
  render();
}

const ACTIONS = {
  menu(p) { menuId = menuId === p.id ? null : p.id; render(); refocus(p.id, 'menu'); },
  original(p) { flip(p); refocus(p.id, 'original'); },
  translate,
  reply(p) {
    if (view !== 'post') go(`post/${p.id}`);
    $('commentText').focus();
  },
  save(p) { mark(p, 'save', !p.saved); toast(t(p.saved ? 'savedOn' : 'savedOff')); refocus(p.id, 'save'); },
  like(p) { mark(p, 'like', !p.liked); refocus(p.id, 'like'); },
  repost(p) { mark(p, 'repost', !p.repostd); refocus(p.id, 'repost'); },
  edit: startEdit,
  async remove(p) {
    if (form.inert || !confirm(t('askRemovePost'))) return;
    const done = await send(() => server.removePost(p.id));
    if (!done) return;
    if (editing === p.id) resetComposer();
    toast(t('postRemoved'));
    if (view === 'post' && openId === p.id) leavePost();
  },
  hide(p) { hidePost(p, 'postHidden'); },
  follow(p) { render(); follow({ id: p.author, name: p.name }, !isFollowed(p)); },
  async vote(p, n) {
    if (!me || guest) {
      toast(t('pollLogin'));
      return showDialog('login');
    }
    const done = await send(() => server.vote(p.id, n));
    if (!done) return;
    if (done !== 'done') toast(t(done === 'already' ? 'pollAlready' : 'pollClosed'));
    document.querySelector(`.post[data-id="${p.id}"] .poll`)?.focus({ preventScroll: true });
  },
  report(p) { openReport(p.id); },
};

function openReport(id) {
  reportId = id;
  $('reportTitle').textContent = t(id.message ? 'reportMessageTitle' : id.user ? 'reportUserTitle' : id.comment ? 'reportCommentTitle' : 'reportTitle');
  $('report').querySelector('form').reset();
  $('report').showModal();
}

// 팔로우는 로그인한 사람만 합니다. 취소는 누구나 할 수 있습니다.
async function follow(person, on) {
  if (on && (!me || guest)) {
    toast(t('followLogin'));
    return showDialog('login');
  }
  if (!canWrite()) return;
  if (!await send(() => server.follow(me, person.id, on))) return;
  toast(t(on ? 'followed' : 'unfollowed', person.name));
  document.querySelector(`[data-person="${person.id}"]`)?.focus({ preventScroll: true });
}

async function block(person, on) {
  if (!canWrite() || (on && !confirm(t('askBlock', person.name)))) return;
  if (!await send(() => server.block(me, person.id, on))) return;
  showQueued((p) => p.author === person.id); // 차단을 풀면 다시 보이는 글은 새 글이 아닙니다.
  render();
  toast(t(on ? 'blockDone' : 'unblockDone', person.name));
}

// 유저 프로필의 단추
const USER_ACTIONS = {
  menu() { menuId = menuId === 'user' ? null : 'user'; render(); document.querySelector('#userCard [data-user-act="menu"]').focus(); },
  block: () => block(card.data, true),
  report: () => canWrite() && openReport({ user: card.id }),
  login: () => showDialog('login'),
  talk() {
    if (isMember()) return canWrite() && go(`talk/${card.id}`);
    toast(t('talkLogin'));
    showDialog('login');
  },
  name: () => askName(),
  edit: () => openEditor(),
  people() { shelf = 'follows'; go('bookmarks'); },
};

// 읽기는 누구나, 나머지는 닉네임을 정한 뒤에 할 수 있습니다. 투표와 팔로우는 로그인했는지 따로 확인합니다.
const OPEN_ACTIONS = ['menu', 'original', 'reply', 'vote', 'follow'];

document.addEventListener('click', (e) => {
  // 아무것도 쓰지 않고 다른 곳을 누르면 글 쓰는 칸을 접습니다.
  if (!e.composedPath().includes(form) && !e.target.closest('#sidePost') && !isWritten()) {
    if (poll) setPoll(null);
    form.classList.remove('active');
    showEmojis(false);
  }
  const pick = (key) => e.target.closest(`button[data-${key}]`)?.dataset[key];
  if (e.target.closest('[data-soon]')) return toast(t('soon'));
  if (e.target.closest('[data-retry]')) { status = 'loading'; render(); return refresh(); }
  if (pick('shelf')) { shelf = pick('shelf'); return render(); }
  if (pick('notice')) {
    noticeTab = pick('notice');
    if (noticeTab === 'messages') loadInbox();
    return render();
  }
  if (pick('tab')) { tab = pick('tab'); return render(); }
  if (pick('lang')) return setLanguage(pick('lang'));
  const notice = e.target.closest('.notice[data-key]');
  if (notice && e.target.closest('a')) return readNotice(notice.dataset.key);
  if (pick('person')) {
    const person = [card?.data, ...state.follows, ...state.followers].find((f) => f?.id === pick('person'));
    return person && follow(person, !state.follows.some((f) => f.id === person.id));
  }
  if (pick('unblock')) return block(state.blocks.find((b) => b.id === pick('unblock')), false);
  const act = e.target.closest('[data-user-act]')?.dataset.userAct;
  if (act) {
    if (act !== 'menu' && menuId !== null) { menuId = null; render(); }
    return USER_ACTIONS[act]();
  }

  const play = e.target.closest('#posts .clip')?.querySelector('[data-play]'); // 첫 장면 어디를 눌러도 재생합니다.
  if (play) return playClip(play);
  const button = e.target.closest('#posts [data-act]');
  const post = e.target.closest('#posts .post');
  if (button) {
    const act = button.dataset.act;
    if (act !== 'menu') menuId = null;
    if (!OPEN_ACTIONS.includes(act) && !canWrite()) return render();
    return ACTIONS[act](findPost(post.dataset.id), act === 'vote' ? Number(button.dataset.n) : undefined);
  }
  if (menuId !== null) { menuId = null; return render(); }
  if (post && view !== 'post' && !e.target.closest('a, button, video') && !String(getSelection())) go(`post/${post.dataset.id}`);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || menuId === null) return;
  const id = menuId;
  menuId = null;
  render();
  if (id === 'user') return document.querySelector('#userCard [data-user-act="menu"]')?.focus();
  refocus(id, 'menu');
});

function showQueued(match) {
  state.posts = [...state.queued.filter(match), ...state.posts].sort((a, b) => b.at - a.at || b.id - a.id);
  state.queued = state.queued.filter((p) => !match(p));
}
$('newPosts').addEventListener('click', () => { showQueued(view === 'explore' ? () => true : inTab); render(); });
$('back').addEventListener('click', leavePost);

$('cancelReport').addEventListener('click', () => $('report').close());
$('report').querySelector('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const reason = new FormData(e.target).get('reason');
  const id = reportId;
  $('report').close();
  if (!canWrite() || !await send(() => (id.message ? server.reportMessage(id.message, reason) : id.user ? server.reportProfile(id.user, reason) : id.comment ? server.reportComment(id.comment, reason) : server.report(id, reason)))) return;
  if (id.user || id.message) return toast(t('userReported'));
  if (id.comment) { toast(t('commentReported')); return $('commentText').focus({ preventScroll: true }); }
  const post = state.posts.find((p) => p.id === id);
  if (post) return hidePost(post, 'reported');
  // 이 신고로 모두에게 숨겨져 목록에서 이미 빠진 글. 운영자가 되살려도 내 화면에서는 숨겨 둡니다.
  server.mark(me, id, 'hide', true).catch(console.error);
  toast(t('reported'));
  if (view === 'post' && openId === id) leavePost();
});

/* ---------- 댓글 ---------- */

// 닉네임이 없으면 쓰기 전에 정하게 합니다.
for (const box of [form, $('commentForm')]) {
  for (const type of ['click', 'beforeinput']) {
    box.addEventListener(type, (e) => {
      if (me && state.name) return;
      e.preventDefault();
      e.stopPropagation();
      canWrite();
    }, true);
  }
}

$('commentForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const box = e.target;
  const text = $('commentText').value.trim();
  const post = findPost(openId);
  if (!text || !post || box.inert || !canWrite()) return;
  box.inert = true;
  const done = await send(() => server.addComment(post.id, text));
  box.inert = false;
  if (done && commentPost === post.id) box.reset();
  if (openId === post.id) $('commentText').focus();
  if (done) translate({ id: done }, true);
});
$('commentList').addEventListener('click', async (e) => {
  const button = e.target.closest('[data-act]');
  if (!button) return;
  const comment = findPost(openId)?.comments.find((c) => c.id === Number(button.closest('.comment').dataset.comment));
  if (!comment) return;
  if (button.dataset.act === 'original') {
    flip(comment);
    return document.querySelector(`[data-comment="${comment.id}"] [data-act="original"]`)?.focus();
  }
  if (button.dataset.act === 'translate') return canWrite() && translate(comment);
  if (button.dataset.act === 'report') return canWrite() && openReport({ comment: comment.id });
  if (!confirm(t('askRemoveComment'))) return;
  if (!await send(() => server.removeComment(comment.id))) return;
  toast(t('commentRemoved'));
  $('commentText').focus();
});

/* ---------- 메시지 ---------- */

// 사이트가 이 화면을 숨겨 두었거나 다른 탭을 보고 있으면 읽은 것으로 치지 않습니다.
const onScreen = (id) => !document.hidden && $(id).getClientRects().length > 0;
let talkJob = 0;
let inboxJob = 0;
let talkSince = 0; // 기다리는 요청을 보낸 때
let inboxSince = 0;
let inboxReady = false; // 메시지 목록을 한 번이라도 받았음
const waiting = (since) => Date.now() - since < 30000; // 느린 인터넷에서 앞 요청을 버리고 새로 보내기를 되풀이하지 않게 합니다.
// check: 주기적으로 확인할 때. 바뀐 것이 없으면 다시 받지 않습니다.
async function loadTalk(check) {
  if (!db || !openTalk || !isMember() || talk?.id !== openTalk || (check && waiting(talkSince))) return;
  const job = talkJob += 1;
  const { id, most } = talk;
  talkSince = Date.now();
  let list;
  let mark;
  try {
    mark = await server.talkMark(id);
    if (job !== talkJob) return;
    if (check && talk.list && mark === talk.mark && most === talk.got) {
      talkSince = 0;
      return readTalk();
    }
    list = await server.talk(me, id, most);
  } catch (error) {
    console.error(error);
    if (job !== talkJob) return;
    talkSince = 0;
    if (talk.list) return;
    talk.failed = true;
    return render();
  }
  if (job !== talkJob) return;
  talkSince = 0;
  Object.assign(talk, { list, mark, got: most, failed: false });
  if (view !== 'talk') return;
  drawTalk();
  readTalk();
}
// 메시지가 그려져 있고 대화의 끝을 보고 있을 때만 읽음으로 적습니다.
function readTalk() {
  const mail = state.inbox.find((x) => x.id === openTalk);
  const newest = talk?.list?.filter((m) => !m.mine).at(-1);
  const page = document.documentElement;
  if (!newest || !$('talkList').querySelector(`[data-message="${newest.id}"]`) || page.scrollHeight - page.clientHeight - scrollY > 80 || newest.id <= (talk.read || 0) || !onScreen('talkList') || isBlocked(openTalk)) return;
  const { id } = talk;
  talk.read = newest.id;
  if (mail) mail.unread = 0;
  saveRead(() => server.readTalk(id, newest.id).catch((error) => { if (talk?.id === id) talk.read = 0; throw error; }));
}
async function loadInbox(check) {
  if (!db || !isMember() || status !== 'ready' || (check && waiting(inboxSince))) return;
  const job = inboxJob += 1;
  const stamp = changes;
  inboxSince = Date.now();
  const inbox = await server.inbox();
  if (job !== inboxJob) return;
  inboxSince = 0;
  const first = !!inbox && !inboxReady;
  if (inbox) inboxReady = true;
  if (!inbox || stamp !== changes || (!first && JSON.stringify(inbox) === JSON.stringify(state.inbox))) return;
  state.inbox = inbox;
  render();
}
// 대화나 메시지 목록을 보고 있을 때는 새 메시지를 자주 확인합니다.
setInterval(() => {
  if (view === 'talk' && onScreen('talkList')) loadTalk(true);
  else if (view === 'notifications' && noticeTab === 'messages' && onScreen('posts')) loadInbox(true);
}, 4000);

const talkText = $('talkText');
function sizeTalk() {
  if (!talkText.getClientRects().length) { talkText.style.height = ''; return; } // 숨어 있을 때는 잴 수 없습니다.
  talkText.style.height = 'auto';
  talkText.style.height = `${talkText.scrollHeight + 2}px`;
}
talkText.addEventListener('input', sizeTalk);
$('talkForm').addEventListener('reset', () => setTimeout(sizeTalk));
talkText.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  $('talkForm').querySelector('button').click(); // requestSubmit()은 iOS 15에 없습니다.
});
$('talkForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const box = e.target;
  const body = talkText.value.trim();
  const id = openTalk;
  if (!body || box.inert || !canWrite()) return;
  box.inert = true;
  let sent = false;
  try {
    await server.sendMessage(id, body);
    sent = true;
  } catch (error) {
    failed(error);
    if (/^dm_(closed|off)$/.test(error?.message)) refresh(); // 그사이 상대가 설정을 바꿨으면 화면도 바꿉니다.
  }
  box.inert = false;
  if (openTalk !== id) return;
  if (sent) {
    box.reset();
    await loadTalk();
    if (openTalk !== id) return;
    scrollTo(0, document.documentElement.scrollHeight);
  }
  talkText.focus({ preventScroll: true });
});
$('talkList').addEventListener('click', async (e) => {
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (!act || !talk?.list) return;
  if (act === 'older') { talk.most += 100; return loadTalk(); }
  const message = talk.list.find((m) => m.id === Number(e.target.closest('.message').dataset.message));
  if (!message) return;
  if (act === 'original') return flip(message);
  if (act === 'translate') return translate(message);
  if (act === 'report') return openReport({ message: message.id });
  if (!confirm(t('askRemoveMessage'))) return;
  try { await server.removeMessage(message.id); } catch (error) { return failed(error); }
  toast(t('messageRemoved'));
  await loadTalk();
  talkText.focus({ preventScroll: true });
});

/* ---------- 프로필과 설정 ---------- */

function editName(on) {
  $('nameForm').hidden = !on;
  $('changeName').hidden = on || !me;
  if (on) {
    $('nameInput').value = state.name;
    $('nameInput').focus();
  }
}
$('changeName').addEventListener('click', () => editName(true));
$('cancelName').addEventListener('click', () => editName(false));
function askName() {
  if ($('nickname').open) return;
  $('nickname').querySelector('form').reset();
  $('guestNote').hidden = $('nickLogin').hidden = !!me;
  showDialog('nickname');
}

// 로그인하지 않았으면 닉네임을 저장하기 전에 익명 계정을 만듭니다.
async function join() {
  joining = true;
  try {
    const id = await server.joinAsGuest();
    guest = true;
    changeAccount(id);
  } finally {
    joining = false;
  }
}

// 처음 정할 때(창)와 나중에 바꿀 때(프로필) 함께 씁니다.
async function saveName(e, input) {
  e.preventDefault();
  const name = input.value.trim();
  if (!name) return input.focus();
  const box = e.target;
  if (box.inert) return;
  const isNew = !state.name;
  box.inert = true;
  const done = await send(async () => {
    try {
      if (!me) await join();
      await server.saveName(me, name, isNew);
      return 'done';
    } catch (error) {
      if (error.code === '23505') return 'nameTaken';
      if (error.code === '23514') return 'nameBad';
      if (error.code === 'anonymous_provider_disabled') return 'guestOff';
      throw error;
    }
  });
  box.inert = false;
  if (done === 'guestOff') { // Supabase에서 익명 로그인을 켜지 않았으면 전처럼 로그인하게 합니다.
    $('nickname').close();
    toast(t(done));
    return showDialog('login');
  }
  if (done === 'nameTaken' || done === 'nameBad') {
    toast(t(done));
    return input.focus();
  }
  if (!done) return;
  $('nickname').close();
  editName(false);
  toast(t('nameSaved'));
}
$('nameForm').addEventListener('submit', (e) => saveName(e, $('nameInput')));
$('nickname').querySelector('form').addEventListener('submit', (e) => saveName(e, $('nickInput')));
$('laterName').addEventListener('click', () => $('nickname').close());
$('nickLogin').addEventListener('click', () => {
  $('nickname').close();
  showDialog('login');
});

/* 프로필 꾸미기 */
const NATION_CODES = ['VN', 'CN', 'UZ', 'NP', 'MN', 'BD', 'FR', 'DE', 'ID', 'IN', 'JP', 'KH', 'KR', 'KZ', 'LA', 'LK', 'MM', 'MY', 'NG', 'PH', 'PK', 'RU', 'TH', 'TR', 'TW', 'US'];
const LANG_CODES = ['ko', 'vi', 'en', 'zh', 'uz', 'ne', 'mn', 'ru', 'bn', 'de', 'fr', 'hi', 'id', 'ja', 'kk', 'km', 'lo', 'ms', 'my', 'si', 'th', 'tl', 'tr', 'ur'];
const MOST_LANGS = 5;
// 고치는 중인 색과 사진 { color, photo, cover: 저장된 사진 이름, face, coverUrl: 보여 줄 주소, fresh: { photo, cover: 새로 골랐는지 } }
let look = null;
let faceJob = 0;
let before = ''; // 꾸미기를 열었을 때의 내용

const cardValues = () => ({
  name: $('cardName').value.trim(), bio: $('cardBio').value.trim() || null, photo: look.photo, cover: look.cover, color: look.color, dm: $('cardDm').value,
  uni: $('cardUni').value || null, nation: $('cardNation').value || null, langs: all('input:checked', $('cardLangs')).map((i) => i.value),
  show_uni: $('showUni').checked, show_nation: $('showNation').checked, show_langs: $('showLangs').checked,
});
const cardState = () => JSON.stringify([cardValues(), look.face, look.coverUrl]);
// 지금 고른 것이 다른 사람에게 어떻게 보이는지 그립니다.
function drawPreview() {
  const v = cardValues();
  $('cardPreview').innerHTML = cardHtml({ ...card.data, ...v, face: look.face, coverUrl: look.coverUrl, uni: v.show_uni && v.uni, nation: v.show_nation && v.nation, langs: v.show_langs ? v.langs : null }, '');
  $('dropFace').hidden = !look.face;
  $('dropCover').hidden = !look.coverUrl;
  all('input', $('cardLangs')).forEach((i) => { i.disabled = !i.checked && v.langs.length >= MOST_LANGS; });
}
// 언어를 바꿔도 고른 것은 그대로 둡니다.
function drawChoices(values = cardValues()) {
  const options = (list, name, value) => `<option value="">${t('notChosen')}</option>${[...new Set([...list, value].filter(Boolean))].map((v) => `<option value="${esc(v)}" ${v === value ? 'selected' : ''}>${esc(name(v))}</option>`).join('')}`;
  const unis = siteInfo().unis || [];
  $('uniField').hidden = !unis.length && !values.uni;
  $('cardUni').innerHTML = options(unis.map((u) => u.name), uniName, values.uni);
  $('cardNation').innerHTML = options(NATION_CODES, nationName, values.nation);
  $('cardLangs').innerHTML = [...new Set([...LANG_CODES, ...values.langs])].map((code) => `<label class="chip"><input type="checkbox" value="${esc(code)}" ${values.langs.includes(code) ? 'checked' : ''}><span>${esc(languageName(code))}</span></label>`).join('');
  $('cardDm').innerHTML = Object.entries(t('dmFrom')).map(([key, label]) => `<option value="${key}" ${key === values.dm ? 'selected' : ''}>${label}</option>`).join('');
  $('swatches').innerHTML = COLORS.map((c, i) => `<label style="--c:${c}"><input type="radio" name="cardColor" value="${c}" aria-label="${t('colorN', i + 1)}" ${c === look.color ? 'checked' : ''}><i></i></label>`).join('');
  drawPreview();
}
async function openEditor() {
  if (!canWrite() || !card?.data || card.id !== me) return;
  const account = me;
  const mine = card.data;
  let saved;
  try { saved = await server.details(); } catch (error) { return failed(error); }
  if (account !== me || view !== 'user' || $('editCard').open) return;
  // 처음 꾸밀 때는 이 브라우저의 내 정보로 채우되, 공개는 모두 꺼 둡니다.
  const v = saved || { uni: siteInfo().uni, nation: siteInfo().nation, langs: [], dm: 'all' };
  look = { color: mine.color, photo: mine.photo, face: mine.face, cover: mine.cover, coverUrl: mine.coverUrl, fresh: {} };
  faceJob += 1;
  $('cardError').textContent = '';
  $('cardName').value = mine.name;
  $('cardBio').value = mine.bio || '';
  for (const [id, key] of [['showUni', 'show_uni'], ['showNation', 'show_nation'], ['showLangs', 'show_langs']]) $(id).checked = !!v[key];
  drawChoices({ uni: v.uni, nation: v.nation, langs: v.langs, dm: v.dm });
  before = cardState();
  showDialog('editCard');
  $('editCard').scrollTop = 0;
}
$('editCard').addEventListener('input', (e) => {
  if (e.target.name === 'cardColor') look.color = e.target.value;
  if (e.target.type !== 'file') drawPreview();
});
// 프로필 사진과 배경 사진. key: 저장할 칸, shown: 보여 줄 주소를 두는 칸, most: 줄일 크기
for (const [pick, input, drop, key, shown, most] of [['pickFace', 'facePhoto', 'dropFace', 'photo', 'face', 400], ['pickCover', 'coverPhoto', 'dropCover', 'cover', 'coverUrl', 1500]]) {
  $(pick).addEventListener('click', () => $(input).click());
  $(input).addEventListener('change', async (e) => {
    const [file] = e.target.files;
    e.target.value = '';
    if (!file) return;
    const job = faceJob += 1;
    $('saveCard').disabled = $('pickFace').disabled = $('pickCover').disabled = true;
    const url = await shrinkPhoto(file, most).catch(() => null);
    if (job !== faceJob) return;
    $('saveCard').disabled = $('pickFace').disabled = $('pickCover').disabled = false;
    $('cardError').textContent = url ? '' : t('imageOnly');
    if (url) { look[shown] = url; look.fresh[key] = true; }
    drawPreview();
  });
  $(drop).addEventListener('click', () => {
    look[shown] = look[key] = null;
    look.fresh[key] = false;
    drawPreview();
    $(pick).focus();
  });
}
const closeEditor = () => {
  if (cardState() !== before && !confirm(t('askDiscard'))) return;
  $('editCard').close();
};
$('editCard').addEventListener('cancel', (e) => { e.preventDefault(); if (!$('editCard').querySelector('form').inert) closeEditor(); });
$('cancelCard').addEventListener('click', closeEditor);
$('editCard').addEventListener('close', () => { faceJob += 1; $('saveCard').disabled = $('pickFace').disabled = $('pickCover').disabled = false; });
$('editCard').querySelector('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const box = e.target;
  const values = cardValues();
  if (box.inert || !me || card?.id !== me) return;
  if (!values.name) return $('cardName').focus();
  const account = me;
  const { photo, cover } = card.data;
  const { face, coverUrl, fresh } = look;
  box.inert = true;
  $('cardError').textContent = '';
  const done = await send(async () => {
    try {
      const file = async (url) => (await fetch(url)).blob();
      await server.saveProfile(account, values, { photo: fresh.photo && await file(face), cover: fresh.cover && await file(coverUrl) });
      return 'done';
    } catch (error) {
      if (error.code === '23505') return 'nameTaken';
      if (error.code === '23514') return error.message.includes('profiles_name') ? 'nameBad' : 'cardBad';
      console.error(error);
      return 'failed';
    }
  });
  box.inert = false;
  if (account !== me) return;
  if (done !== 'done') {
    $('cardError').textContent = t(done || 'failed');
    return $(done === 'nameTaken' || done === 'nameBad' ? 'cardName' : 'saveCard').focus();
  }
  if (photo && (fresh.photo || !values.photo)) server.removePhoto(photo);
  if (cover && (fresh.cover || !values.cover)) server.removePhoto(cover);
  $('editCard').close();
  toast(t('cardSaved'));
  document.querySelector('#userCard [data-user-act="edit"]')?.focus();
});

$('signIn').addEventListener('click', () => showDialog('login'));
$('google').addEventListener('click', signIn);
$('cancelLogin').addEventListener('click', () => $('login').close());
$('signOut').addEventListener('click', async () => {
  if ((isWritten() || $('commentText').value.trim() || $('talkText').value.trim()) && !confirm(t('askDiscard'))) return;
  signingOut = true;
  const { error } = await db.auth.signOut({ scope: 'local' });
  signingOut = false;
  if (error) return failed(error);
  toast(t('signedOutDone'));
  render();
});
$('showHidden').addEventListener('click', async () => {
  if (await send(() => server.showHidden(me))) toast(t('hiddenShown'));
});
$('switchLang').addEventListener('change', (e) => setLanguage(e.target.value));

/* ---------- 채팅 ---------- */

// 로그인하면 AI가 답하고, 로그인하지 않았거나(익명 계정 포함) AI를 쓸 수 없으면 질문 속 단어로 글을 찾습니다.
const question = $('question');
const COMMON = /^(어디|무엇|무슨|뭐|뭘|어떻|어떤|언제|누구|누가|왜|있|없|알려|알고|아시는|아시나|아는|주세|주실|좋|싶|하는|하나요|할까|해야|해요|되나|되는|관련|게시글|게시물|질문|추천|찾아|찾고)|^(the|and|for|what|where|how|có|không|mình|tôi|bạn|biết|nào|được|cần|những|cho|người|trong|của|là|và|gì|đâu|ở|ai|분|분이|분은|분들)$/;
const PARTICLE = /(에서는|에서|으로|에게|까지|부터|이랑|하고|은|는|이|가|을|를|에|의|도|로|와|과|랑)$/;
const words = (s) => s.normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];

function searchPosts(text) {
  const terms = [...new Set(words(text).filter((w) => !COMMON.test(w)))];
  return [...state.queued, ...state.posts].filter(visible).map((p) => {
    const review = p.review ? reviewRows(p.review).map((row) => row[1]) : [];
    const inPost = words([p.text, p.name, ...Object.values(p.translated || {}).flatMap(Object.values), ...Object.values(p.paper || {}).flat(), ...(p.poll?.options || []).map((o) => o.text), ...review].filter(Boolean).join(' '));
    const score = terms.reduce((sum, w) => {
      if (!/[가-힣]/.test(w)) return sum + (w.length > 1 && inPost.includes(w) ? 2 : 0);
      const stem = w.length > 1 ? w.replace(PARTICLE, '') : w;
      if (stem.length === 1) return sum + (inPost.some((x) => x.replace(PARTICLE, '') === stem) ? 2 : 0);
      if (inPost.some((x) => x.includes(stem))) return sum + 2;
      return sum + (stem.length > 2 && inPost.some((x) => x.startsWith(stem.slice(0, 2))) ? 1 : 0);
    }, 0);
    return { p, score };
  }).filter((r) => r.score).sort((a, b) => b.score - a.score).slice(0, 3).map((r) => r.p);
}

function hitHtml(p) {
  const { text, good, bad } = { text: p.text, ...p.review, ...p.translated?.[state.lang] };
  const line = p.translated?.[state.lang]?.body || text || good || bad || t(p.video ? 'video' : 'onlyPhoto');
  return `<button type="button" class="hit" data-post="${p.id}">${byline(p)} <small>${esc(ago(p.at))}</small><span class="hit-text">${esc(line)}</span></button>`;
}

const wordResult = (text, why) => {
  const found = searchPosts(text);
  return `${why ? `<p>${t(why)}</p>` : ''}<p>${found.length ? t('found', found.length) : t('notFound')}</p>${found.map(hitHtml).join('')}<p class="note">${t('notAi')}</p>`;
};

// file: 함께 읽을 사진이나 PDF { type, data }. 있으면 낱말로 대신 찾지 않습니다.
async function aiResult(text, file) {
  const instead = (note) => (file ? `<p>${t(note)}</p>` : wordResult(text, note));
  try {
    const { answer, posts, unread } = await server.answer(text, file);
    if (unread) return `<p>${t('fileUnread')}</p>`;
    if (!posts.length) return `<p>${t('aiNone')}</p>`;
    const pick = () => posts.map((id) => [...state.queued, ...state.posts].find((p) => p.id === id && visible(p))).filter(Boolean);
    if (pick().length < posts.length) await refresh(true); // 화면에 아직 없는 새 글
    const found = pick();
    return found.length ? `<p class="answer">${esc(answer)}</p>${found.map(hitHtml).join('')}<p class="note">${t('byAi')}</p>` : instead('aiFailed');
  } catch (error) {
    console.error(error);
    return instead(error.context?.status === 429 ? 'aiLimit' : 'aiFailed');
  }
}

let asking = false;
let askJob = 0; // 로그아웃하면 번호가 바뀌어 늦게 온 답을 버립니다.
function sizeQuestion() {
  question.style.height = 'auto';
  question.style.height = `${question.scrollHeight}px`;
  $('askSend').disabled = asking || !question.value.trim();
}

$('askForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = question.value.trim();
  if (!text || asking) return;
  const log = $('chatLog');
  const useAi = !!me && !guest;
  log.insertAdjacentHTML('beforeend', `<div class="q">${esc(text)}</div><div class="a">${useAi ? `<p>${t('aiWait')}</p>` : wordResult(text, db && 'aiLogin')}</div>`);
  const box = log.lastElementChild;
  asking = useAi;
  const job = askJob += 1;
  question.value = '';
  sizeQuestion();
  const showQuestion = () => { log.scrollTop += box.previousElementSibling.getBoundingClientRect().top - log.getBoundingClientRect().top - 16; };
  showQuestion();
  if (!asking) return;
  const html = await aiResult(text);
  if (job !== askJob) return;
  asking = false;
  sizeQuestion();
  box.innerHTML = html;
  showQuestion();
});

question.addEventListener('input', sizeQuestion);
question.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
  e.preventDefault();
  $('askSend').click();
});

$('chatLog').addEventListener('click', (e) => {
  const hit = e.target.closest('.hit');
  if (!hit) return;
  showQueued(() => true);
  if (!findPost(hit.dataset.post)) {
    render();
    return toast(t('emptyPost'));
  }
  tab = 'all';
  if (view !== 'home') history.pushState(null, '', '#home');
  view = 'home';
  openId = openUser = openTalk = null;
  render();
  const post = document.querySelector(`.post[data-id="${hit.dataset.post}"]`);
  scrollTo(0, post.getBoundingClientRect().top + scrollY - 55);
  post.classList.remove('found');
  void post.offsetWidth; // 같은 글을 다시 눌러도 강조가 처음부터 나오게 합니다.
  post.classList.add('found');
  post.tabIndex = -1;
  post.focus({ preventScroll: true });
});

$('chatClose').addEventListener('click', () => {
  document.body.classList.add('chat-closed');
  $('chatOpen').focus();
});
$('chatOpen').addEventListener('click', () => {
  document.body.classList.remove('chat-closed');
  question.focus();
});

/* ---------- 시작 ---------- */

all('[data-icon]').forEach((el) => { el.innerHTML = icon(el.dataset.icon); });
$('switchLang').innerHTML = Object.entries(TEXT).map(([lang, text]) => `<option value="${lang}" lang="${lang}">${text.languageName}</option>`).join('');
applyLanguage();
narrow.addEventListener('change', render);
// 다른 탭에서 바꾼 내용을 맞춥니다.
addEventListener('storage', (e) => {
  if (e.key !== store.key) return;
  const { lang } = store.load();
  if (TEXT[lang]) state.lang = lang;
  applyLanguage();
  render();
});
history.scrollRestoration = 'manual';

// Google에서 돌아온 주소를 정리하고 보던 화면으로 갑니다.
const returned = new URLSearchParams(location.search);
const loginError = returned.get('error') || new URLSearchParams(location.hash.slice(1)).get('error');
const backTo = sessionStorage.getItem('gj-community.back');
if (loginError) {
  history.replaceState(null, '', location.pathname + (backTo || ''));
  toast(t(loginError === 'access_denied' ? 'loginCanceled' : 'loginFailed'));
} else if (returned.has('code') && backTo) {
  history.replaceState(null, '', location.pathname + location.search + backTo);
}
sessionStorage.removeItem('gj-community.back');

addEventListener('hashchange', route);
route();
started = true;

if (db) {
  // 이 안에서 서버를 바로 부르면 멈출 수 있어 잠깐 뒤에 부릅니다.
  db.auth.onAuthStateChange((event, session) => {
    const id = session?.user.id || null;
    guest = !!session?.user.is_anonymous;
    if (event !== 'INITIAL_SESSION' && id === me) return;
    changeAccount(id);
    setTimeout(async () => {
      if (event === 'INITIAL_SESSION' && !id && returned.has('code')) toast(t('loginFailed'));
      loadTalk();
      await refresh();
      if (me && nameFor === me && !state.name) askName();
    });
  });
  setInterval(() => { if (!document.hidden) refresh(true); }, 60000);
  setInterval(checkLatest, 5000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(true); });
}
