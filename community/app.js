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
  image: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="8.5" cy="8.5" r="1.5"/><path d="m4 18 6-5 4 3 3-3 4 4"/>',
  gif: '<rect x="3" y="3" width="18" height="18" rx="3"/><path stroke-width="1.6" d="M10 10H7.5v4H10v-2M12.5 10v4M15 14v-4h2.5M15 12h2"/>',
  poll: '<circle cx="5" cy="7" r="2"/><circle cx="5" cy="17" r="2"/><path d="M11 7h10M11 17h10"/>',
  smile: '<circle cx="12" cy="12" r="9"/><path d="M8 14c1 2 2.5 3 4 3s3-1 4-3M9 9h.01M15 9h.01"/>',
  schedule: '<path d="M20 9V4H3v16h6M3 8h17M7 2v3M16 2v3"/><circle cx="16.5" cy="16.5" r="5"/><path d="M16.5 14v3h2"/>',
  pin: '<path d="M12 22s7-6.5 7-12a7 7 0 0 0-14 0c0 5.5 7 12 7 12z"/><circle cx="12" cy="10" r="2.5"/>',
  flag: '<path d="M4 22V3h16l-4 5.5 4 5.5H4"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  reply: '<path d="M21 11.5a8.5 8.5 0 0 1-12.5 7.5L3 21l2-5.5A8.5 8.5 0 1 1 21 11.5z"/>',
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
let state = { posts: [], queued: [], name: '', follows: [], ...store.load() };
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
let cameFrom = null;
let started = false;
let menuId = null;
let reportId = null;
let editing = null;
let photoUrl = null;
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

const avatar = (x) => `<span class="avatar" style="--c:${esc(x.color)}" aria-hidden="true">${esc([...x.name][0])}</span>`;
const byline = (x) => `<b>${esc(x.name)}</b>${x.sample ? `<span class="tag">${t('sample')}</span>` : ''}`;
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
  toast(t(error?.message === 'poll_locked' ? 'pollLocked' : navigator.onLine ? 'failed' : 'offline'));
};

