/* node tests/avatar.test.mjs —— 頭像該畫哪一張 */
import { createAvatars, avatarHint, BLANK, needsRing } from '../avatar.js'
let bad = 0, n = 0
const is = (name, a, b) => { n++; if (JSON.stringify(a) !== JSON.stringify(b)) { bad++; console.log('🔴', name, '\n   得到', a, '\n   應該', b) } }
const LIST = [
  { code: 'mail', name: '郵差熊', how: 'bear', lv: 4, on: true },
  { code: 'av_1', name: '校長熊', how: 'bear', lv: 8, on: true, img: 'o/1.webp' },
  { code: 'av_2', name: '聖誕熊', how: 'event', cond: '聖誕節期間打完 3 場', on: false, img: 'o/2.webp' },
  { code: 'bronze', name: '銅牌熊', how: 'rank', cond: '段位升到銅牌熊', on: true, img: 'o/b.webp' },
  { code: 'def', name: '預設小熊', how: 'free', on: true },
]
function make({ cache = null, load = async () => LIST } = {}) {
  let t = 1e12, saved = cache, calls = 0
  const a = createAvatars({ packed: { mail: 'P-mail', bronze: 'P-bronze' }, def: 'DEF', hidden: '?', bearUrl: (p) => 'B/' + p, photoUrl: (p) => 'M/' + p,
    load: () => { calls++; return load() }, store: { get: () => saved, set: (s) => { saved = s } }, now: () => t })
  return { a, tick: (ms) => { t += ms }, calls: () => calls, saved: () => saved }
}

// 第一次打開：認得的先畫程式裡的，不認得的先空著
let x = make()
is('還沒讀到・程式裡有', x.a.bearImg('mail'), 'P-mail')
is('還沒讀到・預設小熊', x.a.bearImg(null), 'DEF')
is('還沒讀到・不認得的先空著', x.a.bearImg('av_1'), BLANK)
is('還沒讀到・可選清單是 null', x.a.choices([]), null)
let hit = 0; x.a.subscribe(() => hit++)
await x.a.ready()
is('讀到會通知畫面', hit, 1)
is('讀到・新頭像', x.a.bearImg('av_1'), 'B/o/1.webp')
is('讀到・換過圖的用新圖', x.a.bearImg('bronze'), 'B/o/b.webp')
is('讀到・沒換圖的用程式裡的', x.a.bearImg('mail'), 'P-mail')
is('讀到・清單沒有的畫預設小熊', x.a.bearImg('nobody'), 'DEF')
is('只讀一次', x.calls(), 1)

// 有上次記住的清單：一打開就有
let y = make({ cache: x.saved() })
is('記住的清單直接用', y.a.bearImg('av_1'), 'B/o/1.webp')

// 開很久：10 分鐘內不重讀，超過才在背景重讀；碰到認不得的一分鐘就重讀
x.tick(9 * 60e3); x.a.bearImg('mail'); await x.a.ready(); is('9 分鐘不重讀', x.calls(), 1)
x.a.bearImg('new_one'); await new Promise((r) => setTimeout(r)); is('認不得的代號會重讀', x.calls(), 2)
x.tick(11 * 60e3); x.a.bearImg('mail'); await new Promise((r) => setTimeout(r)); is('超過 10 分鐘重讀', x.calls(), 3)

// 讀不到：畫預設小熊，不破圖、不卡住
let z = make({ load: async () => { throw new Error('offline') } })
z.a.bearImg('av_1'); await z.a.ready()
is('讀不到・不認得的畫預設小熊', z.a.bearImg('av_1'), 'DEF')
is('讀不到・認得的照畫', z.a.bearImg('mail'), 'P-mail')
is('讀不到・不會一直重讀', z.calls(), 1)
z.tick(61e3); z.a.bearImg('mail'); await new Promise((r) => setTimeout(r)); is('一分鐘後再試', z.calls(), 2)
is('壞掉的記錄當沒有', make({ cache: '{壞掉' }).a.bearImg('mail'), 'P-mail')

// 這個人該畫哪一張
const s = (m) => x.a.avatarSrc(m)
is('隱藏', s({ avatar_source: 'hidden', avatar_bear: 'mail' }), '?')
is('LINE', s({ avatar_source: 'line', avatar_url: 'L' }), 'L')
is('LINE 沒網址退回小熊', s({ avatar_source: 'line', avatar_bear: 'mail' }), 'P-mail')
is('照片', s({ avatar_source: 'photo', avatar_photo_path: 'p' }), 'M/p')
is('小熊', s({ avatar_source: 'bear', avatar_bear: 'av_1' }), 'B/o/1.webp')
is('沒有人', s(null), 'DEF')

// 客人選得到的
is('下架的看不到', x.a.choices([]).map((v) => v.code), ['mail', 'av_1', 'bronze'])
is('獲得過的下架也看得到', x.a.choices(['av_2']).map((v) => v.code), ['mail', 'av_1', 'av_2', 'bronze'])
is('Lv.8 獲得校長熊', x.a.atLevel(8).map((v) => v.name), ['校長熊'])
is('提示・升級', avatarHint(LIST[1]), '小熊升到 Lv.8 就獲得')
is('提示・段位', avatarHint(LIST[3]), '段位升到銅牌熊就獲得')
is('白框', [needsRing('photo'), needsRing('line'), needsRing('bear')], [true, true, false])

console.log(bad ? `🔴 ${bad} / ${n} 項不對` : `✅ ${n} 項全過`)
process.exit(bad ? 1 : 0)
