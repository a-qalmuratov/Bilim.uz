const fs = require('fs');

const replacements = {
  '👨‍🏫': '<i data-lucide="user"></i>',
  '👨‍🎓': '<i data-lucide="graduation-cap"></i>',
  '📚': '<i data-lucide="book-open"></i>',
  '⭐': '<i data-lucide="star"></i>',
  '📅': '<i data-lucide="calendar"></i>',
  '🕐': '<i data-lucide="clock"></i>',
  '🏫': '<i data-lucide="book"></i>',
  '❌': '<i data-lucide="x-circle"></i>',
  '⏳': '<i data-lucide="hourglass"></i>',
  '📝': '<i data-lucide="clipboard-pen"></i>',
  '📖': '<i data-lucide="book-open-check"></i>',
  '📋': '<i data-lucide="list-checks"></i>',
  '🧠': '<i data-lucide="brain"></i>',
  '🎯': '<i data-lucide="target"></i>',
  '🖥️': '<i data-lucide="monitor-play"></i>',
  '💬': '<i data-lucide="messages-square"></i>',
  '⏰': '<i data-lucide="timer"></i>',
  '📊': '<i data-lucide="bar-chart"></i>',
  '💡': '<i data-lucide="lightbulb"></i>',
  '🎤': '<i data-lucide="mic"></i>',
  '👥': '<i data-lucide="users"></i>',
  '✅': '<i data-lucide="check-circle-2"></i>',
  '📈': '<i data-lucide="trending-up"></i>',
  '💾': '<i data-lucide="hard-drive"></i>',
  '📹': '<i data-lucide="cctv"></i>',
  '👨‍💻': '<i data-lucide="laptop"></i>',
  '⚙️': '<i data-lucide="settings"></i>',
  '📕': '<i data-lucide="book-check"></i>',
  '🚪': '<i data-lucide="log-out"></i>',
  '🔍': '<i data-lucide=\"search\"></i>',
  '➕': '<i data-lucide=\"plus\"></i>',
  '🗑️': '<i data-lucide=\"trash\"></i>',
  '⏸️': '<i data-lucide=\"pause\"></i>',
  '▶️': '<i data-lucide=\"play\"></i>',
  '🛑': '<i data-lucide=\"square\"></i>',
  '⚠️': '<i data-lucide=\"alert-triangle\"></i>'
};

function processFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  let content = fs.readFileSync(filePath, 'utf8');
  for (const [emoji, icon] of Object.entries(replacements)) {
    content = content.split(emoji).join(icon);
  }
  
  // Replace innerHTML setting with immediate lucide injection
  if (content.includes('innerHTML =')) {
    content = content.replace(/innerHTML\s*=\s*([^;]+);/g, (match, p1) => {
      // Don't auto wrap basic string assignments if trivial, but it's fine.
      return `innerHTML = ${p1};\n  if (window.lucide) { setTimeout(() => lucide.createIcons(), 0); }`;
    });
  }

  // Replace DarsAI to Bilim.uz
  content = content.replace(/DarsAI/g, 'Bilim.uz');

  fs.writeFileSync(filePath, content, 'utf8');
  console.log('Processed', filePath);
}

processFile('./src/js/admin.js');
processFile('./src/js/developer.js');
processFile('./src/js/theme.js');
