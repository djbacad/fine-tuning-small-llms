import { useState, useEffect } from 'react'
import { ArrowDownRight, ArrowUpRight, ChevronDown } from 'lucide-react'
import { fmt, modelName, pct } from './data'
import type { Report, Reports, Run, Method } from './data'
import { EpochAnalysis } from './EpochAnalysis'
import type { Studies } from './epochData'

type Count = {correct:number,total:number}
type Result = Count & {by_verb:Record<string,Count>, training:Run, macro:number}
type Study = {methods:Record<'lora'|'qlora',Result>}
const files = import.meta.glob('../../results/futures-*.json', { query:'?url', import:'default', eager:true }) as Record<string,string>

function FollowUp({d}:{d:Report}) {
  const [results, setResults] = useState<Result[]>([])
  const [failed,setFailed] = useState(false)
  const file = (key:string)=>files['../../results/futures-'+key+'.json']
  const current = Boolean(file(d.key) && file(d.key+'-small'))
  useEffect(()=>{
    if(!current && d.key!=='qwen') return
    const urls = (current ? [d.key+'-small',d.key] : ['small','main']).map(file)
    Promise.all(urls.map(url=>fetch(url).then(r=>r.json() as Promise<Study>)))
      .then(reports=>setResults(reports.flatMap(r=>[r.methods.lora,r.methods.qlora])))
      .catch(()=>setFailed(true))
  },[current,d.key])
  if(failed) return <p role="alert">Could not load the follow-up results.</p>
  if(!results.length) return null
  const verbs=Object.keys(results[0].by_verb)
  const ratio=(n:Count)=>pct(100*n.correct/n.total)
  return <section className="card table-card">
    <div className="section-head"><h2>How much training data helps?</h2>
      <span className="small">All {fmt(results[0].total)} withheld futures</span></div>
    <p className="small">{current ? modelName(d.key)+' · '+d.lexicon.length+' words.' :
      'Earlier study · Qwen3 1.7B with the original 46-word dictionary. These results are separate from the current benchmark.'}
      {' '}The larger dataset also gave the model more updates over four epochs.</p>
    <div className="scroll">
      <table>
        <thead><tr><th>Adapter</th><th>Pairs</th><th>Steps</th>
          {verbs.map(v=><th key={v}>{v} ({results[0].by_verb[v].total})</th>)}
          <th>All sentences</th><th>Verb average</th></tr></thead>
        <tbody>{results.map(r=><tr key={r.training.method+r.training.count}>
          <th><span className={'key '+r.training.method}/>{d.arms[r.training.method]}</th>
          <td>{fmt(r.training.count)}</td><td>{r.training.steps}</td>
          {verbs.map(v=><td key={v}>{ratio(r.by_verb[v])}</td>)}
          <td><strong>{ratio(r)}</strong></td><td>{pct(r.macro)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <p className="small">The verb average gives each verb equal weight. The verb “drink” accepts fewer nouns, so it has fewer test sentences.</p>
  </section>
}

function Change({first,second}:{first:number,second:number}) {
  const change = 100 * (second-first) / first
  const Icon=change>0?ArrowUpRight:ArrowDownRight
  return <span className="change"><Icon size={16}/> {Math.abs(change).toFixed(1)}% {change>0?'more':'less'}</span>
}

function Loss({runs}:{runs:Run[]}) {
  const [kind,change]=useState<'train_loss'|'validation_loss'>('validation_loss')
  const [active,select]=useState(runs[0].epochs-1)
  const max=Math.max(...runs.flatMap(r=>r.history.map(h=>h[kind]))) * 1.04
  const x = (n:number) => 64 + 480 * n / Math.max(1,runs[0].epochs-1)
  const y = (v:number) => 200-174*v/max
  return <section className="card loss">
    <div className="section-head"><h2>Loss by epoch</h2>
      <label className="select"><select aria-label="Loss type" value={kind}
        onChange={e=>change(e.target.value as typeof kind)}>
        <option value="validation_loss">Validation</option><option value="train_loss">Training</option>
      </select><ChevronDown size={16}/></label>
    </div>
    <svg viewBox="0 0 570 239" aria-label="Mean completion loss for each epoch">
      {[0,1,2,3,4].map(t=><g key={t}>
        <line x1="52" x2="557" y1={y(max*t/4)} y2={y(max*t/4)} stroke="#e1e7e4"/>
        <text x="0" y={y(max*t/4)+4}>{(max*t/4).toFixed(3)}</text>
      </g>)}
      <line x1={x(active)} x2={x(active)} y1="14" y2="205" stroke="#93aaa5" strokeDasharray="3 4"/>
      {runs.map((r,j)=><g key={r.method} stroke={j===0?'#16836c':'#705cc6'}>
        <polyline fill="none" strokeWidth="3" points={r.history.map((v,i)=>x(i)+','+y(v[kind])).join(' ')}/>
        {r.history.map((v,i)=><circle key={i} cx={x(i)} cy={y(v[kind])} r={i===active?5:3} fill="white" strokeWidth="2.5"/>)}
      </g>)}
      {runs[0].history.map((v,i)=><g key={i} onMouseEnter={()=>select(i)} onClick={()=>select(i)} style={{cursor:'pointer'}}>
        <text x={x(i)} y="227" textAnchor="middle">E{v.epoch}</text>
        <rect x={x(i)-42} y={0} width={84} height={239} fill="transparent"/>
      </g>)}
    </svg>
    <div className="legend">
      <select aria-label="Inspect epoch" value={active} onChange={e=>select(+e.target.value)}>
        {runs[0].history.map((v,i)=><option value={i} key={i}>Epoch {v.epoch}</option>)}
      </select>
      {runs.map((r,i)=><span key={r.method}><span className={'key '+r.method}/>{i?'QLoRA':'LoRA'} <code>{r.history[active][kind].toFixed(5)}</code></span>)}
    </div>
    <p className="small">Lower loss means the model assigned more probability to the reference tokens. Exact match is measured separately.</p>
  </section>
}

function TrainingCosts({reports}:{reports:Reports}) {
  return <details className="card details">
    <summary>Compare training costs across models</summary>
    <div className="scroll"><table>
      <thead><tr><th>Model</th><th>Adapter</th><th>Peak GPU memory</th>
        <th>Training time</th><th>Parameters trained</th><th>Adapter size</th></tr></thead>
      <tbody>{Object.values(reports).map(report=>Object.values(report.training).map(run=>
        <tr key={report.key+run.method}><th>{modelName(report.key)}</th>
          <td>{report.arms[run.method]}</td><td>{fmt(run.peak_mib)} MiB</td>
          <td>{fmt(run.training_seconds)} s</td><td>{fmt(run.trainable)}</td><td>{fmt(run.adapter_mib)} MiB</td>
        </tr>))}</tbody>
    </table></div>
    <p>Each model uses its own tokenizer. A training example can use a different number of tokens on each model.</p>
  </details>
}

export function Training({d,reports,picker,baseline,studies}:{
  d:Report,reports:Reports,picker:React.ReactNode,baseline:boolean,studies:Studies | null | undefined
}) {
  return <>
    <div className="title"><div><h1>{baseline?'Training comparison':'Epoch analysis'}</h1>
      <p>{baseline ? `Two adapters trained on ${fmt(d.train_size)} examples with ${d.training.lora.gpu.replace('NVIDIA GeForce ','')}.`
        : `One epoch is a pass through all ${fmt(d.train_size)} training sentences. Explore 12 passes with LoRA and QLoRA.`}</p>
    </div>{picker}</div>
    <nav className="training-views" aria-label="Training views">
      <a href="#training" aria-current={!baseline?'page':undefined}>Epoch analysis</a>
      <a href="#training/benchmark" aria-current={baseline?'page':undefined}>4-epoch benchmark</a>
    </nav>
    {baseline ? <BenchmarkTraining d={d} reports={reports}/> :
      studies ? <EpochAnalysis studies={studies} model={d.key}/> :
      studies===null ? <p role="alert">Couldn’t load matching epoch reports. Rebuild the viewer with results/epochs.</p> :
      <p role="status">Loading checkpoint results…</p>}
  </>
}

function BenchmarkTraining({d,reports}:{d:Report,reports:Reports}) {
  const a=d.training.lora,b=d.training.qlora
  const runs=[a,b]
  const [arm,setArm]=useState<Method>('rag')
  return <>
    <div className="stats">
      {([{title:'Peak GPU allocation',field:'peak_mib',unit:'MiB'},
        {title:'Training time',field:'training_seconds',unit:'s'},
        {title:'Adapter on disk',field:'adapter_mib',unit:'MiB'}] as const).map(({title,field,unit})=>
        <section className="card stat" key={field}>
          <div className="section-head"><h3>{title}</h3>{a[field]!==b[field]?<Change first={a[field]} second={b[field]}/>:<span className="change">Same size</span>}</div>
          {runs.map((r,i)=><div className="stat-row" key={r.method}>
            <span><span className={'key '+r.method}/>{i?'QLoRA':'LoRA'}</span><b>{fmt(r[field])} <small>{unit}</small></b>
          </div>)}
        </section>)}
    </div>
    <div className="training-grid"><Loss runs={runs}/>
      <section className="card settings"><h2>Experiment settings</h2>
        <dl>{[
          ['LoRA base weights','BF16'],['QLoRA base weights',b.four_bit_layers+' layers at 4-bit'],
          ['Trainable parameters',fmt(a.trainable)],['Rank / alpha',a.rank+' / '+(a.rank*2)],
          ['Effective batch',a.batch+' × '+a.accumulate+' = '+(a.batch*a.accumulate)],
          ['Optimiser','AdamW · cosine decay'],['Learning rate',a.lr],['Epochs / steps',a.epochs+' / '+a.steps],
          ['Training / validation',fmt(a.count)+' / '+d.validation_size],['Random seed',a.seed],
        ].map(([label,v])=><div key={label}><dt>{label}</dt><dd>{v}</dd></div>)}</dl>
      </section>
    </div>
    <p className="small">Peak memory uses PyTorch’s allocated bytes across loading, training and validation. Time excludes model loading, validation and saving. Changes compare QLoRA with LoRA.</p>
    <TrainingCosts reports={reports}/>
    <FollowUp key={d.key} d={d}/>
    <section className="card details">
      <div className="section-head"><h2>First prompt and response</h2>
        <label className="select"><select aria-label="Prompt method" value={arm} onChange={e=>setArm(e.target.value as Method)}>
          {Object.entries(d.arms).map(([m,name])=><option key={m} value={m}>{name}</option>)}
        </select><ChevronDown size={16}/></label>
      </div>
      <p className="small">The prompt ends where {modelName(d.key)} starts writing. Switch methods to see how its answer changes.</p>
      <pre key={d.key+arm} tabIndex={0} aria-label="Model prompt">{d.prompt_examples[arm]}</pre>
      <div className="prompt-reply">
        <div><small>{d.arms[arm]} response</small><code>{d.cases[0].outputs[arm] || 'Empty output'}</code></div>
        <div><small>Correct translation</small><code>{d.cases[0].target}</code></div>
      </div>
      <div className="tags">{Object.entries(d.versions).map(([k,v])=><code key={k}>{k} {v}</code>)}</div>
    </section>
  </>
}
