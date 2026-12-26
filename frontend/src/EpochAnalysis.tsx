import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowRight, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, CircleX, Pause, Play, X } from 'lucide-react'
import { explanation, fmt, modelKeys, modelName, normalize, pct } from './data'
import type { Model } from './data'
import { adapters, validationChoice } from './epochData'
import type { Adapter, EpochStudy, Studies, StudyGroup, Trajectory } from './epochData'
import './epochs.css'

const names = { lora:'LoRA', qlora:'QLoRA' }
const colors = { lora:'#11765f', qlora:'#7053c5' }
const describe = {...explanation,
  novel:'These nouns never appeared in training. Neither adapter sees a dictionary in this experiment.',
  validation:'We set aside these 128 sentences with familiar patterns to track learning.'}
const duration = (s:number)=>s<60 ? fmt(s)+' s' : Math.floor(s/60)+'m '+Math.floor(s%60)+'s'
type GroupChoice = {group:StudyGroup, changeGroup:(group:StudyGroup)=>void}

function GroupMenu({study,group,changeGroup,label}:GroupChoice & {study:EpochStudy,label:string}) {
  return <label className="select">
    <select aria-label={label} value={group} onChange={e=>changeGroup(e.target.value as StudyGroup)}>
      {Object.entries(study.groups).map(([key,title])=><option key={key} value={key}>{title}</option>)}
    </select><ChevronDown size={16}/>
  </label>
}

type Line = {label:string,color:string,values:number[]}

// Keep ticks and targets in HTML so resizing the SVG never distorts their text.
function Curves({epochs,lines,active,select,label,loss=false}:{
  epochs:number[],lines:Line[],active:number,select:(epoch:number)=>void,label:string,loss?:boolean
}) {
  const values = lines.flatMap(line=>line.values)
  const low = loss ? Math.floor(Math.log10(Math.max(0.00001,Math.min(...values)))) : 0
  const high = loss ? Math.max(low+1,Math.ceil(Math.log10(Math.max(...values)))) : 100
  const ticks = loss ? Array.from({length:high-low+1},(_,i)=>10**(high-i)) : [100,75,50,25,0]
  const x = (n:number)=>2+96*(n-1)/(epochs[epochs.length-1]-1)
  const y = (v:number)=>100*(high-(loss?Math.log10(Math.max(0.00001,v)):v))/(high-low)
  const display = (v:number)=>loss ? v.toFixed(5) : pct(v)
  const index = epochs.indexOf(active)
  return <>
    <div className="curve-values" aria-live="polite">
      {lines.map(line=><span key={line.label}><i style={{background:line.color}}/>{line.label}
        <b>{display(line.values[index])}</b></span>)}
    </div>
    <div className={'curve'+(loss?' log-curve':'')} role="group" aria-label={label}>
      {ticks.map(v=><div className="curve-grid" key={v} style={{top:y(v)+'%'}}>
        <span>{loss?String(+v.toFixed(5)):pct(v)}</span>
      </div>)}
      <div className="curve-guide" style={{left:x(active)+'%'}}/>
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {lines.map((line,i)=><polyline key={line.label} stroke={line.color} fill="none"
          strokeDasharray={i?'6 4':undefined} strokeWidth={2.5} vectorEffect="non-scaling-stroke"
          points={line.values.map((v,j)=>x(epochs[j])+','+y(v)).join(' ')}/>)}
      </svg>
      {epochs.map((epoch,i)=>{
        const left = i ? (x(epochs[i-1])+x(epoch))/2 : -2
        const right = i===epochs.length-1 ? 102 : (x(epoch)+x(epochs[i+1]))/2
        const title = 'Epoch '+epoch+' · '+lines.map(line=>line.label+' '+display(line.values[i])).join(' · ')
        return <button key={epoch} type="button" className="curve-hit" title={title}
          style={{left:left+'%',width:(right-left)+'%'}} aria-label={title} aria-pressed={epoch===active}
          onClick={()=>select(epoch)}>
          <span className={lines[0].values[i]===lines[1].values[i]?'tied':undefined}
            style={{left:((x(epoch)-left)*100/(right-left))+'%'}}>
            {lines.map(line=><i key={line.label} style={{top:y(line.values[i])+'%',color:line.color}}/>)}
            <b>{epoch}</b>
          </span>
        </button>
      })}
    </div>
  </>
}

