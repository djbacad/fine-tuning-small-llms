import { useState } from 'react'
import {
  ArrowRight, ArrowUpRight, BookOpen, ChartColumn, ChevronDown, CircleCheck, CircleX,
  ClipboardCheck, FlaskConical, GraduationCap, Languages, Layers, MessagesSquare,
} from 'lucide-react'
import { fmt, groups, methods, metrics, modelKeys, modelName, models } from './data'
import type { Group, Method, Metric, Report, Reports, Trial } from './data'
import { exampleIcon } from './exampleIcons'
import type { GuideTab } from './LanguagePanel'
import { sentenceCount } from './wordGuide'
import './about.css'

type Props = {
  reports:Reports
  showGuide:(tab:GuideTab)=>void
  inspect:(group:Group)=>void
  pending:boolean
}

const tenses = {
  Past: {verb:'drank', ending:'ek', hint:'Add -ek for the past.'},
  Present: {verb:'drink', ending:'', hint:'The present needs no ending.'},
  Future: {verb:'will drink', ending:'ul', hint:'Add -ul for the future.'},
}

function WordOrder() {
  const [tense,select] = useState<keyof typeof tenses>('Future')
  const {verb,ending,hint} = tenses[tense]
  return <div className="word-order">
    <div role="group" aria-label="Change the tense">
      {(Object.keys(tenses) as (keyof typeof tenses)[]).map(t=>
        <button key={t} aria-pressed={t===tense} onClick={()=>select(t)}>{t}</button>)}
    </div>
    <div aria-live="polite" aria-atomic="true">
      <div role="img" aria-label={'We '+verb+' water. In Velari, Mir nali veku'+ending}>
        <div><span>We</span> <strong>{verb}</strong> <span>water.</span></div>
        <svg viewBox="0 0 300 44" preserveAspectRatio="none" fill="none" aria-hidden="true">
          <path d="M50 0V44 M250 0C250 28 150 16 150 44"/>
          <path d="M150 0C150 28 250 16 250 44"/>
        </svg>
        <div><span>Mir</span> <span>nali</span> <strong>veku{ending}</strong></div>
      </div>
      <p>The verb comes last. {hint}</p>
    </div>
  </div>
}

const methodSets = [
  {title:'No Velari training', icon:MessagesSquare, keys:['base','few','guide','rag']},
  {title:'Practice before the test', icon:GraduationCap, keys:['lora','qlora']},
  {title:'Practice plus a dictionary', icon:Layers, keys:['lora_rag','hybrid']},
] as const

function TeachingMethods({d,example}: {d:Report,example:Trial}) {
  const help:Record<Method,string> = {
    base:'Ask the original model to translate without giving it any clues.',
    few:'Show six translated examples with the question.',
    guide:'Include the six examples, the rules and the whole dictionary.',
    rag:'Include the examples, the rules and just the three dictionary entries the sentence needs.',
    lora:'Train a small add-on called an adapter. The original model stays unchanged.',
    qlora:'Train an adapter using a compressed, 4‑bit copy of the model.',
    lora_rag:'Give the LoRA model the same clues as Vector RAG.',
    hybrid:'Give the QLoRA model those same clues.',
  }
  return <section className="about-step">
    <div className="eyebrow">01 · Translation methods</div>
    <h2>What help did each model get?</h2>
    <p>Like students taking an exam, models can study beforehand, look things up during the test or do both.
      Four methods use <strong>fine-tuning</strong>, where each model practises on the same {fmt(d.train_size)} English–Velari sentence pairs.</p>
    <div className="card about-methods">
      {methodSets.map(({title,icon:Icon,keys})=><section key={title}>
        <h3><Icon size={19} aria-hidden="true"/>{title}</h3>
        {keys.map(m=><p key={m}><strong>{d.arms[m]}</strong> <span>{help[m]}</span></p>)}
      </section>)}
      <details>
        <summary>What does RAG look up?<ChevronDown size={16} aria-hidden="true"/></summary>
        <p>RAG stands for retrieval-augmented generation. For “We will drink water,” the model gets three dictionary entries.
          It still has to put the words in order and work out how to say “will.”</p>
        <div className="tags">{example.cards.map(([word,root])=>
          <code key={word}>{word} = {root}</code>)}</div>
      </details>
    </div>
  </section>
}

function TestGroups({d,inspect,pending}:{d:Report} & Pick<Props,'inspect'|'pending'>) {
  const questions:Record<Group,string> = {
    future:'Can it add -ul to a verb it only saw in other tenses? We tried drink, bring, choose and find.',
    stack:'Can it combine past tense (“did”), a negative (“not”) and a plural (“keys”)? It never practised all three together.',
    remix:'Can it combine familiar words and rules to translate a sentence it has never seen?',
    novel:'We left '+d.word_types.new+' nouns out of training, including “drum”. Can a dictionary help?',
    seen:'Can it remember a translation from practice? We reuse training sentences to find out.',
  }
  const replay = d.cases.filter(c=>c.group==='seen').length
  return <section className="about-step">
    <div className="eyebrow">02 · Evaluation groups</div>
    <h2>What skills did we test?</h2>
    <p>Each group has {d.cases.length/groups.length} sentences. The first four cover {d.cases.length-replay} sentences left out of training.
      We score the {replay} repeats separately. Choose a group to see its scores in Benchmark.</p>
    <div className="card about-groups">
      {groups.map(g=>{
        const row = d.cases.find(c=>c.group===g)!
        const Icon = exampleIcon(row)
        return <button key={g} disabled={pending} onClick={()=>inspect(g)}>
          <Icon size={20} aria-hidden="true"/>
          <span><strong>{d.groups[g]}</strong>{row.english}</span>
          <span>{questions[g]}</span>
          <ArrowUpRight size={17} aria-hidden="true"/>
        </button>
      })}
    </div>
  </section>
}

