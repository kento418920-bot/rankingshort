// Python のスクリプトを OS に合った名前の python で動かす（Windows: python / py、Mac・Linux: python3 / python）
import {spawnSync} from 'node:child_process';

const args = process.argv.slice(2);
// npm install のときに自動で呼ばれる "prepare" では何もしない（Python がまだ入っていなくても install を止めない）
if (['install', 'ci'].includes(process.env.npm_command)) {
  process.exit(0);
}
const candidates = process.platform === 'win32' ? ['python', 'py'] : ['python3', 'python'];
for (const cmd of candidates) {
  const r = spawnSync(cmd, args, {stdio: 'inherit'});
  if (r.error && r.error.code === 'ENOENT') continue;
  process.exit(r.status ?? 1);
}
console.error('Python が見つかりません。Python 3.11 以上を入れてください（README の「必要なもの」）');
process.exit(1);