function Sentence({study,group,epochIndex,caseIndex,choose}:{
  study:EpochStudy,group:StudyGroup,epochIndex:number,caseIndex:number,choose:(index:number)=>void
}) {
  const indices = study.cases.flatMap((c,i)=>c.group===group ? [i] : [])
  const i = indices[caseIndex]
  const row = study.cases[i]
  // Find a case where at least one adapter learned or lost a correct translation.
  const changes = indices.flatMap((idx,j)=>adapters.some(method=>{
    const matches = study.runs[method].checkpoints.map(c=>normalize(c.outputs[idx])===normalize(study.cases[idx].target))
    return matches.some(match=>match!==matches[0])
  }) ? [j] : [])
  const nextChange = changes.find(j=>j>caseIndex) ?? changes[0]
  return <section className="card sample epoch-sample" aria-label="Translation at checkpoint">
    <div className="case-nav">
      <span>Sentence {caseIndex+1} / {indices.length}</span>
      <div>{[-1,1].map(delta=><button type="button" key={delta}
        aria-label={delta===1?'Next training example':'Previous training example'}
        onClick={()=>choose((caseIndex+delta+indices.length)%indices.length)}>
        {delta===1?<ChevronRight size={17}/>:<ChevronLeft size={17}/>}
      </button>)}</div>
    </div>
    <div className="eyebrow">English</div>
    <h2>{row.english}</h2>
    <ArrowDown className="arrow" size={18}/>
    <div className="eyebrow">Velari reference</div>
    <h2 className="target">{row.target}</h2>
    <div className="epoch-answers" aria-live="polite">
      <div className="eyebrow">Model answers · Epoch {study.epochs[epochIndex]}</div>
      {adapters.map(method=>{
        const output = study.runs[method].checkpoints[epochIndex].outputs[i]
        const match = normalize(output)===normalize(row.target)
        return <div key={method} className="snapshot-answer"><span>{names[method]}</span>
          <code>{output || 'Empty output'}</code>
          {match ? <CircleCheck size={17} className="good" aria-label="Match"/> :
            <CircleX size={17} className="bad" aria-label="Mismatch"/>}
        </div>
      })}
    </div>
    {nextChange!==undefined && nextChange!==caseIndex &&
      <button type="button" className="next-change" onClick={()=>choose(nextChange)}
        title="Find a sentence that switches between correct and incorrect across checkpoints">
        Next sentence with a change <ArrowRight size={14}/>
      </button>}
  </section>
}

type Review = {key:Model,method:Adapter,kind:'fixed'|'missed',indices:number[]}

function compareAnswers(study:EpochStudy,method:Adapter,group:StudyGroup) {
  const snapshots = study.runs[method].checkpoints
  const before = snapshots.find(c=>c.epoch===4)!
  const after = snapshots.find(c=>c.epoch===12)!
  const fixed:number[] = [], missed:number[] = []
  let count = 0
  study.cases.forEach((row,i)=>{
    if(row.group!==group) return
    count++
    const target = normalize(row.target)
    const wasRight = normalize(before.outputs[i])===target
    const nowRight = normalize(after.outputs[i])===target
    if(!wasRight && nowRight) fixed.push(i)
    if(wasRight && !nowRight) missed.push(i)
  })
  return {fixed,missed,delta:100*(fixed.length-missed.length)/count}
}

