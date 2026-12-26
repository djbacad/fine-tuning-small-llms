import { ArrowDown, ArrowRight, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight,
  CircleCheck, CircleX, Gauge, Info, Layers, ListChecks } from 'lucide-react'
import { correct, descriptions, explanation, fmt, groups, methods, metricNotes, metrics, modelKeys, modelName, models, pct } from './data'
import type { Group, Method, Metric, Report, Reports, Trial } from './data'

type Props = {
  d:Report, group:Group, chooseGroup:(g:Group)=>void, row:Trial, list:Trial[], index:number,
  chooseCase:(n:number)=>void
}

function CaseNav({list,index,chooseCase}:Props) {
  return <div className="case-nav">
    <span>Case {String(index+1).padStart(3,'0')} / {list.length}</span>
    <div>{[-1,1].map(delta=><button aria-label={delta===1?'Next case':'Previous case'}
      key={delta} onClick={()=>chooseCase((index+delta+list.length)%list.length)}>
      {delta===1?<ChevronRight size={17}/>:<ChevronLeft size={17}/>}</button>)}</div>
  </div>
}

function Result({row,method}:{row:Trial,method:Method}) {
  return correct(row,method)?<CircleCheck className="good" size={18} aria-label="Match"/>:
    <CircleX className="bad" size={18} aria-label="Mismatch"/>
}

function Contours() {
  return <svg className="contours" viewBox="0 0 400 400" fill="none" aria-hidden="true">
    {Array.from({length:27},(_,i)=><path key={i} d={`M${165+i*7} -15 C${486+i*4} 133 ${103+i*8} 120 ${338+i*3} 270 S533 298 460 430`}/>)}
  </svg>
}

