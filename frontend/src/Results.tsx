import { useState } from 'react'
import { ArrowRight, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, CircleX } from 'lucide-react'
import { correct, downloadCSV, fmt, methods, modelKeys, modelName, models, pct } from './data'
import type { Group, Model, Report, Reports } from './data'
import { adapters } from './epochData'
import type { Adapter, Studies } from './epochData'
import './results.css'

// Replaying training sentences measures recall. Keep it out of the four unseen tasks.
const tasks = ['remix','stack','future','novel'] as const
const withRag = { lora:'lora_rag', qlora:'hybrid' } as const
const comparisonEpochs = [4,12] as const
type Task = typeof tasks[number]
type Props = {
  d:Report, reports:Reports, studies:Studies | null | undefined, picker:React.ReactNode,
  inspect:(key:Model, group:Group, index?:number)=>void, pending:boolean
}

function futureScore(studies:Studies,key:Model,method:Adapter,epoch:number) {
  return studies[key].runs[method].checkpoints.find(c=>c.epoch===epoch)!.scores.future.exact
}

export function exportResultsCSV(reports:Reports, studies:Studies) {
  const csv = ['experiment,epoch,model,method,group,n,exact_pct']
  for(const d of Object.values(reports)) {
    const count = (g:Task)=>d.cases.filter(c=>c.group===g).length
    for(const g of tasks) for(const m of methods) {
      csv.push(['benchmark',d.training.lora.epochs,d.model,d.arms[m],d.groups[g],count(g),d.scores[m][g].exact].join(','))
    }
    for(const m of adapters) for(const n of comparisonEpochs) {
      csv.push(['epoch_study',n,d.model,d.arms[m],d.groups.future,count('future'),futureScore(studies,d.key,m,n)].join(','))
    }
  }
  downloadCSV('velari-results.csv',csv)
}

function topByTask(reports:Reports) {
  const runs = modelKeys.flatMap(key=>methods.map(method=>({key,method})))
  return tasks.map(group=>{
    const scores = runs.map(({key,method})=>reports[key].scores[method][group].exact)
    const best = Math.max(...scores)
    return {group,best,winners:runs.filter((_,i)=>scores[i]===best)}
  })
}

function Overview({reports,d,inspect,pending,leaders}:Props & {leaders:ReturnType<typeof topByTask>}) {
  const pairs = modelKeys.flatMap(key=>adapters.map(method=>({
    plain:reports[key].scores[method], rag:reports[key].scores[withRag[method]]
  })))
  const helped = pairs.filter(({plain,rag})=>rag.novel.exact>plain.novel.exact).length
  const hurt = pairs.filter(({plain,rag})=>rag.remix.exact<plain.remix.exact).length
  const tradeoff = helped===pairs.length && hurt===pairs.length
  return <section className="card result-overview" aria-label="Benchmark conclusion">
    <div>
      <div className="eyebrow">Conclusion · {d.training.lora.epochs}-epoch benchmark</div>
      <h2>{tradeoff?'The dictionary still helped with new words.':'The value of a dictionary depended on the task.'}</h2>
      <p>{tradeoff ?
        'Across all three models, adding a lookup improved both LoRA and QLoRA on new nouns. On new combinations of familiar words, both did better without the lookup.' :
        <>Adding a dictionary lookup improved accuracy on new nouns in {helped} of {pairs.length} comparisons. It reduced accuracy on new combinations of familiar words in {hurt}.</>}</p>
    </div>
    <div className="task-leaders">
      <div className="eyebrow">Best exact match by task</div>
      {leaders.map(({group,best,winners})=>{
        const labels = modelKeys.flatMap(key=>{
          const names = winners.filter(r=>r.key===key).map(r=>d.arms[r.method])
          return names.length ? [models[key].name+' · '+names.join(' / ')] : []
        })
        return <button type="button" key={group} disabled={pending}
          aria-label={'Inspect '+d.groups[group]+' in Benchmark'}
          aria-description={pct(best)+' exact match, '+labels.join(', ')}
          onClick={()=>inspect(winners[0].key,group)}>
          <span>{d.groups[group]}<small>{labels.join(', ')}</small></span>
          <span className="score-rule"><i style={{width:best+'%'}}/></span>
          <b>{pct(best)}</b><ArrowUpRight size={15}/>
        </button>
      })}
    </div>
  </section>
}