function ChangedAnswers({review,study,close}:{review:Review,study:EpochStudy,close:()=>void}) {
  const [index,show] = useState(0)
  const root = useRef<HTMLDivElement>(null)
  const {indices,method,kind} = review
  const i = indices[index]
  const row = study.cases[i]
  useEffect(()=>{root.current?.scrollIntoView({block:'nearest'})},[])
  return <div ref={root} className="paired-answers" role="region" aria-label="Changed answers">
    <div className="case-nav">
      <strong>{modelName(study.key)} · {names[method]} · {kind==='fixed'?'Fixed':'New error'} {index+1} / {indices.length}</strong>
      <div>
        {indices.length>1 && <>
          <button type="button" aria-label="Previous changed answer" onClick={()=>show((index+indices.length-1)%indices.length)}><ChevronLeft size={16}/></button>
          <button type="button" aria-label="Next changed answer" onClick={()=>show((index+1)%indices.length)}><ChevronRight size={16}/></button>
        </>}
        <button type="button" aria-label="Close changed answers" onClick={close}><X size={15}/></button>
      </div>
    </div>
    <div aria-live="polite">
      <div><small>English</small><b>{row.english}</b></div>
      <div><small>Velari reference</small><code>{row.target}</code></div>
      {[4,12].map(epoch=>{
        const reply = study.runs[method].checkpoints.find(c=>c.epoch===epoch)!.outputs[i]
        const match = normalize(reply)===normalize(row.target)
        return <div key={epoch}><small>Epoch {epoch} · {match?'Correct':'Incorrect'}</small>
          <code className={match?'good':'bad'}>{reply || 'Empty output'}</code></div>
      })}
    </div>
  </div>
}

function Comparison({studies,model,group,changeGroup}:GroupChoice & {studies:Studies,model:Model}) {
  const study = studies[model]
  const [review,setReview] = useState<Review | null>(null)
  return <section className="card table-card epoch-comparison">
    <div className="section-head">
      <h2>Did eight more epochs help?</h2>
      <GroupMenu study={study} group={group} changeGroup={changeGroup} label="Compare test group"/>
    </div>
    <p className="small">Each row compares two checkpoints from the same 12-epoch run. The four-epoch benchmark reduces the learning rate faster.</p>
    <div className="scroll"><table>
      <thead><tr><th>Model</th><th>Adapter</th><th>Epoch 4</th><th>Epoch 12</th>
        <th>Change</th><th>What changed?</th><th>Best observed</th><th>Extra training</th></tr></thead>
      <tbody>{modelKeys.map(key=>adapters.map(method=>{
        const run = studies[key].runs[method]
        const samples = run.checkpoints.map(c=>({epoch:c.epoch,value:c.scores[group].exact}))
        const best = samples.reduce((a,b)=>a.value>=b.value?a:b)
        const start = samples.find(c=>c.epoch===4)!.value
        const end = samples[samples.length-1].value
        const changes = compareAnswers(studies[key],method,group)
        const {delta} = changes
        return <tr key={key+method} className={model===key?'current-model':''}>
          <th>{modelName(key)}<small><span className={'key '+method}/>{names[method]}</small></th>
          <td><span className={'key '+method}/>{names[method]}</td>
          <td>{pct(start)}</td><td>{pct(end)}</td>
          <td className={delta>0?'good':delta<0?'bad':''}>{delta>0?'+':''}{fmt(delta)} pts</td>
          <td className="pair-links">
            {(['fixed','missed'] as const).map(kind=>{
              const indices = changes[kind]
              const title = indices.length+(kind==='fixed'?' fixed':indices.length===1?' new error':' new errors')
              const open = review?.key===key && review.method===method && review.kind===kind
              return indices.length ? <button type="button" key={kind} aria-expanded={open}
                aria-label={modelName(key)+' '+names[method]+' '+title}
                onClick={()=>setReview(open?null:{key,method,kind,indices})}>{title}</button> :
                <span key={kind}>{title}</span>
            })}
          </td>
          <td><b>{pct(best.value)}</b> · E{best.epoch}</td>
          <td>{duration(run.history[11].training_seconds-run.history[3].training_seconds)}</td>
        </tr>
      }))}</tbody>
    </table></div>
    {review && <ChangedAnswers key={review.key+review.method+review.kind} study={studies[review.key]}
      review={review} close={()=>setReview(null)}/>}
    <p className="small">Select a count to see which answers became correct or incorrect. Best observed shows the highest exact match in this group, with ties going to the earliest saved epoch. Use validation data to choose a checkpoint.</p>
  </section>
}

