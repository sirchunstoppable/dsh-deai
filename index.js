import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import z from '@deepseek-ai/schemastery';

const __dirname = dirname(fileURLToPath(import.meta.url));

function loadRules() {
  const raw = readFileSync(join(__dirname, 'rules.json'), 'utf8');
  return JSON.parse(raw);
}

const SEVERITY_ORDER = { info: 0, warn: 1, error: 2 };

// 扫描一段前端代码 / 文案，返回 AI 味命中列表
function scan(text, rules) {
  const hits = [];
  for (const cat of Object.values(rules.signals)) {
    for (const rule of cat.rules) {
      const re = new RegExp(rule.pattern, 'gi');
      let m;
      let count = 0;
      const samples = [];
      while ((m = re.exec(text)) !== null) {
        count++;
        if (samples.length < 3) samples.push(m[0]);
        if (count > 100) break;
      }
      if (count > 0) {
        hits.push({
          category: cat.label,
          ruleId: rule.id,
          severity: rule.severity,
          count,
          samples,
          fix: rule.fix,
        });
      }
    }
  }
  return hits;
}

function buildSpecText() {
  const rules = loadRules();
  const lines = ['## 前端 UI 去 AI 味规范（自动注入）', ''];
  lines.push('生成前端代码 / 文案时，请避免以下「AI 味」特征：', '');
  for (const cat of Object.values(rules.signals)) {
    lines.push(`### ${cat.label}`);
    for (const rule of cat.rules) {
      lines.push(`- ${rule.fix}（示例避免：「${rule.example}」）`);
    }
    lines.push('');
  }
  lines.push('总体原则：文案直白陈述、少感叹号、少 emoji；视觉用中性色、克制圆角、避免紫/青渐变与玻璃拟态；组件层级简洁。');
  return lines.join('\n');
}

function formatHitsReport(hits, suffix) {
  const lines = [];
  lines.push('## AI 味检测报告');
  lines.push('');
  lines.push(`共命中 ${hits.length} 类信号，合计 ${hits.reduce((s, h) => s + h.count, 0)} 处。`);
  lines.push('');
  if (hits.length === 0) {
    lines.push('未发现明显 AI 味特征 ✅');
    return lines.join('\n');
  }
  for (const h of hits) {
    lines.push(`- **[${h.severity}] ${h.category} · ${h.ruleId}** ×${h.count}`);
    if (h.samples.length) lines.push(`  - 示例：${h.samples.map((s) => '`' + s + '`').join('、')}`);
    lines.push(`  - 建议：${h.fix}`);
  }
  if (suffix) {
    lines.push('');
    lines.push('---');
    lines.push(suffix);
  }
  return lines.join('\n');
}

export const Config = z.object({
  severityThreshold: z.union(['info', 'warn', 'error']).default('info').volatile(),
  autoInjectSpec: z.boolean().default(true).volatile(),
});

export function apply(ctx, config) {
  const rules = loadRules();
  const threshold = () => SEVERITY_ORDER[config.severityThreshold.get()] ?? 0;

  const disposers = [];

  // 1) system prompt 去味规范（在 systemPrompt scope 内注入）
  try {
    ctx.inject(['systemPrompt'], (promptCtx) => {
      promptCtx.effect(() => {
        if (config.autoInjectSpec.get() !== true) return () => {};
        return promptCtx.systemPrompt.section({
          name: 'deai-ui-spec',
          order: 500,
          text: () => buildSpecText(),
        });
      }, 'deai: ui spec section');
    });
  } catch (error) {
    ctx.logger?.warn?.(`deai: systemPrompt inject failed: ${String(error)}`);
  }

  // 2) Agent Tool：扫描（在 tools scope 内注册）
  disposers.push(
    ctx.inject(['tools'], (toolCtx) =>
      toolCtx.tools.register({
      name: 'deai_scan',
      description:
        '扫描前端代码/文案中的「AI 味」特征（废话文案、紫色/青色渐变、过度圆角、玻璃拟态、emoji 滥用、mock 数据等），返回命中报告与修复建议。',
      parameters: {
        type: 'object',
        properties: {
          code: { type: 'string', description: '要检测的前端代码或 UI 文案' },
        },
        required: ['code'],
      },
      output: {
        schema: { type: 'object', additionalProperties: false, properties: {} },
        render(args, value) {
          return [{ type: 'text', text: typeof value.report === 'string' ? value.report : JSON.stringify(value) }];
        },
      },
      async execute(args) {
        const text = String(args.code ?? '');
        const hits = scan(text, rules).filter((h) => SEVERITY_ORDER[h.severity] >= threshold());
        return { hits, report: formatHitsReport(hits, null) };
      },
    }),
    ),
  );

  // 3) Agent Tool：修复（在 tools scope 内注册）
  disposers.push(
    ctx.inject(['tools'], (toolCtx) =>
      toolCtx.tools.register({
      name: 'deai_fix',
      description:
        '对前端代码/文案执行去 AI 味修复：移除废话文案与感叹号、替换渐变配色为中性色、降低圆角、去除装饰性 emoji 与玻璃拟态。',
      parameters: {
        type: 'object',
        properties: {
          code: { type: 'string', description: '要修复的前端代码或 UI 文案' },
        },
        required: ['code'],
      },
      output: {
        schema: { type: 'object', additionalProperties: false, properties: {} },
        render(args, value) {
          return [{ type: 'text', text: typeof value.report === 'string' ? value.report : JSON.stringify(value) }];
        },
      },
      async execute(args) {
        const text = String(args.code ?? '');
        let out = text;

        out = out.replace(/~(?=\s|$)/g, '');
        out = out.replace(/from-(purple|violet|indigo|cyan|sky|blue)-\d+/gi, 'from-slate-500');
        out = out.replace(/to-(purple|violet|indigo|cyan|sky|blue)-\d+/gi, 'to-slate-700');
        out = out.replace(/via-(purple|violet|indigo|cyan|sky|blue)-\d+/gi, 'via-slate-600');
        out = out.replace(/rounded-(2xl|3xl|4xl|full)/g, 'rounded-lg');
        out = out.replace(/bg-white\/\d+/g, 'bg-white');
        out = out.replace(/backdrop-blur(-[a-z]+)?/g, '');
        out = out.replace(/shadow-(purple|violet|indigo|cyan|sky|blue)-\d+\/?\d*/gi, 'shadow-md');
        out = out.replace(/hover:scale-\d+/g, '');
        out = out.replace(/hover:-translate-y-\d+/g, '');
        out = out.replace(/赋能|助力|极致|一站式|超强|颠覆/g, '');
        out = out.replace(/\s*(🚀|✨|📈|📊|🎯|💡|🔥|⭐|✅)(?=\s|$)/g, '');

        const remaining = scan(out, rules).filter((h) => SEVERITY_ORDER[h.severity] >= threshold());
        const suffix =
          remaining.length > 0
            ? `剩余 ${remaining.length} 类信号建议人工复核。\n\n改写后的代码：\n\n\`\`\`\n${out}\n\`\`\``
            : `改写后代码：\n\n\`\`\`\n${out}\n\`\`\``;
        return { fixed: out, report: formatHitsReport(remaining, suffix), remaining };
      },
    }),
    ),
  );

  return () => {
    for (const d of disposers) {
      try {
        d();
      } catch {}
    }
  };
}
