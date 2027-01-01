/* 頭像該畫哪一張 —— 會員 App、POS、管理後台、智慧計分板共用這一份（v1.19.0）。
   只有判斷，不連資料庫：清單怎麼讀、圖片網址怎麼組，由各平台傳進來。

   清單：資料庫 bear_avatars（後台「段位忠誠度 › 頭像管理」維護），每一筆
     { code, name, how: bear｜event｜rank｜free, lv, cond, on, img }
     img 空的 ＝ 還用程式裡那一張（bears/index.js）。代號 def ＝ 預設小熊（會員身上存的是空的）。

   怎麼選圖：清單有圖 → 清單的；沒有 → 程式裡的；都沒有 → 預設小熊。
   · 上一次讀到的清單記在這台裝置上，打開就有，不用等
   · 清單還沒讀到、又碰到認不得的代號 ⇒ 先空著（BLANK），讀到再畫 —— 不閃預設小熊、不破圖
   · 開著很久的平板與收銀機：超過 10 分鐘，或碰到認不得的代號，會自己在背景重讀 ⇒ 後台上傳後不用重開 */

/* 透明的一格：不會出現破圖的圖示 */
export const BLANK = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1 1'/%3E"

const STALE = 10 * 60 * 1000, AGAIN = 60 * 1000
const KEY = 'migi_bear_avatars'

/**
 * packed    { 代號: 圖 }，程式裡的圖      def      預設小熊的圖      hidden   隱藏的會員那張問號
 * load      () => Promise<清單陣列>，失敗就丟例外或回 null
 * bearUrl   (path) => 網址（bear-avatars）   photoUrl (path) => 網址（客人上傳的照片）
 * store、now 測試用；平常不用給
 */
export function createAvatars({ packed = {}, def, hidden, load, bearUrl, photoUrl, store, now = Date.now }) {
  const box = store || {
    get: () => { try { return localStorage.getItem(KEY) } catch { return null } },
    set: (s) => { try { localStorage.setItem(KEY, s) } catch { /* 存不了就下次再讀 */ } },
  }
  let items = null, raw = '', at = 0, tried = false, ver = 0, busy = null
  const subs = new Set()
  try { const a = JSON.parse(box.get() || 'null'); if (Array.isArray(a)) { items = a; raw = JSON.stringify(a) } } catch { /* 壞掉的當沒有 */ }

  const emit = () => { ver++; subs.forEach((f) => { try { f() } catch { /* 一個畫面壞掉不影響其他 */ } }) }
  function refresh() {
    if (busy || !load) return busy || Promise.resolve()
    let timer
    const slow = new Promise((_, no) => { timer = setTimeout(() => no(new Error('timeout')), 15000) })   // 沒回應也要算讀不到，不然之後都不會再讀
    busy = Promise.race([Promise.resolve().then(load), slow]).then((a) => {
      if (!Array.isArray(a)) throw new Error('empty')
      const s = JSON.stringify(a), first = !tried
      at = now(); tried = true
      if (s !== raw) { items = a; raw = s; box.set(s); emit() } else if (first) emit()
    }).catch(() => {
      const first = !tried
      at = now() - STALE + AGAIN; tried = true   // 沒讀到：一分鐘後再試
      if (first) emit()
    }).finally(() => { clearTimeout(timer); busy = null })
    return busy
  }
  const find = (code) => (items && items.find((x) => x.code === code)) || null

  function bearImg(code) {
    const k = code || 'def', x = find(k), known = x || packed[k] || k === 'def'
    if (now() - at > (known ? STALE : AGAIN)) refresh()
    if (x && x.img) return bearUrl(x.img)
    return packed[k] || (k === 'def' || tried ? def : BLANK)
  }

  return {
    bearImg,
    refresh,
    /** 等清單讀到（或確定讀不到） */
    ready: () => (tried ? Promise.resolve() : refresh()),
    /** 給 React 的 useSyncExternalStore 用 */
    subscribe: (f) => { subs.add(f); return () => subs.delete(f) },
    version: () => ver,
    /** 這個人現在該畫哪一張。m：avatar_source、avatar_url、avatar_photo_path、avatar_bear */
    avatarSrc(m) {
      if (!m) return bearImg(null)
      if (m.avatar_source === 'hidden') return hidden
      if (m.avatar_source === 'line' && m.avatar_url) return m.avatar_url
      if (m.avatar_source === 'photo' && m.avatar_photo_path) return photoUrl(m.avatar_photo_path) || bearImg(m.avatar_bear)
      return bearImg(m.avatar_bear)
    },
    /** 客人看得到的頭像（不含預設小熊）：上架中的，加上他已經獲得、後來下架的。清單還沒讀到回 null */
    choices: (got) => items && items.filter((x) => x.code !== 'def' && (x.on || (got || []).includes(x.code))),
    /** 小熊升到這一級會獲得的頭像 */
    atLevel: (lv) => (items || []).filter((x) => x.on && x.how === 'bear' && x.lv === lv),
  }
}

/** 怎麼獲得（只講條件） */
export const avatarCond = (x) => (x.how === 'bear' ? `小熊升到 Lv.${x.lv}` : x.how === 'free' ? '註冊就有' : x.cond || '')
/** 還沒獲得的人點了，跟他說的那一句 */
export const avatarHint = (x) => avatarCond(x).replace(/\d$/, '$& ') + '就獲得'

/** 照片和 LINE 大頭貼是滿版的，要自己補一圈白框；小熊的圖本來就有白邊 */
export const needsRing = (source) => source === 'photo' || source === 'line'