function LookupScores({d,adapter}:{d:Report,adapter:Adapter}) {
  const plus = withRag[adapter]
  return <section className="card lookup-scores">
    <h3>With and without retrieval</h3>
    <p className="small">RAG looks up three words. The longer prompt also adds grammar rules and six examples.</p>
    {(['novel','remix'] as const).map(g=>{
      const delta = d.scores[plus][g].exact-d.scores[adapter][g].exact
      return <div key={g} className="pair-score">
        <div><strong>{d.groups[g]}</strong>
          <span className={delta>0?'good':delta<0?'bad':''}>{delta>0?'+':''}{fmt(delta)} pts</span>
        </div>
        {[adapter,plus].map(m=>{
          const value = d.scores[m][g].exact
          return <div className="bar" key={m}>
            <span>{d.arms[m]}</span><div className="track"><div className={'fill '+m} style={{width:value+'%'}}/></div>
            <b>{pct(value)}</b>
          </div>
        })}
      </div>
    })}
  </section>
}

function LookupExample({d,adapter,group,inspect,pending}:Pick<Props,'d'|'inspect'|'pending'> & {
  adapter:Adapter,group:'novel'|'remix'
}) {
  const [index,show] = useState(0)
  const plus = withRag[adapter]
  const cases = d.cases.filter(c=>c.group===group)
  const changes = cases.filter(c=>correct(c,adapter)!==correct(c,plus))
  if(!changes.length) return <p className="small">No answers switched between correct and incorrect for this group.</p>
  const row = changes[index]
  return <>
    <div className="case-nav">
      <span>Changed answer {index+1} / {changes.length}</span>
      {changes.length>1 && <div>
        <button type="button" aria-label="Previous retrieval example" onClick={()=>show((index+changes.length-1)%changes.length)}><ChevronLeft size={16}/></button>
        <button type="button" aria-label="Next retrieval example" onClick={()=>show((index+1)%changes.length)}><ChevronRight size={16}/></button>
      </div>}
    </div>
    <div className="result-example" aria-live="polite">
      <strong>{row.english}</strong>
      <div><span>Reference</span><code>{row.target}</code></div>
      {[adapter,plus].map(m=><div key={m}><span>{d.arms[m]}</span>
        <code>{row.outputs[m] || 'Empty output'}</code>
        {correct(row,m) ? <CircleCheck size={17} className="good" aria-label="Match"/> :
          <CircleX size={17} className="bad" aria-label="Mismatch"/>}
      </div>)}
    </div>
    <button type="button" className="text-link" disabled={pending}
      onClick={()=>inspect(d.key,group,cases.indexOf(row))}>See this case in Benchmark <ArrowRight size={15}/></button>
  </>
}

function Lookup({d,picker,inspect,pending}:Props) {
  const [adapter,choose] = useState<Adapter>('qlora')
  const [group,select] = useState<'novel'|'remix'>('novel')
  return <>
    <div className="section-head lookup-title">
      <h2>When did a lookup help?</h2>
      <div>{picker}
        <label className="select">
          <select aria-label="Results adapter" value={adapter} onChange={e=>choose(e.target.value as Adapter)}>
            {adapters.map(m=><option key={m} value={m}>{d.arms[m]}</option>)}
          </select><ChevronDown size={16}/>
        </label>
      </div>
    </div>
    <div className="result-pair">
      <LookupScores d={d} adapter={adapter}/>
      <section className="card lookup-examples">
        <div className="section-head"><h3>Same sentence, two prompts</h3>
          <label className="select"><select aria-label="Retrieval example group" value={group}
            onChange={e=>select(e.target.value as typeof group)}>
            <option value="novel">{d.groups.novel}</option><option value="remix">{d.groups.remix}</option>
          </select><ChevronDown size={16}/></label>
        </div>
        <LookupExample key={d.key+adapter+group} d={d} adapter={adapter} group={group} inspect={inspect} pending={pending}/>
      </section>
    </div>
  </>
}

