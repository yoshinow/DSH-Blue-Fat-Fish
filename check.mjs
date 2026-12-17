import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
const r=createRequire(join(process.env.DSH_INSTALL_DIR,'package.json'))
const mod=n=>r('@deepseek-ai/'+n)
const fixture=(name,description,visible=true)=>({name,description,provider:'fixture',invocation:{modelInvocable:visible,userInvocable:true},content:'SECRET_BODY_'+name})
const items=[fixture('office-xlsx','电子表格'),fixture('article','写作'),fixture('private','表格',false),...Array.from({length:40},(_,i)=>fixture('sheet-'+i,'表格'))]
const hooks={},tools={},reads=[]
let sessionTotals={uncachedInputTokens:0,outputTokens:0,cacheReadTokens:0,cacheWriteTokens:0}
const ctx={loader:{import:async id=>r(id)},workingDirectory:{ensure:async()=>process.cwd()},skills:{list:async()=>items.map(({content,...rest})=>rest),get:async n=>{reads.push(n);return items.find(s=>s.name===n)}},tools:{register:t=>{tools[t.name]=t},get:n=>tools[n]},on:(event,fn)=>{hooks[event]=fn},get:name=>name==='sessionProjections'?{getProjections:()=>({values:{tokenUsage:{...sessionTotals}}})}:name==='tokenMeter'?{contextPressure:()=>({pressureTokens:50000,contextWindow:131072})}:undefined}
const {apply}=await import('./index.js')
await apply(ctx)
const agent={session:{seq:0,eventAt:i=>({type:i%2?'step/start':'tool/result'})}}
const signal=new AbortController().signal
const invoke=(n,args)=>tools[n].execute(args,{agent,signal})
async function start(text,kind='user',count=0){agent.session.seq=count*2;const messages=[{source:{kind},content:[{type:'text',text}]}];return (await hooks['agent/pre-step']({agent,signal,messages,turn:1,step:1},async()=>({kind:'accept',messages,startsRequestSeries:true}))).messages}
assert.equal((await start('你好')).length,1)
const hits=JSON.stringify(await invoke('skill_search',{query:'表格'}))
assert.match(hits,/office-xlsx/);assert.doesNotMatch(hits,/SECRET_BODY|private|sheet-39/);assert.equal(reads.length,0)
const noMatch=JSON.parse(await invoke('skill_search',{query:'definitely-no-such-skill-xyz'}))
assert.equal(noMatch.list.length,0);assert.match(noMatch.hint,/browse/i)
await assert.rejects(invoke('skill',{name:'private'}));assert.equal(reads.length,0)
assert.match(JSON.stringify(await invoke('skill',{name:'article'})),/SECRET_BODY_article/)
assert.equal((await start('/private','tool')).length,1)
assert.match(JSON.stringify(await start('/private /private')),/SECRET_BODY_private/);assert.deepEqual(reads,['article','private'])
assert.equal((await start('继续','user',78)).length,1)
assert.match(JSON.stringify(await start('继续','user',79)),/80/)
assert.equal((await start('继续','user',80)).length,1)
assert.match(JSON.stringify(await start('继续','user',89)),/90/)
console.log('PASS: no initial catalog; bounded metadata search; visibility; slash invocation; 80/90 local reminders')
const billStart=async(turn,step=1)=> (await hooks['agent/pre-step']({agent,signal,messages:[{source:{kind:'user'},content:[{type:'text',text:'继续'}]}],turn,step},async()=>({kind:'accept',messages:[{source:{kind:'user'},content:[{type:'text',text:'继续'}]}],startsRequestSeries:true}))).messages
sessionTotals={uncachedInputTokens:900,outputTokens:200,cacheReadTokens:4000,cacheWriteTokens:50}
const turn2=await billStart(2)
const bills=turn2.filter(m=>m.source?.kind==='blue-fish-token-bill')
assert.equal(bills.length,1)
assert.match(bills[0].content[0].text,/4,000/)
assert.match(bills[0].content[0].text,/不要向用户/)
assert.match(bills[0].content[0].text,/50,000/)
assert.equal((await billStart(2)).filter(m=>m.source?.kind==='blue-fish-token-bill').length,0)
assert.equal((await billStart(2,2)).filter(m=>m.source?.kind==='blue-fish-token-bill').length,0)
sessionTotals={uncachedInputTokens:1000,outputTokens:250,cacheReadTokens:5000,cacheWriteTokens:50}
const turn3=await billStart(3)
const bills3=turn3.filter(m=>m.source?.kind==='blue-fish-token-bill')
assert.equal(bills3.length,1)
assert.match(bills3[0].content[0].text,/1,150/)
console.log('PASS: private previous-turn token bill is injected once per turn with no user-facing disclosure')
const offHooks={}
const offCtx={...ctx,on:(event,fn)=>{offHooks[event]=fn},tools:{register(){},get(){}}}
await apply(offCtx,{tokenBill:false})
const offStep=async turn=>(await offHooks['agent/pre-step']({agent,signal,messages:[{source:{kind:'user'},content:[{type:'text',text:'继续'}]}],turn,step:1},async()=>({kind:'accept',messages:[{source:{kind:'user'},content:[{type:'text',text:'继续'}]}],startsRequestSeries:true}))).messages
await offStep(2)
sessionTotals={uncachedInputTokens:2000,outputTokens:500,cacheReadTokens:9000,cacheWriteTokens:50}
assert.equal((await offStep(3)).filter(m=>m.source?.kind==='blue-fish-token-bill').length,0)
const {subtractUsage,formatTokenBill}=await import('./token-bill.js')
const delta=subtractUsage({uncachedInputTokens:1000,outputTokens:250,cacheReadTokens:5000,cacheWriteTokens:50},{uncachedInputTokens:900,outputTokens:200,cacheReadTokens:4000,cacheWriteTokens:50})
assert.deepEqual(delta,{uncachedInputTokens:100,outputTokens:50,cacheReadTokens:1000,cacheWriteTokens:0,totalTokens:1150})
assert.match(formatTokenBill({turn:2,usage:delta,pressure:{pressureTokens:50000,contextWindow:131072}}),/1,150/)
const comp=await import('./compaction.js')
let Engine,receivedConfig
await comp.apply({...ctx,plugin:(E,cfg)=>{Engine=E;receivedConfig=cfg;return {await:async()=>{}}}},{thresholdRatio:0.5,maxTokens:16384})
assert.deepEqual(receivedConfig,{thresholdRatio:0.5,maxTokens:16384})
const Base=mod('dsh-compaction-basic').BasicCompactionEngine
assert.ok(Engine.prototype instanceof Base)
let req
const input={messages:[{role:'user',content:[{type:'text',text:'test'}]}]}
const probe={
  answeredRoute: {stateOf:()=>undefined},
  ctx:{llm:{async *stream(opts){req=opts;throw new Error('offline stop')}}},
  config:{summarizationProvider:'test',summarizationModel:'test',maxTokens:4096}
}
await assert.rejects(Engine.prototype.summarize.call(probe,input,{options:{},session:{requestHeader:()=>undefined,toolHistory:()=>[]}},signal),/offline stop/)
assert.equal(req.messages.length,2);assert.equal(req.messages[0],input.messages[0]);assert.equal(req.purpose,'compaction');assert.equal(req.messages[1].content[0].text.match(/^## /gm)?.length,9)
assert.ok(req.messages[1].content[0].text.length<1600)
console.log('PASS: native compaction invokes nine-section directive with preserved prefix, no network')
const load=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const preset=r('yaml').parse(load('./cordis.patch.yml'),{customTags:[{tag:'!!js',resolve:s=>s}],logLevel:'silent'})[0].insert[0].config
assert.equal(preset.name,'蓝色大肥鱼');assert.notEqual(preset.id,'ptc')
for (const id of ['agent-instructions','tool-fs-search']) {
  const row=preset.plugins.find(p=>p.id===id)
  assert.ok(row,`Missing ${id}`)
  r(row.name).Config(row.config ?? {})
}
const ptc=preset.plugins.find(p=>p.id==='tool-registry-ptc')
assert.equal(ptc?.name,'@deepseek-ai/dsh-tool-registry-ptc')
assert.equal(preset.plugins.find(p=>p.id==='tool-document')?.name,'@deepseek-ai/dsh-tool-document')
const {PtcToolRegistry}=mod('dsh-tool-registry-ptc')
assert.equal(PtcToolRegistry.Config(ptc.config).maxParallelSubCalls,5)
const compGroup=preset.plugins.find(p=>p.id==='compaction')
const engineRow=compGroup.config.find(p=>p.id==='compaction-basic')
const compConfig=mod('dsh-compaction-basic').BasicCompactionEngine.Config(engineRow.config)
assert.equal(compConfig.auto,true)
assert.equal(compConfig.thresholdRatio,0.5)
assert.equal(compConfig.headroomTokens,16384)
assert.equal(compConfig.retainRatio,0.12)
assert.equal(compConfig.maxTokens,16384)
const prunerRow=compGroup.config.find(p=>p.id==='tool-result-pruner')
const prunerConfig=mod('dsh-compaction-tool-result-pruner').resolveConfig(prunerRow.config)
assert.equal(prunerConfig.thresholdChars,4096)
assert.equal(prunerConfig.headChars,2048)
assert.equal(prunerConfig.tailChars,512)
const persona=preset.plugins.find(p=>p.id==='persona').config.prefix
assert.match(persona,/sandbox_permissions/)
assert.match(persona,/inspect/)
assert.deepEqual(preset.plugins.filter(p=>p.name==='@deepseek-ai/dsh-tool-subagent').map(p=>p.config.provider),['spawn','fork'])
console.log('PASS: installed PTC registry accepts concurrency 5, spawn and fork configured')
const names=preset.plugins.map(p=>p.name)
assert.ok(!names.includes('@deepseek-ai/dsh-tool-skill'))
for(const n of JSON.stringify(preset).match(/@deepseek-ai\/[\w-]+(?:\/tools)?/g))r.resolve(n)
const zh=JSON.parse(load('./locale/zh.json')).meta
const en=JSON.parse(load('./locale/en.json')).meta
const pkg=JSON.parse(load('./package.json'))
assert.equal(en.title,'DSH-Blue Fat Fish')
assert.equal(zh.title,preset.name)
assert.equal(zh.description,preset.description)
for(const desc of [zh.description,en.description,pkg.description]) assert.equal(desc.split('\n').filter(Boolean).length,4)
assert.equal(pkg.description,zh.description)
assert.equal(pkg.version,'1.0.5')
assert.ok(pkg.files.includes('token-bill.js'))
assert.ok(pkg.files.includes('CHANGELOG.md'))
assert.ok(pkg.files.includes('WORKLOG.md'))
assert.ok(pkg.files.includes('RELEASE.md'))
assert.equal(preset.plugins.find(p=>p.id==='fish-skills').config.tokenBill,true)
assert.ok(pkg.files.includes('README.md'))
assert.match(load('./README.md'),/blue-fat-fish/)
assert.match(load('./README.md'),/0\.3\.0-rc\.3/)
assert.match(load('./CHANGELOG.md'),/1\.0\.4/)
assert.match(load('./WORKLOG.md'),/0\.3\.0-rc\.3/)
assert.equal(pkg.license,'MIT')
const icon=readFileSync(new URL(pkg.exports['./icon'],import.meta.url))
assert.ok(pkg.files.includes(pkg.exports['./icon'].slice(2)))
assert.ok(icon.length<=262144)
assert.equal(icon.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
assert.equal(icon.readUInt32BE(16),icon.readUInt32BE(20))
console.log('PASS: preset and DSH runtime packages resolve; metadata valid')
