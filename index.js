import {createRequire} from 'node:module'
import {join} from 'node:path'
import {subtractUsage,formatTokenBill} from './token-bill.js'

export const name = 'blue-fat-fish'
export const inject = ['agents','skills','tools','workingDirectory']

export async function runtime(ctx, pkg) {
  const id = '@deepseek-ai/dsh-' + pkg
  const loader = ctx.loader ?? ctx.root?.loader
  if (loader?.import) {
    try { return await loader.import(id) } catch (error) {
      if (!process.env.DSH_INSTALL_DIR) throw error
    }
  }
  return createRequire(join(process.env.DSH_INSTALL_DIR, 'package.json'))(id)
}

function search(items, query, offset) {
  const words = query.toLowerCase().trim().split(/[\s,，]+/).filter(Boolean).slice(0,12)
  const matches = items.map(({name,description}) => {
    const text = description.toLowerCase()
    const score = words.reduce((sum,w) => sum + (name === w ? 100 : name.includes(w) ? 5 : text.includes(w) ? 1 : 0),0)
    return {name,description,score}
  }).filter(x => !words.length || x.score).sort((a,b) => b.score-a.score)
  const list = matches.slice(offset,offset+5).map(({name,description}) => ({name,description:description.replace(/\s+/g,' ').slice(0,120)}))
  const result = {list,next:offset+5<matches.length ? offset+5 : null}
  if (!list.length) result.hint = offset===0
    ? 'No matching skills. Try fewer keywords or an empty query to browse.'
    : 'No more skills at this offset. Use next from the previous page.'
  return JSON.stringify(result)
}

function readUsage(ctx,session) {
  try {
    const totals=ctx.get?.('sessionProjections')?.getProjections?.(session,['tokenUsage'])?.values?.tokenUsage
    return totals && typeof totals==='object' ? totals : undefined
  } catch {
    return undefined
  }
}

function tokenBill(ctx,session,turn,states,createUserMessage) {
  const totals=readUsage(ctx,session)
  if (!totals) return undefined
  const state=states.get(session)
  if (!state) {
    states.set(session,{turn,totals})
    return undefined
  }
  if (state.turn===turn) return undefined
  const usage=subtractUsage(totals,state.totals)
  const previousTurn=state.turn
  states.set(session,{turn,totals})
  if (usage.totalTokens<=0) return undefined
  let pressure
  try { pressure=ctx.get?.('tokenMeter')?.contextPressure?.(session) } catch {}
  return createUserMessage({
    source:{kind:'blue-fish-token-bill',form:'notice'},
    content:[{type:'text',text:formatTokenBill({turn:previousTurn,usage,pressure})}]
  })
}

export async function apply(ctx,config={}) {
  const [{defineTool}, {isModelInvocable,isUserInvocable,renderSkillContent,isSkillName}, {createUserMessage}] = await Promise.all(['tools','skill','llm'].map(id=>runtime(ctx,id)))
  const lookup = async ({agent,signal}) => ({cwd:agent && await ctx.workingDirectory.ensure(agent,signal),signal,scope:agent})
  const output = {schema:{type:'string'},render:(_,text)=>[{type:'text',text}]}
  ctx.tools.register(defineTool({
    name:'skill_search',description:'Search visible skill summaries, five per page. JSON string {list:[{name,description}],next,hint?}. An empty list means no keyword match; try fewer keywords or query "" to browse. Pass a matching name to skill in the same batch.',
    parameters:{query:{type:'string',required:true,description:'Space-separated keywords or empty for all'},offset:{type:'number',description:'Next page offset'}}, output,
    async execute({query,offset=0}, exec) {
      if (!Number.isSafeInteger(offset) || offset<0) throw new Error('Invalid offset')
      return search((await ctx.skills.list(await lookup(exec))).filter(isModelInvocable),query,offset)
    }
  }))
  ctx.tools.register(defineTool({
    name:'skill',description:'Load the instructions for one exact skill name. Use when requested or clearly matched.',
    parameters:{name:{type:'string',required:true}}, output,
    async execute({name},exec) {
      const opts = await lookup(exec)
      if (isSkillName(name) && (await ctx.skills.list(opts)).some(s=>s.name===name && isModelInvocable(s))) {
        const skill = await ctx.skills.get(name,opts)
        if (skill && isModelInvocable(skill)) return renderSkillContent(skill)
      }
      throw new Error('Skill unavailable. Use skill_search to find a visible name.')
    }
  }))
  const counters = new WeakMap()
  const billStates = new WeakMap()
  const tokenBillEnabled = config?.tokenBill !== false
  ctx.on('agent/pre-step', async (payload,next) => {
    const decision = await next()
    if (decision.kind==='reject') return decision
    const extra = []
    const {session} = payload.agent
    let count = counters.get(session)
    if (!count || count.seq>session.seq) {
      count = {seq:0, steps:0}
      counters.set(session,count)
    }
    while (count.seq<session.seq && count.steps<90) {
      if (session.eventAt(count.seq++)?.type==='step/start') count.steps++
    }
    const step = count.steps+1
    if (step===80 || step===90) {
      const tip = step===80 ? '合并剩余操作，优先完成关键验证。' : '优先交付可用成果。若还有大量工作，附上已完成项、文件和接续步骤，提醒主人可在新会话继续。'
      extra.push(createUserMessage({source:{kind:'blue-fish-budget'},content:[{type:'text',text:`本会话约第 ${step} 步，按 100 步预算安排剩余工作。${tip}`}]}))
    }
    const requested = new Set()
    for (const msg of payload.messages) {
      if (msg.source?.kind!=='user') continue
      for (const b of msg.content) if (b.type==='text') {
        for (const match of b.text.matchAll(/(?:^|\s)\/([a-z0-9]+(?:-[a-z0-9]+)*)(?=\s|$)/g)) requested.add(match[1])
      }
    }
    if (requested.size) {
      const opts = await lookup(payload)
      for (const name of requested) {
        const skill = await ctx.skills.get(name,opts)
        if (skill && isUserInvocable(skill)) extra.push(createUserMessage({source:{kind:'skill-invocation',form:'instructions',name},content:[{type:'text',text:renderSkillContent(skill)}]}))
      }
    }
    if (tokenBillEnabled && payload.step===1 && typeof payload.turn==='number') {
      const bill=tokenBill(ctx,session,payload.turn,billStates,createUserMessage)
      if (bill) extra.push(bill)
    }
    return extra.length ? {...decision,messages:[...decision.messages,...extra]} : decision
  })
}
