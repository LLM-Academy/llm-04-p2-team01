'use strict';

const COLORS = ['#8a3b4f', '#2f6b57', '#3d5a94', '#7a5a1e', '#6a4694', '#9a4a2c', '#4a5f6b'];
const colorOf = (id) => COLORS[[...String(id)].reduce((sum, c) => sum + c.codePointAt(0), 0) % COLORS.length];

// 이 브라우저에만 두는 것: 언어
const store = {
  key: 'gj-community.v2',
  load() {
    try {
      const { lang } = JSON.parse(localStorage.getItem(this.key)) || {};
      return { lang };
    } catch { /* 읽을 수 없으면 처음 상태로 시작합니다. */ }
    return { lang: '' };
  },
  save({ lang }) {
    try { localStorage.setItem(this.key, JSON.stringify({ lang })); } catch { /* 저장하지 못해도 화면은 계속 씁니다. */ }
  },
};

// 나머지는 서버(Supabase)에 저장합니다. 권한은 supabase/schema.sql에서 정합니다.
const db = SUPABASE.url && SUPABASE.key ? supabase.createClient(SUPABASE.url, SUPABASE.key, { auth: { flowType: 'pkce' } }) : null;
const photos = db && db.storage.from('photos');
const videos = db && db.storage.from('videos');

const POST_COLUMNS = '*,author:profiles!posts_author_id_fkey(name,photo,color),comments(*,author:profiles!comments_author_id_fkey(name,photo,color))';
const urlOf = (photo) => photo && photos.getPublicUrl(photo).data.publicUrl;

async function ask(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}

const person = (row, me) => ({
  id: row.id,
  author: row.author_id,
  mine: !!me && row.author_id === me,
  sample: !!row.sample,
  name: row.sample ? row.sample.name : row.author.name,
  color: row.author?.color || colorOf(row.author_id || row.sample.name),
  face: urlOf(row.author?.photo),
  at: Date.parse(row.created_at),
  text: row.body,
  lang: row.lang,
  translated: row.translated,
  held: row.report_state === 'hidden', // 신고가 모여 쓴 사람에게만 보임
});

// result: poll_results()가 준 값. 투표하지 않았고 끝나지도 않았으면 counts는 null입니다.
function toPoll(row, result) {
  return {
    options: row.poll.map((text, i) => ({ text, photo: row.poll_photos?.[i] && photos.getPublicUrl(row.poll_photos[i]).data.publicUrl })),
    files: (row.poll_photos || []).filter(Boolean),
    ends: Date.parse(row.created_at) + row.poll_minutes * 60000,
    known: !!result, total: result?.total || 0, mine: result?.mine || null, closed: !!result?.closed, counts: result?.counts || null,
  };
}

function toPost(row, me, marks, polls) {
  const marked = (kind) => marks.some((m) => m.post_id === row.id && m.kind === kind);
  return {
    ...person(row, me),
    cat: row.cat,
    kind: row.kind,
    paper: row.sample?.paper,
    review: row.kind === 'review' ? {
      area: row.sample ? row.sample.area : `${row.gu} ${row.dong}`,
      type: row.home_type, rent: row.rent, deposit: row.deposit, how: row.found_by, year: row.lived_year, good: row.good, bad: row.bad,
    } : null,
    photo: row.photo,
    photoUrl: row.photo && photos.getPublicUrl(row.photo).data.publicUrl,
    video: row.video || null,
    videoUrl: row.video ? videos.getPublicUrl(row.video).data.publicUrl : null,
    poll: row.poll ? toPoll(row, polls.find((x) => x.post_id === row.id)) : null,
    comments: row.comments.map((c) => person(c, me)).sort((a, b) => a.at - b.at),
    repost: row.repost_count,
    like: row.like_count,
    liked: marked('like'),
    saved: marked('save'),
    repostd: marked('repost'),
    hidden: marked('hide'),
    edited: !!row.edited_at,
  };
}

// 프로필 사진과 색이 있는 사람 한 명
const toPerson = (row) => ({ id: row.id, name: row.name, color: row.color || colorOf(row.id), face: urlOf(row.photo) });