function LongerTraining({studies,d}:Pick<Props,'studies'|'d'>) {
  if(!studies) return studies===null ?
    <p className="card study-summary" role="status">The longer training results are unavailable. The benchmark above is complete.</p> :
    <p className="card study-summary" role="status">Loading the longer training experiment…</p>
  const rows = modelKeys.map(key=>({
    key, scores:adapters.map(m=>comparisonEpochs.map(n=>futureScore(studies,key,m,n)))
  }))
  const scores = rows.flatMap(row=>row.scores)
  const improved = scores.filter(([start,end])=>end>start).length
  const declined = scores.filter(([start,end])=>end<start).length
  return <section className="card study-summary">
    <div>
      <div className="eyebrow">Separate 12-epoch experiment</div>
      <h2>Did more training help?</h2>
      <p>We tested four verbs that never appeared in the future tense during training.
        From epoch 4 to 12, <strong>{improved} of {scores.length} runs improved</strong>, {declined} got worse and {scores.length-improved-declined} stayed level.</p>
      <p className="small">Both scores come from the longer run. The original benchmark reduced the learning rate faster.</p>
      <a className="text-link" href="#training">Explore checkpoints <ArrowRight size={15}/></a>
    </div>
    <div>
      <h3>{d.groups.future} · Epoch 4 → 12</h3>
      <table aria-label="Withheld futures by training duration">
        <thead><tr><th>Model</th>{adapters.map(m=><th key={m}>{d.arms[m]}</th>)}</tr></thead>
        <tbody>{rows.map(({key,scores})=><tr key={key}>
          <th>{models[key].name}</th>
          {scores.map(([a,b],i)=><td key={adapters[i]}>{pct(a)} → <b className={a<b?'good':a>b?'bad':''}>{pct(b)}</b></td>)}
        </tr>)}</tbody>
      </table>
    </div>
  </section>
}

export function Results(props:Props) {
  const {d,reports} = props
  const leaders = topByTask(reports)
  const leader = modelKeys.find(key=>leaders.every(task=>task.winners.every(winner=>winner.key===key)))
  const nouns = leaders.find(t=>t.group==='novel')!
  const nounMethods = [...new Set(nouns.winners.map(w=>d.arms[w.method]))]
  const replay = d.cases.filter(c=>c.group==='seen').length
  const promptOnly = Math.max(...Object.values(reports).flatMap(r=>tasks.flatMap(g=>
    (['base','few','guide','rag'] as const).map(m=>r.scores[m][g].exact))))
  return <article className="results">
    <div className="title"><div><h1>Can fine-tuning replace a dictionary?</h1>
      <p>We tested {modelKeys.length} models and {methods.length} methods on the same {d.cases.length-replay} unseen sentences.
        An exact match means the whole translation was correct.</p>
    </div></div>
    <Overview {...props} leaders={leaders}/>
    <Lookup {...props}/>
    <LongerTraining d={d} studies={props.studies}/>
    <section className="result-scope">
      <h2>What can we conclude?</h2>
      {leader && <p><strong>{modelName(leader)} led all four tasks</strong>, ahead of {modelKeys.filter(k=>k!==leader).map(modelName).join(' and ')}.
        The models also differ in design and pretraining, so size alone can’t explain the result.</p>}
      <p>Without fine-tuning, the highest score on any unseen task was {pct(promptOnly)}.
        On new nouns, {nounMethods.join(' and ')} reached {pct(nouns.best)}.
        The RAG prompt added rules and examples alongside the dictionary entries, so we can’t measure the effect of the lookup alone.</p>
      <p>These results cover one {d.lexicon.length}-word language and one training seed.
        We scored {replay} repeated training sentences separately so that memorisation wouldn’t count as success on new sentences.</p>
      <a className="text-link" href="#training/benchmark">See how the models were trained <ArrowRight size={15}/></a>
    </section>
  </article>
}