const checks:Record<Metric,string> = {
  exact:'Is the whole answer correct?',
  vocabulary:'Did it use the right words?',
  order:'Are the words in the right order?',
  tense:'Is the action in the right tense?',
  negation:'Did it handle “not” correctly?',
  number:'Did it get singular or plural right?',
  question:'Did it mark questions correctly?',
}

function Grading({d,example}:{d:Report,example:Trial}) {
  const [fixed,setFixed] = useState(false)
  // If a later run gets this right, keep the exercise but label it as illustrative.
  const present = example.target.slice(0,-2)
  const recorded = example.outputs.hybrid===present
  const answer = <>{present}<mark>ul</mark></>
  return <section className="about-step">
    <div className="eyebrow">03 · Scoring metrics</div>
    <h2>How did we grade each answer?</h2>
    <p>The <strong>exact match</strong> score tells us how often the whole translation was right.
      Six other checks help explain mistakes. Try fixing the verb below.</p>
    <div className="card about-grading" aria-live="polite">
      <div>
        <div className="eyebrow">{recorded ? models[d.key].name+' · '+d.arms.hybrid : 'Worked example'}</div>
        <h3>{example.english}</h3>
        <p>Correct answer <code>{answer}</code></p>
        <p>{fixed?'Your correction':recorded?'Model reply':'Example reply'} <code>{fixed?answer:present}</code></p>
        <p>{fixed?'Now the verb means “will drink”. All seven checks pass.':'The reply means “We drink water.” Without -ul, it fails the tense and exact match checks.'}</p>
        <button className="text-link" onClick={()=>setFixed(!fixed)}>
          {fixed?'Show original reply':'Add the missing -ul'} <ArrowRight size={15} aria-hidden="true"/>
        </button>
      </div>
      <ul aria-label="Seven grading checks">
        {(Object.keys(metrics) as Metric[]).map(m=>
          <li key={m}>
            {fixed || (m!=='exact' && m!=='tense') ? <CircleCheck size={17} className="good" aria-label="Pass"/> :
              <CircleX size={17} className="bad" aria-label="Miss"/>}
            <strong>{metrics[m]}</strong> <span>{checks[m]}</span>
          </li>)}
      </ul>
    </div>
  </section>
}

export function About({reports,showGuide,inspect,pending}:Props) {
  // All three reports share the same dataset. OLMo 2 supplies the worked example.
  const d = reports.olmo
  const example = d.cases.find(c=>c.english==='We will drink water.')!
  const {subjects,verbs} = d.word_types
  return <article className="about">
    <div className="title"><div>
      <h1>Can a small AI learn a made-up language?</h1>
      <p>We invented Velari to see when a model can translate a new sentence from practice alone and when a dictionary helps.</p>
    </div></div>
    <section className="card about-language">
      <div>
        <div className="eyebrow">Meet Velari</div>
        <h2>{d.lexicon.length} words and six rules</h2>
        <p>Our dictionary has {subjects} subjects, {verbs} verbs and {d.lexicon.length-subjects-verbs} nouns.
          Six rules cover word order, past and future tense, plurals, negatives and questions.
          Together they give us {fmt(sentenceCount())} possible sentences, each with one correct translation.</p>
        <div className="about-links">
          <button onClick={()=>showGuide('dictionary')}><BookOpen size={16} aria-hidden="true"/>Browse dictionary</button>
          <button onClick={()=>showGuide('grammar')}>See all six rules <ArrowRight size={15} aria-hidden="true"/></button>
        </div>
      </div>
      <WordOrder/>
    </section>
    <section className="about-models">
      <div>
        <h2>Three models, one test</h2>
        <p>Each model translated the same {d.cases.length} sentences in eight ways.
          That gave us <strong>{fmt(modelKeys.length*methods.length*d.cases.length)} answers</strong> to compare.</p>
      </div>
      {modelKeys.map(key=><div key={key}><strong>{modelName(key)}</strong><p>{models[key].vendor}</p></div>)}
    </section>
    <TeachingMethods d={d} example={example}/>
    <TestGroups d={d} inspect={inspect} pending={pending}/>
    <Grading d={d} example={example}/>
    <section className="about-training">
      <h2>Does more practice help?</h2>
      <p>One pass through the {fmt(d.train_size)} practice sentences is an <strong>epoch</strong>. The benchmark uses adapters trained for {d.training.lora.epochs} epochs.
        In Training, you can follow 12 epochs and watch individual answers change at seven saved checkpoints.
        A model can fix one mistake and make a new one.</p>
      <details>
        <summary>What else did we measure?<ChevronDown size={16} aria-hidden="true"/></summary>
        <p>We used {d.validation_size} extra sentences to check progress during training. We also measured how long training took,
          how much GPU memory it used, the size of each adapter and how quickly each method replied.</p>
        <a className="text-link" href="#training/benchmark">See training costs <ArrowRight size={15} aria-hidden="true"/></a>
      </details>
    </section>
    <nav className="about-explore" aria-label="Explore the lab">
      <a href="#translator"><Languages size={18}/>Translator</a>
      <a href="#benchmark"><ChartColumn size={18}/>Benchmark</a>
      <a href="#training"><FlaskConical size={18}/>Training</a>
      <a href="#results"><ClipboardCheck size={18}/>Results &amp; Conclusion</a>
    </nav>
  </article>
}
