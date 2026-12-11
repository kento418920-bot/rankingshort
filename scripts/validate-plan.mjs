// work/plan.json と config.json を検証する: npm run validate [-- path/to/plan.json]
import path from 'node:path';
import {loadConfig, loadPlan, ROOT} from './lib/plan.mjs';

const planPath = process.argv[2] ? path.resolve(process.argv[2]) : undefined;
try {
  loadConfig();
  const {plan, warnings} = loadPlan(planPath);
  for (const w of warnings) console.log(`注意: ${w}`);
  const total = plan.items.reduce((s, i) => s + (i.end - i.start), 0);
  console.log(`OK: ${path.relative(ROOT, planPath ?? path.join(ROOT, 'work', 'plan.json'))}（合計 ${total.toFixed(1)}秒）`);
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
