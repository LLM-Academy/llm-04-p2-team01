'use strict';

const COLORS = ['#8a3b4f', '#2f6b57', '#3d5a94', '#7a5a1e', '#6a4694', '#9a4a2c', '#4a5f6b'];
const colorOf = (id) => COLORS[[...String(id)].reduce((sum, c) => sum + c.codePointAt(0), 0) % COLORS.length];

// 이 브라우저에만 두는 것: 최근 본 글과 언어
const store = {
  key: 'gj-community.v2',
  load() {
    try {
      const { viewed, lang } = JSON.parse(localStorage.getItem(this.key)) || {};
      return { viewed: Array.isArray(viewed) ? viewed : [], lang };
    } catch { /* 읽을 수 없으면 처음 상태로 시작합니다. */ }
    return { viewed: [], lang: '' };
  },
  save({ viewed, lang }) {
    try { localStorage.setItem(this.key, JSON.stringify({ viewed, lang })); } catch { /* 저장하지 못해도 화면은 계속 씁니다. */ }
  },
};

// 나머지는 서버(Supabase)에 저장합니다. 권한은 supabase/schema.sql에서 정합니다.
const db = SUPABASE.url && SUPABASE.key ? supabase.createClient(SUPABASE.url, SUPABASE.key, { auth: { flowType: 'pkce' } }) : null;
const photos = db && db.storage.from('photos');

const POST_COLUMNS = '*,author:profiles!posts_author_id_fkey(name),comments(*,author:profiles!comments_author_id_fkey(name))';

async function ask(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}

const person = (row, me) => ({
  id: row.id,
  mine: !!me && row.author_id === me,
  sample: !!row.sample,
  name: row.sample ? row.sample.name : row.author.name,
  color: colorOf(row.author_id || row.sample.name),
  at: Date.parse(row.created_at),
  text: row.body,
  lang: row.lang,
  translated: row.translated,
});

function toPost(row, me, marks) {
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

function toRow({ text, photo, cat, kind, review }) {
  const number = (value) => (value || value === 0 ? Number(value) : null);
  const [gu, dong] = review ? review.area.split(' ') : [null, null];
  return {
    cat, kind: kind || null, body: text, photo, gu, dong,
    home_type: review?.type || null, rent: number(review?.rent), deposit: number(review?.deposit),
    found_by: review?.how || null, lived_year: number(review?.year), good: review?.good || null, bad: review?.bad || null,
  };
}

const server = {
  // 로그인 없이 쓰는 사람에게 이 브라우저에서만 쓰는 익명 계정을 만듭니다. Supabase에서 Anonymous sign-ins를 켜야 합니다.
  async joinAsGuest() {
    const { data, error } = await db.auth.signInAnonymously();
    if (error) throw error;
    return data.user.id;
  },
  // 최근 글 300개를 가져옵니다. 글이 더 많아지면 나눠 불러오는 방식으로 바꿉니다.
  async load(me) {
    const [rows, marks, profile] = await Promise.all([
      ask(db.from('posts').select(POST_COLUMNS).order('created_at', { ascending: false }).order('id', { ascending: false }).limit(300)),
      me ? ask(db.from('post_marks').select('post_id,kind').order('created_at', { ascending: false })) : [],
      me ? ask(db.from('profiles').select('name').eq('id', me).maybeSingle()) : null,
    ]);
    return { posts: rows.map((row) => toPost(row, me, marks)), name: profile?.name || '' };
  },
  async saveName(me, name, isNew) {
    if (isNew) {
      const { error } = await db.from('profiles').insert({ name });
      if (!error) return;
      if (!error.message.includes('profiles_pkey')) throw error; // 다른 탭에서 먼저 정했으면 아래에서 바꿉니다.
    }
    await ask(db.from('profiles').update({ name }).eq('id', me));
  },
  // 저장한 글의 번호를 돌려줍니다. 고칠 글이 이미 지워졌으면 undefined입니다.
  async savePost(me, content, id, newPhoto) {
    let { photo } = content;
    if (newPhoto) {
      photo = `${me}/${crypto.randomUUID()}.jpg`;
      await ask(photos.upload(photo, newPhoto, { contentType: 'image/jpeg' }));
    }
    try {
      const row = toRow({ ...content, photo });
      const saved = await ask(id ? db.from('posts').update(row).eq('id', id).select('id') : db.from('posts').insert(row).select('id'));
      if (!saved.length && newPhoto) this.removePhoto(photo);
      return saved[0]?.id;
    } catch (error) {
      if (newPhoto) this.removePhoto(photo);
      throw error;
    }
  },
  removePost: (id) => ask(db.from('posts').delete().eq('id', id)),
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
  addComment: async (id, body) => (await ask(db.from('comments').insert({ post_id: id, body }).select('id')))[0].id,
  removeComment: (id) => ask(db.from('comments').delete().eq('id', id)),
  // AI 답변: { answer, posts: 근거가 된 글 번호 }. 오류의 context.status가 429면 오늘 횟수를 다 쓴 것입니다.
  answer: (question) => ask(db.functions.invoke('ai', { body: { question }, signal: AbortSignal.timeout(110000) })),
  // kind: post 또는 comment. 번역은 서버가 글에 저장합니다.
  translate: (kind, id) => ask(db.functions.invoke('ai', { body: { [kind]: id }, signal: AbortSignal.timeout(110000) })),
};