export function Benchmark(props:Props & {
  metric:Metric, setMetric:(m:Metric)=>void, compare:()=>void, pending:boolean, reports:Reports, picker:React.ReactNode
}) {
  const {d,group,list,row,metric,setMetric} = props
  const best = Math.max(...methods.map(m=>d.scores[m][group][metric]))
  return <>
    <div className="title benchmark-heading">
      <div><h1>Translation benchmark</h1>
        <p>Choose which sentences to test and how to grade the translations.</p>
        <span className="count">{modelKeys.length} models <i/> {methods.length} methods <i/> {list.length} sentences per group</span>
      </div>
      <div className="benchmark-filters" role="group" aria-label="Benchmark settings">
        {props.picker}
        <label>Eval Group
          <span className="method-picker">
            <Layers size={16}/>{d.groups[group]}<ChevronDown size={14}/>
            <select aria-label="Eval Group" value={group} onChange={e=>props.chooseGroup(e.target.value as Group)}>
              {groups.map(g=><option key={g} value={g}>{d.groups[g]}</option>)}
            </select>
          </span>
        </label>
        <label>Eval Metric
          <span className="method-picker">
            <ListChecks size={16}/>{metrics[metric]}<ChevronDown size={14}/>
            <select aria-label="Eval Metric" value={metric} onChange={e=>setMetric(e.target.value as Metric)}>
              {Object.entries(metrics).map(([m,title])=><option key={m} value={m}>{title}</option>)}
            </select>
          </span>
        </label>
      </div>
    </div>
    <div className="dashboard">
      <section className="card chart">
        <div className="section-head">
          <h2>{d.groups[group]}</h2>
          <span className="small">{metrics[metric]}</span>
        </div>
        <p className="small">{explanation[group]}</p>
        <div className="bars">
          {methods.map((m,i)=>{
            const value=d.scores[m][group][metric]
            return <div key={m} className={'bar row-'+i} title={descriptions[m]}>
              <span>{d.arms[m]}</span>
              <div className="track"><div className={'fill '+m} style={{width:value+'%'}}/></div>
              <b className={value===best && best>0?'top':''}>{pct(value)}</b>
            </div>
          })}
        </div>
        <div className="note"><Info size={15}/><span>{metricNotes[metric]}</span></div>
      </section>
      <section className="card sample">
        <Contours/>
        <CaseNav {...props}/>
        <div aria-live="polite">
          <div className="eyebrow">English</div>
          <h2>{row.english}</h2>
          <ArrowDown className="arrow" size={19}/>
          <div className="eyebrow">Velari reference</div>
          <h2 className="target">{row.target}</h2>
        </div>
        <div className="mini">
          <div className="eyebrow">Exact match</div>
          {(['lora','qlora'] as const).map(m=><div key={m}><span>{d.arms[m]}</span>
            <code title={row.outputs[m]}>{row.outputs[m] || 'Empty output'}</code>
            <Result row={row} method={m}/></div>)}
        </div>
        <button className="compare" disabled={props.pending} onClick={props.compare}>Compare all methods <ArrowRight size={17}/></button>
      </section>
    </div>
    <section className="card table-card model-comparison">
      <div className="section-head"><h2>Compare models</h2>
        <span className="small">{d.groups[group]} · {metrics[metric]}</span>
      </div>
      <p className="small">Each row compares the same method on {list.length} identical cases. The best nonzero score in each row is highlighted.</p>
      <div className="scroll"><table>
        <thead><tr><th>Method</th>{modelKeys.map(key=><th key={key}>{modelName(key)}<small>{models[key].vendor}</small></th>)}</tr></thead>
        <tbody>{methods.map(m=>{
          const scores = modelKeys.map(key=>props.reports[key].scores[m][group][metric])
          return <tr key={m}>
            <th><span className={'key '+m}/>{d.arms[m]}</th>
            {modelKeys.map((key,i)=><td key={key}>
              <span className={'heat'+(scores[i]>0 && scores[i]===Math.max(...scores)?' leader':'')}>{pct(scores[i])}</span>
              <small>{fmt(props.reports[key].inference[m].median_ms)} ms</small>
            </td>)}
          </tr>
        })}</tbody>
      </table></div>
      <p className="small">Times are per-method medians on the same GPU across 11 single requests after warm-up. They exclude loading and switching models.</p>
    </section>
    <section className="card table-card">
      <div className="section-head"><h2>All test groups · {modelName(d.key)}</h2><span className="small">{metrics[metric]} · higher is better</span></div>
      <div className="scroll">
        <table>
          <thead><tr><th>Method</th>{groups.map(g=><th key={g}><button className={group===g?'sort-selected':''}
            onClick={()=>{props.chooseGroup(g);document.querySelector('.workspace-scroll')?.scrollTo({top:0,behavior:'smooth'})}}>{d.groups[g]} <ArrowUpRight size={12}/></button></th>)}
            <th>Median time</th></tr></thead>
          <tbody>{methods.map(m=><tr key={m}>
            <th><span className={'key '+m}/>{d.arms[m]}</th>
            {groups.map(g=>{const n=d.scores[m][g][metric];return <td key={g}>
              <span className="heat" style={{backgroundColor:`rgba(27,163,122,${0.19*n/100})`}}>{pct(n)}</span>
            </td>})}
            <td>{fmt(d.inference[m].median_ms)} ms</td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="note"><Gauge size={16}/>Time is the median of 11 warmed single requests per method, including prompt construction and decoding.</div>
    </section>
    <details className="card details"><summary>How to read this experiment</summary>
      <p>Each model has two rank-{d.training.lora.rank} adapters trained on the same {fmt(d.train_size)} examples. Every method uses {d.precision} inference, greedy decoding and a limit of {d.max_tokens} new tokens. Models have different chat templates, tokenizers and sizes. These results cover one training seed.</p>
      <p>Vector RAG selects three dictionary entries with sparse cosine similarity. It includes the same rules and six examples as the full guide. Retrieval found {pct(d.recall_at_3)} of the reference roots on average. The hybrid prompts also add those rules and examples, so their gains cannot be attributed to retrieval alone.</p>
      <p>Training replay and new nouns are separate tests. The {d.word_types.new} held-out nouns never appear in training. A model without the dictionary can sometimes guess a root, like “robo” for “robot”.</p>
      <a className="text-link" href="#training/benchmark">View training conditions <ArrowRight size={15}/></a>
    </details>
  </>
}