function RunHistory({run,group,title}:{run:Trajectory,group:StudyGroup,title:string}) {
  return <details className="card details epoch-history">
    <summary>All 12 epochs · {names[run.method]}</summary>
    <p>Exact match is measured only at the seven saved checkpoints. Time counts cumulative training, excluding setup, validation and saving.</p>
    <div className="scroll"><table>
      <thead><tr><th>Epoch</th><th>Updates</th><th>Last learning rate</th><th>Train loss</th>
        <th>Validation loss</th><th>{title}</th><th>Time</th></tr></thead>
      <tbody>{run.history.map(row=>{
        const checkpoint = run.checkpoints.find(c=>c.epoch===row.epoch)
        return <tr key={row.epoch}><th>{row.epoch}</th>
          <td>{row.steps}</td><td>{row.learning_rate.toExponential(3)}</td>
          <td>{row.train_loss.toFixed(5)}</td><td>{row.validation_loss.toFixed(5)}</td>
          <td>{checkpoint ? pct(checkpoint.scores[group].exact) : '—'}</td>
          <td>{fmt(row.training_seconds)} s</td></tr>
      })}</tbody>
    </table></div>
  </details>
}

function Learning({study,group,inspect}:{study:EpochStudy,group:StudyGroup,inspect:(n:number)=>void}) {
  const [method,choose] = useState<Adapter>('lora')
  const [epoch,select] = useState(12)
  const run = study.runs[method]
  const history = run.history
  const choice = validationChoice(run)
  const lowest = history[choice.epoch-1]
  const overall = history.reduce((a,b)=>a.validation_loss<=b.validation_loss ? a : b)
  // Flag the first two consecutive increases with simultaneous training-loss decreases.
  const diverges = (i:number)=>history[i].train_loss<history[i-1].train_loss &&
    history[i].validation_loss>history[i-1].validation_loss
  const signal = history.findIndex((_,i)=>i>=2 && diverges(i-1) && diverges(i))
  return <>
    <div className="epoch-grid">
      <section className="card epoch-chart">
        <div className="section-head"><h2>Training vs. validation loss</h2>
          <label className="select"><select aria-label="Loss adapter" value={method} onChange={e=>choose(e.target.value as Adapter)}>
            {adapters.map(m=><option key={m} value={m}>{names[m]}</option>)}
          </select><ChevronDown size={16}/></label>
        </div>
        <p className="small">Lower loss means the model gave more weight to the right answer. Validation uses sentences it didn’t train on. Each grid step is a tenfold change.</p>
        <Curves loss epochs={history.map(h=>h.epoch)} active={epoch} select={select} label="Loss by epoch"
          lines={[{label:'Training',color:'#486875',values:history.map(h=>h.train_loss)},
            {label:'Validation',color:colors[method],values:history.map(h=>h.validation_loss)}]}/>
        <div className="curve-caption">Epoch {epoch} · {fmt(history[epoch-1].steps)} updates · {duration(history[epoch-1].training_seconds)}</div>
      </section>
      <section className="card validation-note">
        <div className="eyebrow">Best saved checkpoint · {names[method]}</div>
        <h2>Epoch {choice.epoch}</h2>
        <p>Of the seven saved checkpoints, this one had the lowest loss on 128 validation sentences ({lowest.validation_loss.toFixed(5)}).
          {overall.validation_loss<lowest.validation_loss &&
            <> Epoch {overall.epoch} scored even lower ({overall.validation_loss.toFixed(5)}). We measured its loss without saving its weights.</>}</p>
        <h3>Signs of overfitting</h3>
        <p>{signal<0 ? 'No two consecutive epochs showed both falling training loss and rising validation loss.' :
          `From epoch ${signal-1} to ${signal+1}, training loss fell while validation loss rose twice in a row. This can signal overfitting. Small changes can also be noise.`}</p>
        <button type="button" className="text-link" onClick={()=>inspect(choice.epoch)}>
          Inspect epoch {choice.epoch} <ArrowUp size={15}/>
        </button>
      </section>
    </div>
    <RunHistory run={run} group={group} title={study.groups[group]}/>
  </>
}

