import {createRequire} from 'node:module'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {subtractUsage,formatTokenBill} from './token-bill.js'

let nodeRequire
let Schema
try {
  nodeRequire=createRequire(process.env.DSH_INSTALL_DIR
    ? new URL('./package.json',`file://${process.env.DSH_INSTALL_DIR.replaceAll('\\','/')}/`)
    : import.meta.url)
  Schema=nodeRequire('@deepseek-ai/schemastery')
} catch {
  Schema=undefined
}
export const name = 'blue-fat-fish'
export const inject = ['agents','skills','tools','workingDirectory']
const tokenBillDescription='在每轮开始时提供上一轮 token 消耗作为内部参考。'
const downloadModeDescription='下载资源时的默认线路选择策略；对话中明确指定的策略优先。'
const clientHostOnlyDescription='仅作为客户端设置页的宿主扫描入口，不注册工具或路由。'
const downloadModeFields={
  'direct-first':'直连优先：先直连，只有预计耗时明显过长或失败时才尝试镜像、代理。',
  'speed-first':'速度优先：比较可用线路的实测表现，选择预计总完成时间最短的线路。',
}
const downloadModes=Object.keys(downloadModeFields)

function validateFallbackConfig(value) {
  if (value===undefined || value===null) value={}
  if (typeof value!=='object' || Array.isArray(value)) {
    return {issues:[{message:'$.config expected object',path:[]}]}
  }
  if (value.tokenBill!==undefined && typeof value.tokenBill!=='boolean') {
    return {issues:[{message:'$.tokenBill expected boolean',path:['tokenBill']}]}
  }
  if (value.clientHostOnly!==undefined && typeof value.clientHostOnly!=='boolean') {
    return {issues:[{message:'$.clientHostOnly expected boolean',path:['clientHostOnly']}]}
  }
  const downloadMode=value.downloadMode===undefined ? 'direct-first' : value.downloadMode
  if (!downloadModes.includes(downloadMode)) {
    return {issues:[{message:`$.downloadMode expected "direct-first" | "speed-first" but got ${JSON.stringify(downloadMode)}`,path:['downloadMode']}]}
  }
  return {value:{tokenBill:value.tokenBill===undefined ? true : value.tokenBill,downloadMode,clientHostOnly:value.clientHostOnly===true}}
}

function fallbackConfig(value) {
  const result=validateFallbackConfig(value)
  if (result.issues) throw new Error(result.issues.map(issue=>issue.message).join('; '))
  return result.value
}
fallbackConfig['~standard']={version:1,vendor:'dsh-blue-fat-fish',validate:validateFallbackConfig}
fallbackConfig.type='object'
fallbackConfig.meta={default:{}}
fallbackConfig.dict={
  tokenBill:{type:'boolean',meta:{default:true,description:tokenBillDescription}},
  downloadMode:{
    type:'union',
    meta:{default:'direct-first',description:downloadModeDescription},
    list:[
      {type:'const',meta:{description:downloadModeFields['direct-first']},value:'direct-first'},
      {type:'const',meta:{description:downloadModeFields['speed-first']},value:'speed-first'},
    ],
  },
  clientHostOnly:{type:'boolean',meta:{default:false,description:clientHostOnlyDescription}},
}
// Mirrors the schemastery JSON so DSH settings can still render the form.
fallbackConfig.toJSON=()=>({
  uid:10,
  refs:{
    2:{type:'boolean',meta:{default:true,description:tokenBillDescription}},
    4:{type:'const',meta:{description:downloadModeFields['direct-first']},value:'direct-first'},
    6:{type:'const',meta:{description:downloadModeFields['speed-first']},value:'speed-first'},
    9:{type:'union',meta:{default:'direct-first',description:downloadModeDescription},list:[4,6]},
    11:{type:'boolean',meta:{default:false,description:clientHostOnlyDescription}},
    10:{type:'object',meta:{default:{}},dict:{tokenBill:2,downloadMode:9,clientHostOnly:11}},
  },
})

export const Config = Schema
  ? Schema.object({
      tokenBill: Schema.boolean().default(true).description(tokenBillDescription),
      downloadMode: Schema.union([
        Schema.const('direct-first').description(downloadModeFields['direct-first']),
        Schema.const('speed-first').description(downloadModeFields['speed-first']),
      ]).default('direct-first').description(downloadModeDescription),
      clientHostOnly: Schema.boolean().default(false).description(clientHostOnlyDescription),
    })
  : fallbackConfig

export function downloadModeGuidance(mode='direct-first') {
  if (mode==='speed-first') return '默认下载策略：速度优先。'
  return '默认下载策略：直连优先。'
}

export function normalizeDownloadMode(value) {
  return downloadModes.includes(value) ? value : 'direct-first'
}

export function settingsFilePath() {
  if (process.env.DSH_BLUE_FAT_FISH_SETTINGS) return process.env.DSH_BLUE_FAT_FISH_SETTINGS
  const home=process.env.DSH_HOME || path.join(os.homedir(),'.dsh')
  return path.join(home,'dsh-blue-fat-fish.json')
}

export function readSavedDownloadMode() {
  try {
    const data=JSON.parse(fs.readFileSync(settingsFilePath(),'utf8'))
    return downloadModes.includes(data?.downloadMode) ? data.downloadMode : undefined
  } catch {
    return undefined
  }
}

