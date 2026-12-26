/// <reference types="vite/client" />
export const models = {
  qwen: { name:'Qwen3', size:'1.7B', vendor:'Alibaba' },
  smol: { name:'SmolLM2', size:'1.7B', vendor:'Hugging Face' },
  olmo: { name:'OLMo 2', size:'1B', vendor:'Ai2' },
}
export type Model = keyof typeof models
export const modelKeys = Object.keys(models) as Model[]
export const modelName = (key:Model)=>models[key].name+' '+models[key].size
export type Reports = Record<Model,Report>

export type Method = 'base' | 'few' | 'guide' | 'rag' | 'lora' | 'qlora' | 'lora_rag' | 'hybrid'
export type Group = 'future' | 'stack' | 'remix' | 'novel' | 'seen'
export const metrics = {
  exact: 'Exact match', vocabulary: 'Vocabulary', order: 'Word order', tense: 'Tense',
  negation: 'Negation', number: 'Noun number', question: 'Question form',
}
export type Metric = keyof typeof metrics
export type Trial = {
  group: Group, english: string, target: string, cards: [string, string][],
  outputs: Record<Method, string>
}
export type Run = {
  method: 'lora' | 'qlora', gpu: string, count: number, rank: number, lr: number,
  seed: number, batch: number, accumulate: number, steps: number, epochs: number,
  peak_mib: number, reserved_mib: number, training_seconds: number, trainable: number, adapter_mib: number,
  four_bit_layers: number, history: {epoch:number, train_loss:number, validation_loss:number}[]
}
export type Report = {
  key: Model, model: string, revision: string, train_size: number, validation_size: number, train_digest:string,
  word_types:{subjects:number,verbs:number,new:number,drinks:string[]},
  groups: Record<Group,string>, arms: Record<Method,string>, cases: Trial[],
  lexicon: [string,string][], scores: Record<Method,Record<Group,Record<Metric,number>>>,
  inference: Record<Method,{median_ms:number,mean_input_tokens:number,examples_per_second:number}>,
  training: { lora:Run, qlora:Run }, prompt_examples: Record<Method,string>, recall_at_3: number,
  versions: Record<string,string>, batch: number, precision: string, max_tokens: number
}

export const explanation: Record<Group,string> = {
  future: 'Each of four verbs has 25 test sentences. None appeared in the future tense during training.',
  stack: 'Past tense, negation and plural objects never appeared together in training.',
  remix: 'New sentences use familiar words and familiar grammatical patterns.',
  novel: 'These nouns were kept out of training. Only the guide and retrieval methods can look them up.',
  seen: 'These sentences appeared in training, including the six examples shown in some prompts. This tests recall.',
}
export const metricNotes: Record<Metric,string> = {
  exact: 'Whole translations that match the reference after normalising case, whitespace and final periods.',
  vocabulary: 'Share of expected subject, noun and verb roots found anywhere in the output.',
  order: 'Share with a valid subject, object and verb in that order, plus an optional question marker.',
  tense: 'Share with a recognised verb in position three and the correct tense suffix.',
  negation: 'Share with a recognised verb in position three and the correct presence or absence of na-.',
  number: 'Share with a recognised noun in position two and correct singular or plural marking.',
  question: 'Share with valid word order and the correct presence or absence of the final ve? marker.',
}
export const methods: Method[] = ['base', 'few', 'guide', 'rag', 'lora', 'qlora', 'lora_rag', 'hybrid']
export const groups: Group[] = ['future','stack','remix','novel','seen']
export const descriptions: Record<Method,string> = {
  base: 'Instruction alone', few: 'Six demonstrations', guide: 'Rules, examples and the entire dictionary',
  rag: 'Rules, examples and three retrieved words', lora: '16-bit base during training',
  qlora: '4-bit base during training', lora_rag: 'LoRA with the retrieval prompt',
  hybrid: 'QLoRA with the retrieval prompt',
}
export const fmt = (n: number) => n.toLocaleString('en-US', {maximumFractionDigits: 2})
export const pct = (n:number) => fmt(n) + '%'
export const normalize = (s:string) => s.trim().toLowerCase().replace(/\s+/g,' ').replace(/\.+$/,'')
export const correct = (row: Trial, m: Method) => normalize(row.outputs[m]) === normalize(row.target)
const files = import.meta.glob('../../results/{qwen,smol,olmo}.json',{query:'?url',import:'default',eager:true}) as Record<string,string>
export const downloadUrl = (key:Model)=>files['../../results/'+key+'.json']

export async function loadReports():Promise<Reports> {
  const rows = await Promise.all(modelKeys.map(async key=>{
    const r = await fetch(downloadUrl(key))
    if(!r.ok) throw Error('Could not load '+key)
    const d:Report = await r.json()
    if(d.key!==key) throw Error('Unexpected model report')
    return d
  }))
  const first = rows[0]
  for (const d of rows) {
    if(d.train_digest!==first.train_digest || d.cases.length!==first.cases.length ||
      d.cases.some(({english,target,group},i)=>english!==first.cases[i].english ||
        target!==first.cases[i].target || group!==first.cases[i].group))
      throw Error('Model comparisons require matching datasets.')
  }
  return Object.fromEntries(rows.map(d=>[d.key,d])) as Reports
}

export function exportCSV(reports:Reports) {
  const csv = ['model,method,group,n,' + Object.keys(metrics).join(',') + ',median_ms,mean_input_tokens,examples_per_second']
  for (const d of Object.values(reports)) for (const m of methods) for (const g of groups) {
    const {median_ms, mean_input_tokens, examples_per_second} = d.inference[m]
    csv.push([d.model,d.arms[m],d.groups[g],d.cases.filter(c=>c.group===g).length,
      ...Object.values(d.scores[m][g]),median_ms,mean_input_tokens,examples_per_second].join(','))
  }
  downloadCSV('velari-benchmark.csv',csv)
}

export function downloadCSV(filename:string,csv:string[]) {
  const link = document.createElement('a')
  link.download = filename
  link.href = URL.createObjectURL(new Blob([csv.join('\n')], {type:'text/csv'}))
  link.click()
  setTimeout(()=> URL.revokeObjectURL(link.href), 500)
}