function toRow({ text, photo, video, cat, kind, review }) {
  const number = (value) => (value || value === 0 ? Number(value) : null);
  const [gu, dong] = review ? review.area.split(' ') : [null, null];
  return {
    cat, kind: kind || null, body: text, photo, gu, dong,
    ...(video !== undefined && { video }), // 동영상과 상관없는 글은 이 칸을 보내지 않습니다.
    home_type: review?.type || null, rent: number(review?.rent), deposit: number(review?.deposit),
    found_by: review?.how || null, lived_year: number(review?.year), good: review?.good || null, bad: review?.bad || null,
  };
}

// 있으면 좋지만 없어도 글은 보여 줘야 하는 것. 실패하면 빈 값으로 둡니다.
const optional = (request, empty) => ask(request).catch((error) => { console.error(error); return empty; });
// 주고받은 메시지 한 개
const toMessage = (row, me) => ({ dm: true, id: row.id, mine: row.sender_id === me, at: Date.parse(row.created_at), text: row.body, lang: row.lang, translated: row.translated });
// 시간이 지나면 요청을 멈춥니다. AbortSignal.timeout()은 iOS 15에 없습니다.
function after(ms) {
  const stop = new AbortController();
  setTimeout(() => stop.abort(), ms);
  return stop.signal;
}
const latestOf = (rows) => rows.slice(0, 5).map((row) => `${row.id} ${row.lang}`).join();
const newName = (me) => `${me}/${crypto.randomUUID()}.jpg`;