let loadJob = 0;
let lastLoaded = '';
// quiet: 주기적으로 확인할 때. 새 글은 바로 끼워 넣지 않고 'N 게시물 보기'로 알립니다.
async function refresh(quiet) {
  if (!db || (quiet && saving)) return;
  const job = loadJob += 1;
  const stamp = changes;
  let next;
  try {
    next = await server.load(me);
  } catch (error) {
    if (job !== loadJob) return;
    if (status === 'ready') {
      console.error(error);
      if (!quiet) toast(t('error'));
      return;
    }
    console.error(error);
    status = 'error';
    return render();
  }
  if (job !== loadJob) return;
  if (saving) {
    stale = true;
    return;
  }
  if (stamp !== changes) return refresh(quiet);
  stale = false;
  const known = new Set(state.posts.map((p) => p.id));
  const first = status !== 'ready';
  const isNew = (p) => !first && !p.mine && !p.extra && !known.has(p.id);
  status = 'ready';
  state.name = next.name;
  state.follows = next.follows;
  nameFor = me;
  state.queued = next.posts.filter(isNew);
  state.posts = next.posts.filter((p) => !state.queued.includes(p));
  // 투표의 남은 시간도 바뀌면 다시 그립니다.
  const loaded = JSON.stringify([state.posts, state.queued, state.name, state.follows, state.posts.map((p) => p.poll && timeLeft(p.poll.ends))]);
  if (quiet && loaded === lastLoaded) return;
  lastLoaded = loaded;
  const focused = document.activeElement?.closest('#posts [data-act]');
  render();
  if (focused) refocus(focused.closest('.post').dataset.id, focused.dataset.act, focused.dataset.n);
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

const keyOf = (x) => `${x.comments ? 'post' : 'comment'} ${x.id}`;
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

const textHtml = (x) => {
  const tr = shownTranslation(x);
  const lang = tr ? state.lang : x.lang;
  return x.text ? `<p class="post-text"${lang ? ` lang="${esc(lang)}"` : ''}>${esc(tr ? tr.body : x.text)}</p>` : '';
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
    ${avatar(p)}
    <div class="post-body">
      <div class="post-head">${byline(p)}<small><a href="#post/${p.id}" aria-label="${esc(t('openPost', p.name))}, ${esc(ago(p.at))}">${esc(ago(p.at))}</a>${p.edited ? ` · ${t('edited')}` : ''}</small>
        <button type="button" data-act="menu" aria-label="${t('postMenu')}" aria-expanded="${menuId === p.id}">${icon('dots')}</button></div>
      ${menuId === p.id ? `<div class="pop">${items.map(([a, label]) => `<button type="button" data-act="${a}">${t(label)}</button>`).join('')}</div>` : ''}
      ${translationHtml(p)}
      ${textHtml(p)}
      ${p.review ? `<div class="review"><dl>${reviewRows({ ...p.review, ...tr }).map(([k, v]) => `<dt>${t(k)}</dt><dd${p.lang && !tr && (k === 'good' || k === 'bad') ? ` lang="${esc(p.lang)}"` : ''}>${esc(v)}</dd>`).join('')}</dl></div>` : ''}
      ${p.poll ? pollHtml(p) : ''}
      ${p.photoUrl ? `<img class="photo" src="${esc(p.photoUrl)}" alt="${t('photoAlt')}">` : ''}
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

const commentHtml = (c) => `<li class="comment" data-comment="${c.id}">${avatar(c)}
  <div><div class="post-head">${byline(c)}<small>${esc(ago(c.at))}</small>
    ${c.mine ? `<button type="button" data-act="remove-comment" aria-label="${t('deleteComment')}">${icon('x')}</button>` : ''}</div>
  ${translationHtml(c)}${textHtml(c)}</div></li>`;

// 글에 '@내 닉네임'이 있는지 봅니다. '@민수야'는 민수, '@민수정'은 그런 닉네임이 있으면 민수정을 부른 것으로 봅니다.
function mentionsMe(text, names) {
  const low = (s) => (s || '').normalize('NFC').toLowerCase();
  const my = low(state.name);
  if (!my) return false;
  const longer = names.map(low).filter((n) => n.length > my.length && n.startsWith(my));
  const word = /[\p{Script=Latin}\p{N}_]/u; // 라틴 글자 이름은 낱말이 끝나는 곳까지 같아야 합니다. 이메일 주소의 @는 뺍니다.
  return low(text).split('@').some((rest, i, parts) => i && !/[\p{Script=Latin}\p{N}._-]$/u.test(parts[i - 1])
    && rest.startsWith(my) && !longer.some((n) => rest.startsWith(n)) && !(word.test(my.at(-1)) && word.test(rest[my.length] || '')));
}
// 알림: 다른 사람이 내 글에 남긴 댓글과, 글이나 댓글에서 나를 부른 것(멘션). c는 그 댓글이나 글입니다.
function findNotices() {
  const all = [...state.queued, ...state.posts]; // 아직 목록에 펼치지 않은 새 글도 봅니다.
  const names = all.flatMap((p) => [p, ...p.comments]).map((x) => x.name);
  return all.filter(visible).flatMap((p) => [p, ...p.comments].filter((c) => !c.mine).map((c) => ({ p, c, mention: mentionsMe(c.text, names) }))
    .filter((n) => n.mention || (noticeTab === 'all' && p.mine && n.c !== p))).sort((a, b) => b.c.at - a.c.at);
}
const noticeHtml = ({ p, c, mention }) => `<a class="notice" href="#post/${p.id}">${avatar(c)}<span>${byline(c)} <small>${esc(ago(c.at))}</small><br>${t(mention ? 'newMention' : 'newComment')}
  <span class="hit-text">${esc(shownTranslation(c)?.body || c.text)}</span></span></a>`;

const isFollowed = (p) => state.follows.some((f) => f.id === p.author);
const inTab = (p) => (tab === 'all' ? !p.extra : !!p.author && isFollowed(p));
const personHtml = (f) => `<div class="follow-row">${avatar(f)}<b>${esc(f.name)}</b><button type="button" class="btn-line" data-unfollow="${esc(f.id)}" aria-label="${esc(t('unfollowName', f.name))}">${t('unfollow')}</button></div>`;

function render() {
  const shown = view === 'ask' && !narrow.matches ? 'home' : view;
  const home = shown === 'home';
  const single = shown === 'post';
  const profile = shown === 'profile';
  const post = single && findPost(openId);
  const waiting = state.queued.filter(visible);

  document.body.classList.toggle('asking', shown === 'ask');
  $('homeTop').hidden = !home;
  $('back').hidden = !single;
  $('shelf').hidden = shown !== 'bookmarks';
  $('noticeTabs').hidden = shown !== 'notifications';
  $('viewTitle').hidden = home || single;
  $('viewTitle').textContent = t(shown);
  $('posts').classList.toggle('single', single);
  for (const [key, value] of [['shelf', shelf], ['notice', noticeTab], ['tab', tab], ['lang', state.lang]]) {
    all(`[data-${key}]`).forEach((b) => b.setAttribute('aria-pressed', b.dataset[key] === value));
  }

  const mapLabel = { ko: '추천', vi: 'Gợi ý', en: 'Recommendations' }[state.lang];
  const mapLink = `<a href="../" aria-label="${mapLabel}"><span><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg></i><b>${mapLabel}</b></span></a>`;
  $('menu').innerHTML = Object.entries(MENU).map(([key, ic]) =>
    (key === 'notifications' ? mapLink : '') +
    `<a data-key="${key}" href="#${key}" aria-label="${t(key)}" ${key === shown ? 'aria-current="page"' : ''}><span><i class="${key === 'home' && waiting.length ? 'dot' : ''}">${icon(ic)}</i><b>${t(key)}</b></span></a>`).join('');
  const inTabCount = waiting.filter(home ? inTab : () => true).length;
  $('newPosts').hidden = !inTabCount || (!home && shown !== 'explore');
  $('newPosts').textContent = t('newPosts', inTabCount);

  all('[data-me="avatar"]').forEach((el) => {
    el.style.setProperty('--c', me ? colorOf(me) : '#8b98a5');
    if (state.name) el.textContent = [...state.name][0];
    else el.innerHTML = icon('user');
  });
  all('[data-me="name"]').forEach((el) => { el.textContent = state.name || t(me ? 'noName' : 'signedOut'); });

  const inView = {
    home: inTab,
    explore: (p) => !p.extra,
    bookmarks: (p) => ({ saved: p.saved, liked: p.liked, mine: p.mine, follows: false })[shelf],
    post: (p) => p === post,
    profile: (p) => p.mine,
  }[shown] || (() => false);
  const list = state.posts.filter((p) => visible(p) && inView(p));
  const empty = status !== 'ready' ? (db ? status : 'notConnected') : !me && (profile || shown === 'notifications' || shown === 'bookmarks') ? 'needLogin' : home && tab === 'following' ? (state.follows.length ? 'emptyFollowed' : 'emptyFollowing') : {
    bookmarks: { saved: 'emptySaved', liked: 'emptyLiked', mine: 'emptyProfile', follows: 'emptyFollows' }[shelf],
    post: 'emptyPost', profile: 'emptyProfile', notifications: noticeTab === 'mention' ? 'emptyMentions' : 'emptyNotifications', more: 'emptyMore',
  }[shown] || 'emptyList';
  const notices = shown !== 'notifications' ? [] : findNotices();
  const people = shown === 'bookmarks' && shelf === 'follows' && status === 'ready' ? state.follows : [];
  $('posts').innerHTML = notices.map(noticeHtml).join('') || people.map(personHtml).join('') || list.map(postHtml).join('') || `<p class="empty">${t(empty)}</p>${empty === 'error' ? `<button type="button" class="btn-line retry" data-retry>${t('retry')}</button>` : ''}`;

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
  const last = { view, id: openId, y: scrollY };
  const fromMenu = $('menu').contains(document.activeElement);
  view = postId ? 'post' : Object.hasOwn(MENU, key) ? key : 'home';
  openId = postId && Number(postId[1]);
  menuId = null;
  if (last.view === view && last.id === openId) return render();

  if (view === 'post') {
    if (started && last.view !== 'post') cameFrom = last;
    if (!history.state) history.replaceState({ inApp: started }, '');
    showQueued((p) => p.id === openId);
    if (commentPost !== openId) $('commentForm').reset();
    commentPost = openId;
  }
  render();
  const back = last.view === 'post' && cameFrom && cameFrom.view === view;
  scrollTo(0, back ? cameFrom.y : 0);
  if (view === 'post') $('back').focus({ preventScroll: true });
  else if (back) document.querySelector(`.post[data-id="${last.id}"] .post-head a`)?.focus({ preventScroll: true });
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
  me = id;
  changes += 1;
  state.name = '';
  state.follows = [];
  // 이전 계정의 표시가 남지 않게 합니다.
  for (const p of [...state.posts, ...state.queued]) {
    Object.assign(p, { mine: false, liked: false, saved: false, repostd: false, hidden: false });
    if (p.poll) Object.assign(p.poll, { mine: null, counts: p.poll.closed ? p.poll.counts : null });
  }
  // 다른 탭에서 로그아웃했거나 로그인이 풀렸을 때는 쓰던 내용을 남겨 둡니다.
  if (signingOut || (id && draftOwner && id !== draftOwner)) {
    resetComposer();
    $('commentForm').reset();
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
  if (history.state?.inApp) history.back();
  else go('home');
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

function setPhoto(url) {
  photoJob += 1;
  photoBusy = false;
  photoUrl = url;
  $('preview').hidden = !url;
  if (url) $('preview').querySelector('img').src = url;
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
  setPhoto(p.photoUrl || null);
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

$('pickPhoto').addEventListener('click', () => $('photo').click());
$('photo').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const job = photoJob += 1;
  photoBusy = true;
  form.classList.add('active');
  syncComposer();
  const url = await shrinkPhoto(file).catch(() => null);
  if (job !== photoJob) return;
  setPhoto(url || photoUrl);
  if (!url) toast(t('imageOnly'));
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
  const saved = await send(async () => {
    const newPhoto = photoUrl && !samePhoto ? await (await fetch(photoUrl)).blob() : null;
    for (const o of newPoll ? newPoll.options : []) if (o.photo) o.photo = await (await fetch(o.photo)).blob();
    const done = await server.savePost(account, content, id, newPhoto, newPoll);
    if (done && old?.photo && !samePhoto) server.removePhoto(old.photo);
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
    await refresh(true);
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
    const done = await send(async () => {
      await server.removePost(p.id);
      [p.photo, ...(p.poll?.files || [])].filter(Boolean).forEach(server.removePhoto);
    });
    if (!done) return;
    if (editing === p.id) resetComposer();
    toast(t('postRemoved'));
    if (view === 'post' && openId === p.id) leavePost();
  },
  hide(p) { hidePost(p, 'postHidden'); },
  follow(p) { follow({ id: p.author, name: p.name }, !isFollowed(p)); },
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
  report(p) { reportId = p.id; $('report').querySelector('form').reset(); $('report').showModal(); },
};

async function follow(person, on) {
  render();
  if (await send(() => server.follow(me, person.id, on))) toast(t(on ? 'followed' : 'unfollowed', person.name));
}

// 읽기는 누구나, 나머지는 닉네임을 정한 뒤에 할 수 있습니다. 투표는 닉네임 대신 로그인을 확인합니다.
const OPEN_ACTIONS = ['menu', 'original', 'reply', 'vote'];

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
  if (pick('notice')) { noticeTab = pick('notice'); return render(); }
  if (pick('tab')) { tab = pick('tab'); return render(); }
  if (pick('lang')) return setLanguage(pick('lang'));
  if (pick('unfollow')) {
    const person = state.follows.find((f) => f.id === pick('unfollow'));
    return person && canWrite() && follow(person, false);
  }

  const button = e.target.closest('#posts [data-act]');
  const card = e.target.closest('#posts .post');
  if (button) {
    const act = button.dataset.act;
    if (act !== 'menu') menuId = null;
    if (!OPEN_ACTIONS.includes(act) && !canWrite()) return render();
    return ACTIONS[act](findPost(card.dataset.id), act === 'vote' ? Number(button.dataset.n) : undefined);
  }
  if (menuId !== null) { menuId = null; return render(); }
  if (card && view !== 'post' && !e.target.closest('a, button') && !String(getSelection())) go(`post/${card.dataset.id}`);
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || menuId === null) return;
  const id = menuId;
  menuId = null;
  render();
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
  if (!canWrite() || !await send(() => server.report(id, reason))) return;
  const post = state.posts.find((p) => p.id === id);
  if (post) hidePost(post, 'reported');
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
  if (!confirm(t('askRemoveComment'))) return;
  if (!await send(() => server.removeComment(comment.id))) return;
  toast(t('commentRemoved'));
  $('commentText').focus();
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

$('signIn').addEventListener('click', () => showDialog('login'));
$('google').addEventListener('click', signIn);
$('cancelLogin').addEventListener('click', () => $('login').close());
$('signOut').addEventListener('click', async () => {
  if ((isWritten() || $('commentText').value.trim()) && !confirm(t('askDiscard'))) return;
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
  const line = p.translated?.[state.lang]?.body || text || good || bad || t('photo');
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
  $('askForm').requestSubmit();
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
  openId = null;
  render();
  const post = document.querySelector(`.post[data-id="${hit.dataset.post}"]`);
  scrollTo(0, post.getBoundingClientRect().top + scrollY - 55);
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
      await refresh();
      if (me && nameFor === me && !state.name) askName();
    });
  });
  setInterval(() => { if (!document.hidden) refresh(true); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(true); });
}