export function EpochAnalysis({studies,model}:{studies:Studies,model:Model}) {
  const study = studies[model]
  const [group,selectGroup] = useState<StudyGroup>('future')
  const [epoch,setEpoch] = useState(4)
  const [caseIndex,setCase] = useState(0)
  const [playback,setPlayback] = useState<'idle'|'playing'|'paused'>('idle')
  const playing = playback==='playing'
  const chart = useRef<HTMLDivElement>(null)
  const epochIndex = study.epochs.indexOf(epoch)
  const last = epochIndex===study.epochs.length-1
  const record = study.runs.lora.history[epoch-1]

  function select(n:number) {
    setPlayback('idle')
    setEpoch(n)
  }
  function changeGroup(next:StudyGroup) {
    setPlayback('idle')
    selectGroup(next)
    setCase(0)
  }
  useEffect(()=>{
    if(!playing) return
    if(last) {setPlayback('idle');return}
    const timer = window.setTimeout(()=>setEpoch(study.epochs[epochIndex+1]),1900)
    return ()=>window.clearTimeout(timer)
  },[playing,study,epochIndex,last])

  return <div className="epoch-study">
    <div className="epoch-grid" ref={chart}>
      <section className="card epoch-chart">
        <div className="section-head"><h2>Exact match by epoch</h2>
          <GroupMenu study={study} group={group} changeGroup={changeGroup} label="Epoch test group"/>
        </div>
        <p className="small">{describe[group]}</p>
        <Curves epochs={study.epochs} active={epoch} select={select} label="Accuracy checkpoints"
          lines={adapters.map(m=>({label:names[m],color:colors[m],values:study.runs[m].checkpoints.map(c=>c.scores[group].exact)}))}/>
        <div className="checkpoint-controls">
          <button type="button" className="button" onClick={()=>{
            if(playback==='idle') setEpoch(study.epochs[0])
            setPlayback(playing?'paused':'playing')
          }}>{playing ? <Pause size={15}/> : <Play size={15}/>}
            {playing?'Pause':playback==='paused'?'Resume':'Play checkpoints'}</button>
          <span>Epoch {epoch} · {fmt(record.steps)} updates</span>
        </div>
      </section>
      <Sentence study={study} group={group} epochIndex={epochIndex} caseIndex={caseIndex} choose={setCase}/>
    </div>
    <Comparison key={model+group} studies={studies} model={model} group={group} changeGroup={changeGroup}/>
    <Learning study={study} group={group} inspect={n=>{
      select(n)
      chart.current?.scrollIntoView({block:'start'})
    }}/>
    <details className="card details"><summary>How the checkpoint study works</summary>
      <p>Exact match counts the percentage of whole translations that match the reference. We ignore case, extra spaces and final periods. Select an epoch on the chart to see the model’s actual answers. The next change button finds a sentence where either method switches between right and wrong.</p>
      <p>Each model started from its original weights. LoRA trained a small set of extra weights with a 16-bit base model. QLoRA used a 4-bit base. They used the same 1,024 sentences and seed, 64 updates per epoch and a learning rate scheduled over 12 epochs. The first epoch includes any initial kernel compilation.</p>
      <p>We saved adapters at epochs {study.epochs.join(', ')}. Each used the same short instruction and greedy decoding with BF16 base weights. We measured loss at every epoch and generated translations only at saved checkpoints. Lines connect measurements.</p>
      <p>Validation sentences cover familiar patterns. A checkpoint that does well on validation may struggle with new grammar. The 500 benchmark sentences are used for comparison only. The translator uses the same four-epoch adapters as the benchmark.</p>
    </details>
  </div>
}
