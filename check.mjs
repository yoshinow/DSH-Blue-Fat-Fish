import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createRequire} from 'node:module'
import {existsSync,mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {tmpdir} from 'node:os'
import {Readable} from 'node:stream'
import {fileURLToPath} from 'node:url'
// Plain `npm test` runs under the system Node, which cannot read DSH's app.asar modules.
// Re-exec inside the installed DSH runtime when it is available on this machine.
if (!process.versions.electron && (!process.env.DSH_INSTALL_DIR || process.env.DSH_INSTALL_DIR.includes('app.asar'))) {
  const executable=process.env.DSH_NODE_EXECUTABLE || join(process.env.LOCALAPPDATA ?? '', 'Programs', 'DeepSeek Harness', 'DeepSeek Harness.exe')
  if (existsSync(executable)) {
    const env={...process.env,ELECTRON_RUN_AS_NODE:'1'}
    if (!env.DSH_INSTALL_DIR) env.DSH_INSTALL_DIR=join(dirname(executable),'resources','app.asar','dsh','node_modules','@deepseek-ai','dsh')
    const child=spawnSync(executable,[fileURLToPath(import.meta.url)],{stdio:'inherit',env})
    if (child.error) throw child.error
    process.exit(child.status ?? 1)
  }
}
const dshInstallDir=process.env.DSH_INSTALL_DIR
const r=createRequire(join(dshInstallDir||process.cwd(),'package.json'))
const mod=n=>r('@deepseek-ai/'+n)
const testSettingsDir=mkdtempSync(join(tmpdir(),'dsh-blue-fat-fish-test-'))
const testSettingsFile=join(testSettingsDir,'settings.json')
process.env.DSH_BLUE_FAT_FISH_SETTINGS=testSettingsFile
process.once('exit',()=>rmSync(testSettingsDir,{recursive:true,force:true}))
const fixture=(name,description,visible=true)=>({name,description,provider:'fixture',invocation:{modelInvocable:visible,userInvocable:true},content:'SECRET_BODY_'+name})
const items=[fixture('office-xlsx','电子表格'),fixture('article','写作'),fixture('download-resources','下载资源'),fixture('private','表格',false),...Array.from({length:40},(_,i)=>fixture('sheet-'+i,'表格'))]
const hooks={},tools={},reads=[]
let sessionTotals={uncachedInputTokens:0,outputTokens:0,cacheReadTokens:0,cacheWriteTokens:0}
const ctx={loader:{import:async id=>r(id)},workingDirectory:{ensure:async()=>process.cwd()},skills:{list:async()=>items.map(({content,...rest})=>rest),get:async n=>{reads.push(n);return items.find(s=>s.name===n)}},tools:{register:t=>{tools[t.name]=t},get:n=>tools[n]},on:(event,fn)=>{hooks[event]=fn},get:name=>name==='sessionProjections'?{getProjections:()=>({values:{tokenUsage:{...sessionTotals}}})}:name==='tokenMeter'?{contextPressure:()=>({pressureTokens:50000,contextWindow:131072})}:undefined}
// The desktop Host imports plugins without the shell tool's DSH_INSTALL_DIR.
delete process.env.DSH_INSTALL_DIR
const {apply,Config,downloadModeGuidance,normalizeDownloadMode,readSavedDownloadMode,writeSavedDownloadMode}=await import('./index.js')
assert.equal(Config({}).downloadMode,'direct-first')
assert.equal(Config({downloadMode:'speed-first'}).downloadMode,'speed-first')
assert.throws(()=>Config({downloadMode:'invalid'}))
const Z=mod('schemastery')
const roundTrip=new Z(Config.toJSON())
assert.deepEqual(roundTrip({}),{tokenBill:true,stepReminder:true,downloadMode:'direct-first',clientHostOnly:false})
assert.equal(Config({stepReminder:false}).stepReminder,false)
assert.throws(()=>Config({stepReminder:'false'}))
assert.equal(roundTrip({downloadMode:'speed-first'}).downloadMode,'speed-first')
assert.throws(()=>roundTrip({downloadMode:'invalid'}))
assert.equal(typeof Config.meta,'object')
assert.notEqual(Config.meta,null)
assert.equal(Config.type,'object')
assert.equal(typeof Config.dict?.tokenBill?.meta,'object')
assert.notEqual(Config.dict?.tokenBill?.meta,null)
assert.equal(typeof Config.dict?.downloadMode?.meta,'object')
assert.notEqual(Config.dict?.downloadMode?.meta,null)
assert.ok(Array.isArray(Config.dict?.downloadMode?.list) && Config.dict.downloadMode.list.every(item=>typeof item?.meta==='object' && item.meta!==null))
assert.equal(typeof Config.dict?.clientHostOnly?.meta,'object')
assert.notEqual(Config.dict?.clientHostOnly?.meta,null)
assert.match(downloadModeGuidance('direct-first'),/直连优先/)
assert.match(downloadModeGuidance('speed-first'),/速度优先/)
assert.equal(normalizeDownloadMode('speed-first'),'speed-first')
assert.equal(normalizeDownloadMode('invalid'),'direct-first')
assert.equal(readSavedDownloadMode(),undefined)
assert.throws(()=>writeSavedDownloadMode('invalid'))
writeSavedDownloadMode('speed-first')
assert.equal(readSavedDownloadMode(),'speed-first')
rmSync(testSettingsFile,{force:true})
console.log('PASS: plugin settings expose validated direct-first and speed-first defaults')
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
const downloadSkillText=JSON.stringify(await invoke('skill',{name:'download-resources'}))
assert.match(downloadSkillText,/默认下载策略：直连优先/)
assert.match(downloadSkillText,/SECRET_BODY_download-resources/)
assert.match(JSON.stringify(await invoke('skill_search',{query:'下载 资源'})),/download-resources/)
assert.match(JSON.stringify(await start('/download-resources')),/默认下载策略：直连优先/)
const speedHooks={}
const speedTools={};const speedCtx={...ctx,tools:{register:t=>{speedTools[t.name]=t},get:n=>speedTools[n]},on:(event,fn)=>{speedHooks[event]=fn}}
await apply(speedCtx,{downloadMode:'speed-first'})
assert.match(JSON.stringify(await speedTools.skill.execute({name:'download-resources'},{agent,signal})),/默认下载策略：速度优先/)
const speedMessages=[{source:{kind:'user'},content:[{type:'text',text:'/download-resources'}]}]
assert.match(JSON.stringify((await speedHooks['agent/pre-step']({agent,signal,messages:speedMessages,turn:1,step:1},async()=>({kind:'accept',messages:speedMessages,startsRequestSeries:true}))).messages),/默认下载策略：速度优先/)
// A choice saved from the settings page overrides the YAML default and reaches both skill paths.
const readsBeforeSaved=reads.length
writeSavedDownloadMode('speed-first')
const savedHooks={},savedTools={}
const savedCtx={...ctx,tools:{register:t=>{savedTools[t.name]=t},get:n=>savedTools[n]},on:(event,fn)=>{savedHooks[event]=fn}}
await apply(savedCtx,{downloadMode:'direct-first'})
assert.match(JSON.stringify(await savedTools.skill.execute({name:'download-resources'},{agent,signal})),/默认下载策略：速度优先/)
assert.match(JSON.stringify((await savedHooks['agent/pre-step']({agent,signal,messages:speedMessages,turn:1,step:1},async()=>({kind:'accept',messages:speedMessages,startsRequestSeries:true}))).messages),/默认下载策略：速度优先/)
rmSync(testSettingsFile,{force:true})
reads.length=readsBeforeSaved
console.log('PASS: saved download preference overrides YAML default and reaches skill tool and slash invocation')
let routeHandler,preStep
const routeCtx={...ctx,inject(names,callback){if(names.includes('webServer'))callback({effect:fn=>fn(),webServer:{register(route){routeHandler=route.handler;return()=>{}}}})},tools:{register(){},get(){}},on:(event,fn)=>{if(event==='agent/pre-step')preStep=fn}}
await apply(routeCtx,{downloadMode:'direct-first'})
assert.equal(typeof routeHandler,'function')
const callRoute=async(method,body)=>{
  const req=Readable.from(body===undefined?[]:[JSON.stringify(body)])
  req.method=method
  const out={}
  const res={writeHead(status,headers){out.status=status;out.headers=headers},end(text){out.body=JSON.parse(text)}}
  await routeHandler(req,res)
  return out
}
const routeGet=await callRoute('GET')
assert.equal(routeGet.status,200)
assert.equal(routeGet.body.downloadMode,'direct-first')
assert.equal(routeGet.body.saved,false)
assert.equal(routeGet.body.tokenBill,true)
assert.equal(routeGet.body.stepReminder,true)
const routePost=await callRoute('POST',{downloadMode:'speed-first'})
assert.equal(routePost.status,200)
assert.equal(routePost.body.downloadMode,'speed-first')
assert.equal(readSavedDownloadMode(),'speed-first')
assert.equal((await callRoute('GET')).body.downloadMode,'speed-first')
assert.equal((await callRoute('POST',{downloadMode:'invalid'})).status,400)
assert.equal((await callRoute('DELETE')).status,405)
const reminderAgent={session:{seq:0,eventAt:()=>({type:'step/start'})}}
async function reminders(step,turn=1){
  reminderAgent.session.seq=step-1
  const messages=[{source:{kind:'user'},content:[{type:'text',text:'继续'}]}]
  const result=await preStep({agent:reminderAgent,signal,messages,turn,step:1},async()=>({kind:'enter',messages}))
  return result.messages.slice(1).map(m=>m.source.kind)
}
assert.deepEqual(await reminders(79),[])
assert.equal((await callRoute('POST',{stepReminder:false})).body.stepReminder,false)
sessionTotals.outputTokens=10
assert.deepEqual(await reminders(80,2),['blue-fish-token-bill'])
assert.deepEqual(await reminders(81,2),[])
assert.equal((await callRoute('POST',{tokenBill:false})).body.stepReminder,false)
sessionTotals.outputTokens=30
assert.deepEqual(await reminders(89,3),[])
assert.deepEqual(await reminders(90,3),[])
assert.equal((await callRoute('POST',{stepReminder:true})).body.tokenBill,false)
assert.deepEqual(await reminders(90,3),['blue-fish-budget'])
assert.deepEqual(await reminders(91,3),[])
assert.equal((await callRoute('POST',{tokenBill:true})).body.downloadMode,'speed-first')
sessionTotals.outputTokens=50
assert.deepEqual(await reminders(92,4),[])
sessionTotals.outputTokens=55
assert.deepEqual(await reminders(93,5),['blue-fish-token-bill'])
sessionTotals.outputTokens=0
await callRoute('POST',{stepReminder:false,tokenBill:false})
await callRoute('POST',{downloadMode:'direct-first'})
for (const body of [{tokenBill:'false'},{stepReminder:0},{tokenBill:true,stepReminder:null},{},[],{extra:true}]) {
  assert.equal((await callRoute('POST',body)).status,400)
}
await apply(routeCtx)
const restored=(await callRoute('GET')).body
assert.deepEqual([restored.downloadMode,restored.tokenBill,restored.stepReminder],['direct-first',false,false])
assert.deepEqual(await reminders(80),[])
console.log('PASS: independent live toggles, no retroactive bills, invalid input rejected, preferences survive reload')
rmSync(testSettingsFile,{force:true})
await apply(routeCtx,{stepReminder:false,tokenBill:false})
assert.deepEqual(await reminders(80),[])
assert.equal((await callRoute('GET')).body.tokenBill,false)
await apply(routeCtx)
console.log('PASS: settings route reads, validates, saves and reports the selected download mode')
const hostOnlyTools={}
await apply({...routeCtx,tools:{register:tool=>{hostOnlyTools[tool.name]=tool},get:()=>undefined},inject(){throw new Error('client host row must not inject services')}},{clientHostOnly:true})
assert.deepEqual(Object.keys(hostOnlyTools),[])
console.log('PASS: client host scan row registers no tools or routes')
assert.equal((await start('/private','tool')).length,1)
assert.match(JSON.stringify(await start('/private /private')),/SECRET_BODY_private/);assert.deepEqual(reads,['article','download-resources','download-resources','download-resources','download-resources','private'])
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
const input={inputTokens:12,messages:[{role:'user',content:[{type:'text',text:'test'}]}]}
const probe={
  answeredRoute: {stateOf:()=>undefined},
  ctx:{llm:{async resolveModelInfo(provider,model,abort){
    assert.equal(this,probe.ctx.llm);assert.deepEqual([provider,model,abort],['test','test',signal])
    return {context:{contextWindow:131072}}
  },async *stream(opts){req=opts;throw new Error('offline stop')}}},
  config:{summarizationProvider:'test',summarizationModel:'test',maxTokens:4096,minSummaryTokens:2048}
}
await assert.rejects(Engine.prototype.summarize.call(probe,input,{options:{},session:{requestHeader:()=>undefined,toolHistory:()=>[]}},signal),/offline stop/)
assert.equal(req.messages.length,2);assert.equal(req.messages[0],input.messages[0]);assert.equal(req.purpose,'compaction');assert.equal(req.messages[1].content[0].text.match(/^## /gm)?.length,9)
assert.ok(req.messages[1].content[0].text.length<1600)
console.log('PASS: native compaction invokes nine-section directive with preserved prefix, no network')
const load=p=>readFileSync(new URL(p,import.meta.url),'utf8')
const patchRows=r('yaml').parse(load('./cordis.patch.yml'),{customTags:[{tag:'!!js',resolve:s=>s}],logLevel:'silent'})[0].insert
const clientHostRow=patchRows.find(row=>row.id==='blue-fat-fish-client-host')
assert.equal(clientHostRow?.name,'dsh-blue-fat-fish')
assert.equal(clientHostRow?.config.clientHostOnly,true)
const preset=patchRows.find(row=>row.name==='@deepseek-ai/dsh-agent-preset').config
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
assert.equal(compConfig.retainTail,true)
assert.equal(compConfig.minSummaryTokens,4096)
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
assert.equal(pkg.version,'1.0.7')
assert.equal(pkg.engines.dsh,'^0.4.0-rc.2')
assert.ok(pkg.files.includes('token-bill.js'))
assert.ok(pkg.files.includes('client.js'))
assert.equal(pkg.exports['./client'],'./client.js')
assert.equal(pkg.exports['./assets/icon.png'],'./icon.png')
assert.equal(pkg.dsh.client.platform,'web')
assert.equal(pkg.dsh.client.immediately,true)
assert.ok(pkg.files.includes('docs/releases/CHANGELOG.md'))
assert.ok(!pkg.files.includes('docs/WORKLOG.md'))
assert.ok(!pkg.files.includes('docs/RELEASE.md'))
assert.equal(preset.plugins.find(p=>p.id==='fish-skills').config.tokenBill,true)
assert.ok(pkg.files.includes('README.md'))
assert.ok(pkg.files.some(file=>file==='skills/**/*.md' || file==='skills/**' || file==='skills/*' || file==='skills'))
const clientSource=load('./client.js')
let clientDefinition
new Function('window',clientSource)({__ModuleLoader__:{load(definition){clientDefinition=definition}}})
assert.equal(clientDefinition.id,'dsh-blue-fat-fish')
let cursor=0,loadEffect
const uiState=[]
const fakeReact={createElement:(type,props,...children)=>({type,props,children}),useState(value){
  const i=cursor++;if(!(i in uiState))uiState[i]=value
  return [uiState[i],next=>{uiState[i]=next}]
},useCallback:fn=>fn,useEffect:fn=>{loadEffect=fn}}
const clientModule=clientDefinition.factory(name=>name==='react'?fakeReact:{})
let sectionRegistration
let iconRegistration
let dictionary
clientModule.apply({effect:fn=>fn(),locale:{register(ns,dict){dictionary=dict;return()=>{}}},slots:{inject(name,callback){if(name==='settings.section'||name==='settings.section.icon')callback()},register(definition,component){if(definition.name==='settings.section')sectionRegistration={...definition,component};else iconRegistration={...definition,component};return()=>{}}}})
assert.equal(sectionRegistration.name,'settings.section')
assert.equal(sectionRegistration.id,'blue-fat-fish')
assert.equal(sectionRegistration.label(),'蓝色大肥鱼')
assert.equal(typeof sectionRegistration.component,'function')
assert.equal(iconRegistration.name,'settings.section.icon')
assert.equal(iconRegistration.id,'blue-fat-fish')
const iconImage=iconRegistration.component({size:20})
assert.equal(iconImage.type,'img')
assert.equal(iconImage.props.src,'/plugins/dsh-blue-fat-fish/assets/icon.png')
assert.equal(iconImage.props.width,20)
const originalFetch=globalThis.fetch
try {
  globalThis.fetch=async (url,options)=>{
    assert.equal(url,'/dsh-blue-fat-fish/settings')
    const response=await callRoute(options.method??'GET',options.body?JSON.parse(options.body):undefined)
    return {ok:response.status===200,json:async()=>response.body}
  }
  function render(){cursor=0;return sectionRegistration.component({t:key=>dictionary.zh[key]})}
  function switches(node){
    if(node?.props?.role==='switch')return [node]
    return (node?.children??[]).flat().flatMap(switches)
  }
  function visibleText(node){
    return typeof node==='string'?node:(node?.children??[]).flat().map(visibleText).join(' ')
  }
  render();loadEffect();await new Promise(resolve=>setImmediate(resolve))
  assert.match(JSON.stringify(render()),/测试功能：每轮账单都会发给AI，然而并不知道AI会干什么！/)
  const buttons=()=>switches(render())
  assert.deepEqual(buttons().map(b=>b.props['aria-checked']),[true,true])
  for(const button of buttons())assert.match(visibleText(button),/已开启/)
  for(const index of [0,1]){
    buttons()[index].props.onClick();await new Promise(resolve=>setImmediate(resolve))
    assert.equal(buttons()[index].props['aria-checked'],false)
    assert.match(visibleText(buttons()[index]),/已关闭/)
    if(index===0)assert.match(visibleText(buttons()[1]),/已开启/)
    assert.equal((await callRoute('GET')).body[['tokenBill','stepReminder'][index]],false)
  }
  console.log('PASS: settings page renders two switches and persists each through the Host route')
} finally {globalThis.fetch=originalFetch}
console.log('PASS: client registers the blue-fat-fish settings section and plugin-image nav icon, with packaged exports')
const patch=load('./cordis.patch.yml')
assert.match(patch,/customSkillDirs:\s*!!js/)
assert.match(patch,/resolve\('dsh-blue-fat-fish'\)/)
assert.match(patch,/resolve\('@deepseek-ai\/dsh-agent-preset\/package\.json'\)/)
assert.match(patch,/path\.join\(path\.dirname\(/)
assert.match(patch,/'skills'/)
assert.match(patch,/resolve\('dsh-blue-fat-fish'\)/)
const downloadSkill=load('./skills/download-resources/SKILL.md')
assert.match(downloadSkill,/速度优先/)
assert.match(downloadSkill,/直连优先/)
assert.match(downloadSkill,/skill_search/)
assert.match(downloadSkill,/真实.*测速/)
assert.match(downloadSkill,/mirror|镜像/i)
assert.match(downloadSkill,/proxy|代理/i)
assert.match(downloadSkill,/不要.*凭据|凭据.*不要/)
assert.match(load('./README.md'),/blue-fat-fish/)
assert.match(load('./docs/releases/CHANGELOG.md'),/1\.0\.4/)
assert.match(load('./docs/WORKLOG.md'),/下载择路边界/)
assert.match(load('./docs/RELEASE.md'),/Trusted Publishing/)
assert.match(load('./README.md'),/docs\/releases\/CHANGELOG\.md/)
assert.match(load('./docs/WORKLOG.md'),/0\.3\.0-rc\.3/)
assert.equal(pkg.license,'MIT')
const icon=readFileSync(new URL(pkg.exports['./icon'],import.meta.url))
assert.ok(pkg.files.includes(pkg.exports['./icon'].slice(2)))
assert.ok(icon.length<=262144)
assert.equal(icon.subarray(0,8).toString('hex'),'89504e470d0a1a0a')
assert.equal(icon.readUInt32BE(16),icon.readUInt32BE(20))
console.log('PASS: preset and DSH runtime packages resolve; metadata valid')
