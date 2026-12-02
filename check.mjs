/* ============================================================
   產出物與 tokens.json 同步嗎？
   MIGI 咪吉麻將 · 共用資產

   🔴 產出物是 commit 進版控的（git 相依沒有 publish 步驟）——
     所以「改了 tokens.json 但忘了跑 build」是**一定會發生**的事。
     而它的症狀是：**三端裝到的還是舊值，而且沒有任何錯誤**。

   → 重跑 build，比對結果與磁碟上的檔案。不一樣就 exit 1。
   ⚠ 同 CLAUDE.md 硬規則 1.7：讓過期看得見，不要靠記性。
   ============================================================ */
import { readFileSync } from 'node:fs'
import { execSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HERE = dirname(fileURLToPath(import.meta.url))

/* 🆕 v1.17.0：只有 surface 群組可以有深色值（見 build.mjs 那段）。
   字面名字（--white、--ink、--brand…）一旦有了 $dark，就是「名字說一件事、內容是另一件事」 */
const T = JSON.parse(readFileSync(join(HERE, 'tokens.json'), 'utf8'))
const badDark = Object.entries(T).flatMap(([g, items]) =>
  g === 'surface' ? [] : Object.entries(items).filter(([, d]) => d.$dark).map(([k]) => k))
if (badDark.length) {
  console.error('🔴 這些不是 surface 群組卻有 $dark：' + badDark.join('、') + ' —— 深色值只能放在語意 token 上')
  process.exit(1)
}
const before = ['dist/tokens.css', 'dist/tokens.js']
  .map((f) => { try { return readFileSync(join(HERE, f), 'utf8') } catch { return null } })

execSync('node build.mjs', { cwd: HERE, stdio: 'ignore' })

const after = ['dist/tokens.css', 'dist/tokens.js']
  .map((f) => readFileSync(join(HERE, f), 'utf8'))

const stale = before.some((b, i) => b !== after[i])
if (stale) {
  console.error('🔴 dist/ 與 tokens.json 不同步 —— 已重新產生，記得一起 commit')
  process.exit(1)
}
console.log('✅ dist/ 與 tokens.json 同步')
