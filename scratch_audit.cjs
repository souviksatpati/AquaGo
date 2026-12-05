const fs = require('fs');
const path = require('path');

function searchDir(dir, patterns) {
  let matches = [];
  function walk(d) {
    const list = fs.readdirSync(d);
    for (const file of list) {
      const full = path.join(d, file);
      if (file === 'node_modules' || file === 'dist' || file === '.git' || file === '.brain') continue;
      const stat = fs.statSync(full);
      if (stat.isDirectory()) {
        walk(full);
      } else if (/\.(ts|tsx|js|jsx|json|prisma|md)$/.test(file)) {
        const content = fs.readFileSync(full, 'utf-8');
        for (const [name, regex] of Object.entries(patterns)) {
          if (regex.test(content)) {
            matches.push({ file: full.replace(/\\/g, '/'), pattern: name });
            break;
          }
        }
      }
    }
  }
  walk(dir);
  return matches;
}

const patterns = {
  subscription: /\b(subscription|subscriptions|subscribe)\b/i,
  qrOrder: /qr-?order/i,
  plansFeature: /\b(water-?plans?|plan-?card)\b/i
};

console.log('=== AQUAGO SERVER AUDIT ===');
const serverMatches = searchDir('aquago-server', patterns);
serverMatches.forEach(m => console.log(`[${m.pattern}] ${m.file}`));

console.log('\n=== AQUAGO FRONTEND AUDIT ===');
const clientMatches = searchDir('src', patterns);
clientMatches.forEach(m => console.log(`[${m.pattern}] ${m.file}`));

console.log('\n=== ROOT DOCS & CONFIGS ===');
['package.json', 'README.md', '.env.example'].forEach(f => {
  if (fs.existsSync(f)) {
    const c = fs.readFileSync(f, 'utf-8');
    if (/subscription|qr-?order|plan/i.test(c)) console.log(`Root file: ${f}`);
  }
});