export function writeSavedDownloadMode(mode) {
  if (!downloadModes.includes(mode)) throw new Error(`Unsupported download mode: ${mode}`)
  const file=settingsFilePath()
  fs.mkdirSync(path.dirname(file),{recursive:true})
  const temp=`${file}.${process.pid}.${Date.now()}.tmp`
  fs.writeFileSync(temp,`${JSON.stringify({downloadMode:mode},null,2)}\n`,'utf8')
  try {
    fs.renameSync(temp,file)
  } catch (error) {
    try { fs.rmSync(temp,{force:true}) } catch {}
    throw error
  }
  return file
}

function readJsonBody(req,limit=16384) {
  return new Promise((resolve,reject)=>{
    const chunks=[]
    let size=0
    req.on('data',chunk=>{
      size+=chunk.length
      if (size>limit) {
        const error=new Error('Request body too large')
        error.statusCode=400
        reject(error)
        req.destroy()
        return
      }
      chunks.push(Buffer.from(chunk))
    })
    req.on('end',()=>{
      try {
        const text=Buffer.concat(chunks).toString('utf8')
        resolve(text ? JSON.parse(text) : {})
      } catch {
        const error=new Error('Invalid JSON body')
        error.statusCode=400
        reject(error)
      }
    })
    req.on('error',reject)
  })
}

function renderSkill(skill, config, renderContent) {
  const content=renderContent(skill)
  return skill.name==='download-resources'
    ? `${downloadModeGuidance(config?.downloadMode)}\n${content}`
    : content
}

export async function runtime(ctx, pkg) {
  const id = '@deepseek-ai/dsh-' + pkg
  const loader = ctx.loader ?? ctx.root?.loader
  if (!loader?.import) return (nodeRequire ?? createRequire(import.meta.url))(id)
  try { return await loader.import(id) } catch (loaderError) {
    try { return (nodeRequire ?? createRequire(import.meta.url))(id) } catch (requireError) {
      throw new AggregateError([loaderError,requireError],`Unable to load ${id} from the DSH loader or plugin runtime`)
    }
  }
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
  if (config?.clientHostOnly===true) return
  const [{defineTool}, {isModelInvocable,isUserInvocable,renderSkillContent,isSkillName}, {createUserMessage}] = await Promise.all(['tools','skill','llm'].map(id=>runtime(ctx,id)))
  const lookup = async ({agent,signal}) => ({cwd:agent && await ctx.workingDirectory.ensure(agent,signal),signal,scope:agent})
  const output = {schema:{type:'string'},render:(_,text)=>[{type:'text',text}]}
  const defaultDownloadMode=normalizeDownloadMode(config?.downloadMode)
  let activeDownloadMode=readSavedDownloadMode() ?? defaultDownloadMode
  const effectiveConfig=()=>({...config,downloadMode:activeDownloadMode})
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
        if (skill && isModelInvocable(skill)) return renderSkill(skill,effectiveConfig(),renderSkillContent)
      }
      throw new Error('Skill unavailable. Use skill_search to find a visible name.')
    }
  }))
  if (typeof ctx.inject==='function') {
    ctx.inject(['webServer'],child=>{
      child.effect(()=>child.webServer.register({
        kind:'exact',
        path:'/dsh-blue-fat-fish/settings',
        handler:async (req,res)=>{
          const reply=(status,body)=>{
            const text=JSON.stringify(body)
            res.writeHead(status,{
              'Content-Type':'application/json; charset=utf-8',
              'Content-Length':Buffer.byteLength(text),
              'Cache-Control':'no-store',
            })
            res.end(text)
          }
          try {
            const method=String(req.method ?? 'GET').toUpperCase()
            if (method==='GET') {
              reply(200,{ok:true,downloadMode:activeDownloadMode,defaultMode:defaultDownloadMode,saved:readSavedDownloadMode()!==undefined})
              return
            }
            if (method!=='POST') {
              reply(405,{ok:false,error:'Method not allowed'})
              return
            }
            const body=await readJsonBody(req)
            const mode=body?.downloadMode
            if (!downloadModes.includes(mode)) {
              reply(400,{ok:false,error:'downloadMode must be "direct-first" or "speed-first"'})
              return
            }
            writeSavedDownloadMode(mode)
            activeDownloadMode=mode
            reply(200,{ok:true,downloadMode:activeDownloadMode,defaultMode:defaultDownloadMode,saved:true})
          } catch (error) {
            reply(error?.statusCode || 500,{ok:false,error:String(error?.message ?? error)})
          }
        },
      }))
    })
  }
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
        if (skill && isUserInvocable(skill)) extra.push(createUserMessage({source:{kind:'skill-invocation',form:'instructions',name},content:[{type:'text',text:renderSkill(skill,effectiveConfig(),renderSkillContent)}]}))
      }
    }
    if (tokenBillEnabled && payload.step===1 && typeof payload.turn==='number') {
      const bill=tokenBill(ctx,session,payload.turn,billStates,createUserMessage)
      if (bill) extra.push(bill)
    }
    return extra.length ? {...decision,messages:[...decision.messages,...extra]} : decision
  })
}
