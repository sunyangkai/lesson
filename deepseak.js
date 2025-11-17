#!/usr/bin/env node
const API_KEY = 'sk-c2b47f81d3f04d738bc85a4cf7def8ba';            // ← 填你的 DeepSeek API Key
const BASE_URL = 'https://api.deepseek.com';
let   MODEL    = 'deepseek-reasoner';       // deepseek-chat 或 deepseek-reasoner
const HISTORY_FILE = 'conversation.json';
const SYSTEM_PROMPT = '';                   // 需要就填，不需要留空

const fs = require('node:fs/promises');
const readline = require('node:readline/promises');
const { stdin: input, stdout: output } = require('node:process');
const OpenAI = require('openai');
const path = require('node:path');
const xlsx = require('xlsx');


async function loadHistory() {
    try {
        const data = JSON.parse(await fs.readFile(path.join('.', 'output', '核心汇总数据.json'), 'utf8'));
        return [
            {
                "role": "user",
                "content": "这是一个课程数据库, 请根据数据库中的内容, 回答用户的问题, 数据：" + JSON.stringify(data)
            },
            {
                "role": "assistant",
                "content": "我已收到数据，我会根据数据回答用户的问题。"
            }
        ];
    } catch (error) {
        console.error('读取Excel文件失败:', error);
        return [];
    }
}

// 保存历史（自动保存）
async function saveHistory(messages) {
  const data = JSON.stringify({
    model: MODEL,
    system: SYSTEM_PROMPT,
    updatedAt: new Date().toISOString(),
    messages,
  }, null, 2);
  await fs.writeFile(HISTORY_FILE, data, 'utf8');
}

// 关键修复：构造要发给 API 的上下文时，**丢弃 reasoning_content**，只保留 role/content
function buildMessages(messages) {
  const out = [];
  if (SYSTEM_PROMPT && SYSTEM_PROMPT.trim()) {
    out.push({ role: 'system', content: SYSTEM_PROMPT.trim() });
  }
  for (const m of messages) {
    // m 里可能包含 reasoning_content，把它过滤掉
    const content = typeof m.content === 'string' ? m.content : '';
    out.push({ role: m.role, content });
  }
  return out;
}

const client = new OpenAI({ apiKey: API_KEY, baseURL: BASE_URL });

async function ask(messages, prompt) {
  messages.push({ role: 'user', content: prompt });

  const stream = await client.chat.completions.create({
    model: MODEL,
    messages: buildMessages(messages), // 只带 content，不带 reasoning_content
    stream: true,
    stream_options: { include_usage: true },
  });

  let reply = '';
  let reason = '';

  let shownReasonHeader = false;
  let shownAnswerHeader = false;

  output.write('\n');
  for await (const part of stream) {
    const delta = part.choices?.[0]?.delta || {};
    if (typeof delta.reasoning_content === 'string') {
      if (!shownReasonHeader) {
        output.write('思考中...\n');
        shownReasonHeader = true;
      }
      reason += delta.reasoning_content;
      output.write(delta.reasoning_content);
    }
    if (typeof delta.content === 'string') {
      if (!shownAnswerHeader) {
        if (shownReasonHeader) output.write('\n');
        output.write('回复:\n');
        shownAnswerHeader = true;
      }
      reply += delta.content;
      output.write(delta.content);
    }
  }
  output.write('\n\n');

  // 历史里保留两部分，下一轮请求时会被 buildMessages 过滤掉 reasoning_content
  const assistantMsg = { role: 'assistant', content: reply };
  if (reason) assistantMsg.reasoning_content = reason;
  messages.push(assistantMsg);

  await saveHistory(messages); // 每轮自动保存
}

async function main() {
  const messages = await loadHistory();
  const rl = readline.createInterface({ input, output, terminal: true });

  console.log('DeepSeek Chat (auto save/load, separated thinking & answer)');
  console.log(`模型: ${MODEL}  历史条数: ${messages.length}`);
  console.log('直接输入开始；Ctrl+C 退出。');

  while (true) {
    const q = await rl.question('You > ');
    const t = q.trim();
    if (!t) continue;
    await ask(messages, t);
  }
}

main();
