// 课伴 · 极简服务器（无第三方依赖）
// 功能：静态文件服务 + POST /api/generate-plan（调用 DeepSeek 生成学习计划）。
// DeepSeek 密钥仅从服务端 .env 读取，绝不下发到前端代码。
const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const ROOT = __dirname;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon'
};

// 读取 .env（若存在），把 KEY=VALUE 注入 process.env（不覆盖已存在的环境变量）
function loadEnv() {
  const envPath = path.join(ROOT, '.env');
  if (!fs.existsSync(envPath)) return;
  fs.readFileSync(envPath, 'utf8').split(/\r?\n/).forEach(function (line) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && !(m[1] in process.env)) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, '');
    }
  });
}
loadEnv();

function sendJson(res, statusCode, obj) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(obj));
}

function readBody(req, cb) {
  let body = '';
  req.on('data', function (chunk) { body += chunk; });
  req.on('end', function () { cb(body); });
}

function buildPrompt(input) {
  const tasks = input.tasks || [];
  const plans = input.plans || [];
  const d = new Date();
  const pad = function (n) { return String(n).padStart(2, '0'); };
  const todayStr = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());

  const prioLabel = function (p) { return p === 'high' ? '高' : (p === 'low' ? '低' : '中'); };

  const taskLines = tasks.filter(function (t) { return !t.completed && t.dueDate >= todayStr; }).map(function (t) {
    return '- [' + t.course + '] ' + t.name + '，截止 ' + t.dueDate + '，优先级：' + prioLabel(t.priority);
  });
  const planLines = plans.filter(function (p) { return p.endDate >= todayStr; }).map(function (p) {
    return '- ' + p.subject + '：' + p.goal + '，' + p.startDate + ' ~ ' + p.endDate + '，每天 ' + p.dailyHours + ' 小时';
  });

  return [
    '今天是 ' + todayStr + '。请根据我的课程任务和复习计划，生成一份学习计划。',
    '',
    '【课程任务（未完成）】',
    taskLines.length ? taskLines.join('\n') : '（无）',
    '',
    '【复习计划】',
    planLines.length ? planLines.join('\n') : '（无）',
    '',
    '请输出两部分：',
    '1. 优先级要点：列出最紧急、最重要的 3~5 件事，并简要说明原因。',
    '2. 按天安排：从今天起到最近的截止日期/计划结束日，把任务和复习合理排到每天的日程里，每天列出具体事项（形如「日期 + 事项」）。',
    '输出用简洁中文，不要客套话。'
  ].join('\n');
}

function callDeepSeek(apiKey, prompt, cb) {
  const payload = JSON.stringify({
    model: 'deepseek-chat',
    messages: [
      { role: 'system', content: '你是一名大学生学习规划助手，擅长制定清晰、可执行的学习计划。' },
      { role: 'user', content: prompt }
    ],
    temperature: 0.6,
    max_tokens: 2000,
    stream: false
  });

  const req = https.request({
    hostname: 'api.deepseek.com',
    path: '/chat/completions',
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': 'Bearer ' + apiKey,
      'Content-Length': Buffer.byteLength(payload)
    }
  }, function (res) {
    let data = '';
    res.on('data', function (chunk) { data += chunk; });
    res.on('end', function () { cb(null, res.statusCode, data); });
  });
  req.on('error', function (err) { cb(err); });
  req.write(payload);
  req.end();
}

function handleGeneratePlan(req, res) {
  readBody(req, function (body) {
    let input;
    try { input = JSON.parse(body || '{}'); } catch (e) {
      sendJson(res, 400, { error: '请求数据格式错误' });
      return;
    }

    const apiKey = process.env.DEEPSEEK_API_KEY;
    if (!apiKey) {
      sendJson(res, 400, { error: '未配置 DEEPSEEK_API_KEY，请在服务端 .env 文件中填写后重启服务' });
      return;
    }

    callDeepSeek(apiKey, buildPrompt(input), function (err, statusCode, data) {
      if (err) {
        sendJson(res, 502, { error: '调用 DeepSeek 失败：' + err.message });
        return;
      }
      if (statusCode !== 200) {
        let msg = 'DeepSeek 返回错误（HTTP ' + statusCode + '）';
        try {
          const j = JSON.parse(data);
          if (j.error && j.error.message) msg = j.error.message;
        } catch (e) {}
        sendJson(res, statusCode, { error: msg });
        return;
      }
      let text = '';
      try {
        const j = JSON.parse(data);
        text = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
      } catch (e) {}
      sendJson(res, 200, { plan: text });
    });
  });
}

const server = http.createServer(function (req, res) {
  let urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
  if (urlPath === '/') urlPath = '/index.html';

  if (req.method === 'POST' && urlPath === '/api/generate-plan') {
    handleGeneratePlan(req, res);
    return;
  }

  const filePath = path.normalize(path.join(ROOT, urlPath));
  // 防止目录穿越
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, function (err, data) {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
});

server.listen(PORT, function () {
  console.log('课伴已启动：http://localhost:' + PORT);
});