const server = {
  // 로그인 없이 쓰는 사람에게 이 브라우저에서만 쓰는 익명 계정을 만듭니다. Supabase에서 Anonymous sign-ins를 켜야 합니다.
  async joinAsGuest() {
    const { data, error } = await db.auth.signInAnonymously();
    if (error) throw error;
    return data.user.id;
  },
  // 새 글이 있는지 자주 물어볼 때 쓰는 최근 글 다섯 개의 번호와 언어. 언어는 번역이 끝나면 적힙니다.
  latest: async () => latestOf(await ask(db.from('posts').select('id,lang').order('created_at', { ascending: false }).order('id', { ascending: false }).limit(5).abortSignal(after(10000)))),
  // 최근 글 300개를 가져옵니다. 글이 더 많아지면 나눠 불러오는 방식으로 바꿉니다.
  // who: 프로필을 보고 있는 사람. 그 사람의 예전 글도 함께 가져옵니다.
  // member: Google로 로그인했는지. 메시지는 로그인한 사람만 씁니다.
  async load(me, who, member) {
    const [allRows, marks, profile, follows, followed, followers, blocks, reported, notice, inbox, cards, theirs] = await Promise.all([
      ask(db.from('posts').select(POST_COLUMNS).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(300)),
      me ? ask(db.from('post_marks').select('post_id,kind').order('created_at', { ascending: false })) : [],
      me ? ask(db.from('profiles').select('id,name,photo,color').eq('id', me).maybeSingle()) : null,
      me ? optional(db.from('follows').select('person:profiles!follows_followee_id_fkey(id,name,photo,color)').order('created_at', { ascending: false }), []) : [],
      me ? optional(db.rpc('followed_posts').select(POST_COLUMNS), []) : [],
      me ? optional(db.rpc('my_followers'), []) : [],
      me ? ask(db.from('blocks').select('person:profiles!blocks_blocked_id_fkey(id,name,photo,color)').order('created_at', { ascending: false })) : [],
      me ? optional(db.from('comment_reports').select('comment_id'), []) : [],
      me ? ask(db.from('notice_state').select('seen_at,read').maybeSingle()) : null,
      member ? this.inbox() : [],
      who ? ask(db.rpc('profile_card', { who })) : [],
      who ? ask(db.from('posts').select(POST_COLUMNS).eq('author_id', who).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(100)) : [],
    ]);
    // 차단한 사람의 글과 댓글, 내가 신고한 댓글은 뺍니다.
    const mute = new Set(reported.map((r) => r.comment_id));
    const blocked = new Set(blocks.map((b) => b.person.id));
    const open = (list) => list.filter((row) => !blocked.has(row.author_id)).map((row) => ({ ...row, comments: row.comments.filter((c) => !blocked.has(c.author_id) && !mute.has(c.id)) }));
    const rows = open(allRows);
    // 최근 300개에 없는 예전 글(extra)은 팔로잉 탭과 그 사람의 프로필에만 보입니다.
    const known = new Set(rows.map((row) => row.id));
    const older = open([...followed, ...theirs]).filter((row) => !known.has(row.id) && known.add(row.id));
    const withPoll = [...rows, ...older].filter((row) => row.poll).map((row) => row.id);
    const polls = withPoll.length ? await optional(db.rpc('poll_results', { ids: withPoll }), []) : [];
    return {
      latest: latestOf(allRows),
      posts: [...rows.map((row) => toPost(row, me, marks, polls)), ...older.map((row) => ({ ...toPost(row, me, marks, polls), extra: true }))],
      name: profile?.name || '',
      self: profile && toPerson(profile),
      follows: follows.map((f) => toPerson(f.person)),
      hiddenFollowers: followers.filter((f) => !f.id).length, // 누구인지 알리지 않는 예전 팔로워 수
      followers: followers.filter((f) => f.id).map((f) => ({ ...toPerson(f), at: Date.parse(f.created_at) })),
      blocks: blocks.map((b) => toPerson(b.person)),
      seen: notice ? Date.parse(notice.seen_at) : 0,
      read: notice?.read || [],
      inbox,
      card: cards[0] ? { ...cards[0], ...toPerson(cards[0]), coverUrl: urlOf(cards[0].cover) } : null,
    };
  },
  // 메시지를 주고받은 사람 목록 { 사람, last: 마지막 메시지, unread: 안 읽은 수 }(supabase/message.sql)
  // 불러오지 못하면 null, message.sql을 실행하기 전이면 빈 목록입니다.
  inbox: async () => (await ask(db.rpc('my_inbox')).catch((error) => { console.error(error); return error.code === 'PGRST202' ? [] : null; }))?.map((row) => ({ ...toPerson(row), unread: row.unread, last: { mine: row.mine, at: Date.parse(row.sent_at), text: row.body, translated: row.translated } })) ?? null,
  // 한 사람과의 메시지. 오래된 것부터 most개까지
  talk: async (me, who, most) => (await ask(db.rpc('my_talk', { who, most }))).map((row) => toMessage(row, me)).reverse(),
  talkMark: (who) => ask(db.rpc('talk_mark', { who })),
  sendMessage: (who, body) => ask(db.rpc('send_message', { who, body })),
  removeMessage: (id) => ask(db.from('direct_messages').delete().eq('id', id)),
  readTalk: (who, upto) => ask(db.rpc('read_talk', { who, upto })),
  reportMessage: (message, reason) => ask(db.rpc('report_message', { message, reason })),
  async saveName(me, name, isNew) {
    if (isNew) {
      const { error } = await db.from('profiles').insert({ name });
      if (!error) return;
      if (!error.message.includes('profiles_pkey')) throw error; // 다른 탭에서 먼저 정했으면 아래에서 바꿉니다.
    }
    await ask(db.from('profiles').update({ name }).eq('id', me));
  },
  // 저장한 글의 번호를 돌려줍니다. 고칠 글이 이미 지워졌으면 undefined입니다.
  // newVideo: 방금 올린 동영상. 글을 저장하지 못하면 사진과 함께 지웁니다.
  // poll: 새 글에 넣을 투표 { options: [{ text, photo: 사진 파일이나 null }], minutes }. 올린 뒤에는 고칠 수 없습니다.
  async savePost(me, content, id, newPhoto, poll, newVideo) {
    let { photo } = content;
    let sent = false;
    const undo = () => {
      added.forEach(this.removePhoto);
      if (newVideo) this.removeVideo(newVideo);
    };
    const added = []; // 이번에 올린 사진. 글을 저장하지 못하면 지웁니다.
    const upload = async (file) => {
      const name = newName(me);
      await ask(photos.upload(name, file, { contentType: 'image/jpeg' }));
      added.push(name);
      return name;
    };
    try {
      if (newPhoto) photo = await upload(newPhoto);
      const row = toRow({ ...content, photo });
      if (poll) {
        const names = [];
        for (const option of poll.options) names.push(option.photo ? await upload(option.photo) : null);
        Object.assign(row, { poll: poll.options.map((option) => option.text), poll_photos: names.some(Boolean) ? names : null, poll_minutes: poll.minutes });
      }
      sent = true;
      const saved = await ask(id ? db.from('posts').update(row).eq('id', id).select('id') : db.from('posts').insert(row).select('id'));
      if (!saved.length) undo();
      return saved[0]?.id;
    } catch (error) {
      // 응답만 끊겼거나(코드 없음) 브라우저가 같은 요청을 다시 보냈으면(23505) 이미 저장됐을 수 있습니다. 새 사진이 붙은 글이 있는지 보고, 확인할 수 없으면 파일을 남겨 둡니다.
      if (sent && (!error.code || error.code === '23505') && added.length) {
        const found = await ask(db.from('posts').select('id').eq('author_id', me).or(`photo.eq.${added[0]},poll_photos.cs.{${added[0]}}`).abortSignal(after(10000))).catch(() => null);
        if (found?.length) return found[0].id;
        if (!found) throw error;
      }
      undo();
      throw error;
    }
  },
  // 동영상을 올리고 파일 이름을 돌려줍니다. 얼마나 올렸는지 알고 멈출 수도 있게 직접 보냅니다. 못 올리면 이유(message)를 던집니다.
  // clip: { blob, type, end: 확장자 }, onProgress(퍼센트), signal: 멈추기
  async addVideo(me, clip, onProgress, signal) {
    // 전에 올리다 만 동영상이 자리를 차지하지 않게 먼저 치웁니다.
    const loose = await optional(db.rpc('loose_videos'), []);
    if (loose.length) await videos.remove(loose).catch(() => {});
    const name = await ask(db.rpc('video_ticket', { kind: clip.end }));
    if (!name.includes('/')) throw new Error(`video_${name}`);
    const { data: { session } } = await db.auth.getSession();
    if (session?.user.id !== me) throw new Error('video_login');
    try {
      await new Promise((resolve, reject) => {
        if (signal.aborted) return reject(new Error('video_stopped'));
        const request = new XMLHttpRequest();
        request.open('POST', `${SUPABASE.url}/storage/v1/object/videos/${name}`);
        for (const [key, value] of Object.entries({ apikey: SUPABASE.key, authorization: `Bearer ${session.access_token}`, 'content-type': clip.type, 'cache-control': 'max-age=3600' })) request.setRequestHeader(key, value);
        request.upload.onprogress = (e) => { if (e.lengthComputable) onProgress(Math.floor((e.loaded / e.total) * 100)); };
        request.onload = () => (request.status < 300 ? resolve() : reject(new Error(`upload ${request.status} ${request.responseText.slice(0, 200)}`)));
        request.onerror = () => reject(new Error('upload failed'));
        request.onabort = () => reject(new Error('video_stopped'));
        signal.addEventListener('abort', () => request.abort());
        request.send(clip.blob);
      });
    } catch (error) {
      this.removeVideo(name); // 다 올라간 뒤에 응답만 끊겼을 수 있습니다.
      optional(db.rpc('drop_video_ticket', { file: name })); // 맡아 둔 자리를 돌려줍니다.
      throw error;
    }
    return name;
  },
  removeVideo: (video) => videos.remove([video]).catch(() => {}),
  // 다른 기기에서 고쳤을 수 있으므로, 지워진 글에 적혀 있던 파일을 지웁니다.
  async removePost(id) {
    const [row] = await ask(db.from('posts').delete().eq('id', id).select());
    [row?.photo, ...(row?.poll_photos || [])].filter(Boolean).forEach(this.removePhoto);
    if (row?.video) this.removeVideo(row.video);
  },
  // 사진 파일을 지우지 못해도 글 처리는 끝난 것이므로 오류로 보지 않습니다.
  removePhoto: (photo) => photos.remove([photo]).catch(() => {}),
  mark: (me, id, kind, on) => ask(on
    ? db.from('post_marks').upsert({ post_id: id, kind }, { onConflict: 'user_id,post_id,kind', ignoreDuplicates: true })
    : db.from('post_marks').delete().match({ user_id: me, post_id: id, kind })),
  showHidden: (me) => ask(db.from('post_marks').delete().match({ user_id: me, kind: 'hide' })),
  async report(id, reason) {
    const { error } = await db.from('reports').insert({ post_id: id, reason });
    if (error && error.code !== '23505') throw error; // 이미 신고한 글
  },
  // done, already(이미 투표함), closed(끝난 투표)
  vote: (post, pick) => ask(db.rpc('vote', { post, pick })),
  follow: (me, id, on) => ask(on
    ? db.from('follows').upsert({ followee_id: id }, { onConflict: 'follower_id,followee_id', ignoreDuplicates: true })
    : db.from('follows').delete().match({ follower_id: me, followee_id: id })),
  block: (me, id, on) => ask(on
    ? db.from('blocks').upsert({ blocked_id: id }, { onConflict: 'blocker_id,blocked_id', ignoreDuplicates: true })
    : db.from('blocks').delete().match({ blocker_id: me, blocked_id: id })),
  async reportComment(id, reason) {
    const { error } = await db.from('comment_reports').insert({ comment_id: id, reason });
    if (error && error.code !== '23505') throw error; // 이미 신고한 댓글
  },
  async reportProfile(id, reason) {
    const { error } = await db.from('profile_reports').insert({ profile_id: id, reason });
    if (error && error.code !== '23505') throw error; // 이미 신고한 사람
  },
  readNotice: (notice) => ask(db.rpc('read_notice', { notice })),
  readAllNotices: (at) => ask(db.rpc('read_all_notices', { until: new Date(at).toISOString() })),
  // 내 프로필에서 공개하지 않은 것까지. 아직 저장한 적이 없으면 null입니다.
  details: () => ask(db.from('profile_details').select('*').maybeSingle()),
  // files: 새로 올릴 사진 파일 { photo: 프로필 사진, cover: 배경 사진 }. 서버가 거절하면 올린 사진을 지웁니다. 응답만 끊겼을 때는 저장됐을 수 있어 남겨 둡니다.
  async saveProfile(me, profile, files) {
    const row = { ...profile };
    const added = [];
    try {
      for (const [key, file] of Object.entries(files)) {
        if (!file) continue;
        const name = newName(me);
        await ask(photos.upload(name, file, { contentType: 'image/jpeg' }));
        added.push(name);
        row[key] = name;
      }
      await ask(db.rpc('save_card', row));
    } catch (error) {
      if (error.code || added.length < Object.values(files).filter(Boolean).length) added.forEach(this.removePhoto);
      throw error;
    }
  },
  addComment: async (id, body) => (await ask(db.from('comments').insert({ post_id: id, body }).select('id')))[0].id,
  removeComment: (id) => ask(db.from('comments').delete().eq('id', id)),
  // AI 답변: { answer, posts: 근거가 된 글 번호 }. 오류의 context.status가 429면 오늘 횟수를 다 쓴 것입니다.
  answer: (question, file) => ask(db.functions.invoke('ai', { body: { question, file }, signal: after(110000) })),
  // 게시글 검색의 지난 세션. Google로 로그인한 계정만 씁니다(supabase/social.sql).
  chats: () => ask(db.from('chat_sessions').select('id,title,turns,asked_at,pinned').order('asked_at', { ascending: false })),
  addTurn: (chat, turn) => ask(db.rpc('add_chat_turn', { chat, turn })),
  pinChat: (chat, pin) => ask(db.rpc('pin_chat', { chat, pin })),
  removeChat: (id) => ask(db.from('chat_sessions').delete().eq('id', id)),
  // kind: post, comment, message. 번역은 서버가 저장합니다.
  translate: (kind, id) => ask(db.functions.invoke('ai', { body: { [kind]: id }, signal: after(110000) })),
};
