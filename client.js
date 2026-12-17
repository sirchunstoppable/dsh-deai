/* global window, fetch */
/**
 * 去 AI 味 / dsh-deai — 浏览器半侧：在对话输入区挂「去 AI 味」面板。
 * 粘贴前端代码/文案 → 扫描 / 去味修复，走宿主 Agent 工具 deai_scan / deai_fix。
 */
window.__ModuleLoader__.load({
  id: 'dsh-deai',
  factory(require) {
    const React = require('react');
    const h = React.createElement;
    const NS = 'dsh-deai';

    function DeaiPanel({ t }) {
      const [code, setCode] = React.useState('');
      const [result, setResult] = React.useState('');
      const [running, setRunning] = React.useState(false);

      async function run(mode) {
        if (!code.trim()) return;
        setRunning(true);
        setResult('');
        try {
          const res = await window.dsh?.invokeTool?.({
            name: mode === 'scan' ? 'deai_scan' : 'deai_fix',
            args: { code },
          });
          setResult(res?.report ?? JSON.stringify(res, null, 2));
        } catch (e) {
          setResult('执行失败：' + (e?.message ?? String(e)));
        } finally {
          setRunning(false);
        }
      }

      return h(
        'div',
        { style: { padding: 12, display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 560 } },
        h('div', { style: { fontWeight: 600 } }, '去 AI 味'),
        h('textarea', {
          value: code,
          onChange: (e) => setCode(e.target.value),
          placeholder: '粘贴前端代码 / UI 文案…',
          rows: 5,
          style: { width: '100%', resize: 'vertical', boxSizing: 'border-box' },
        }),
        h(
          'div',
          { style: { display: 'flex', gap: 8 } },
          h('button', { onClick: () => run('scan'), disabled: running }, '扫描'),
          h('button', { onClick: () => run('fix'), disabled: running }, '去味修复'),
        ),
        result
          ? h('pre', {
              style: {
                whiteSpace: 'pre-wrap',
                fontSize: 12,
                background: 'var(--dsw-alias-bg-subtle, #f5f5f5)',
                padding: 8,
                borderRadius: 6,
                maxHeight: 320,
                overflow: 'auto',
              },
            }, result)
          : null,
      );
    }

    return {
      inject: ['slots'],
      apply(ctx) {
        ctx.slots.inject('conversation.input.dock', () =>
          ctx.slots.register(
            { name: 'conversation.input.dock', id: 'dsh-deai-panel', order: 50, label: '去 AI 味' },
            (props) => h(DeaiPanel, { ...props }),
          ),
        );
      },
    };
  },
});
