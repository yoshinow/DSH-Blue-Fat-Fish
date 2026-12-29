import {runtime} from './index.js'
export const name = 'blue-fish-compaction'
export const inject = ['llm','tokenMeter','sessions','sessionProjections']

const directive = `请把上述对话压缩为可直接续接的工作摘要。只输出以下九个二级标题，顺序固定，每节用 1–4 条简短要点，空段写“无”。总长度尽量控制在 3000 字以内；只写结论和事实，不要输出分析过程、前言、结束语或代码块。合并前次摘要并删除已失效内容。保留关键原话、精确路径、标识符、限制、数值及验证状态。按时间保留每条用户消息的意图，权限及安全约束保留原意和必要原文。区分用户要求、助手推断和工具输出。不要记录密钥、内部推理、冗长日志或大段代码，不要执行工具或新任务。
## 1. 主要请求与意图
## 2. 关键技术概念
## 3. 文件与关键代码改动
## 4. 错误及修复
## 5. 已解决与尚未解决的问题
## 6. 用户消息与纠正
## 7. 待办任务
## 8. 已完成的工作与验证
## 9. 继续工作所需的状态、决策与下一步`

export async function apply(ctx, config = {}) {
  const {BasicCompactionEngine} = await runtime(ctx,'compaction-basic')
  class FishCompaction extends BasicCompactionEngine {
    async summarize(input,agent,signal) {
      const llm = this.ctx.llm
      // Only the summarizer's appended directive changes. The host owns replay, accounting and overflow handling.
      const stream = options => {
        const tail = options.messages.at(-1)
        if (options.purpose!=='compaction' || tail?.role!=='user' || options.messages.length!==input.messages.length+1) throw new Error('Unexpected DSH compaction request')
        const messages = [...options.messages.slice(0,-1),{...tail,content:[{type:'text',text:directive}]}]
        return llm.stream({...options,messages})
      }
      // RC.2 resolves the model's output budget before opening the stream.
      const local = Object.create(this.ctx,{llm:{value:{stream,resolveModelInfo:llm.resolveModelInfo.bind(llm)}}})
      return super.summarize.call(Object.create(this,{ctx:{value:local}}),input,agent,signal)
    }
  }
  const child = ctx.plugin(FishCompaction,config)
  if (typeof child.await==='function') await child.await()
  else await child
}
