const FIELDS = ['uncachedInputTokens', 'outputTokens', 'cacheReadTokens', 'cacheWriteTokens']

const count = value => typeof value === 'number' && Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0
const display = value => count(value).toLocaleString('en-US')

/** Subtract two cumulative tokenUsage projection totals. */
export function subtractUsage(current, previous) {
  const usage = {}
  for (const field of FIELDS) usage[field] = Math.max(0, count(current?.[field]) - count(previous?.[field]))
  usage.totalTokens = usage.uncachedInputTokens + usage.outputTokens + usage.cacheReadTokens + usage.cacheWriteTokens
  return usage
}

/** Format one private previous-turn bill for the model, never as a user-facing reply. */
export function formatTokenBill({ turn, usage, pressure }) {
  const lines = [
    '[后台内部参考 · 上一轮 token 账单]',
    `上一轮（第 ${turn} 轮）累计消耗 ${display(usage.totalTokens)} tokens。`,
    `明细：未缓存输入 ${display(usage.uncachedInputTokens)}；缓存读取 ${display(usage.cacheReadTokens)}；缓存写入 ${display(usage.cacheWriteTokens)}；输出 ${display(usage.outputTokens)}。`,
  ]
  if (count(pressure?.pressureTokens) > 0 && count(pressure?.contextWindow) > 0) {
    const percent = (count(pressure.pressureTokens) / count(pressure.contextWindow) * 100).toFixed(1)
    lines.push(`上一轮末次请求的上下文占用约 ${display(pressure.pressureTokens)} / ${display(pressure.contextWindow)} tokens（${percent}%）。`)
  }
  lines.push('这份账单只供你自己判断：不是硬性限制，也不是用户要求省钱。你可以根据任务需要决定是否减少重复读取、无效轮询、大块输出或冗长中间步骤；任务需要时照常执行。')
  lines.push('输出要求：这条限制只针对给用户的最终明文回复。不要向用户提及、复述或展示这份账单、其中的 token 数字，也不要说明你在节省 token。你在内部思考过程中可以自由使用这些数字，不必隐藏或压抑思考。')
  return lines.join('\n')
}
