/// <reference types="vite/client" />
import reportUrl from '../../results/main.json?url'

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
  model: string, revision: string, train_size: number, validation_size: number,
  groups: Record<Group,string>, arms: Record<Method,string>, cases: Trial[],
  lexicon: [string,string][], scores: Record<Method,Record<Group,Record<Metric,number>>>,
  inference: Record<Method,{median_ms:number,mean_input_tokens:number,examples_per_second:number}>,
  training: { lora:Run, qlora:Run }, prompt_examples: Record<Method,string>, recall_at_3: number,
  versions: Record<string,string>, batch: number, precision: string, max_tokens: number
}

export const explanation: Record<Group,string> = {
  future: 'Four familiar verbs never appeared in the future tense during training.',
  stack: 'Past tense, negation and plural objects never appeared together in training.',
  remix: 'New sentences use familiar words and familiar grammatical patterns.',
  novel: 'Six new nouns appear only in the dictionary available to the guide and retrieval methods.',
  seen: 'These sentences appeared in training. This checks memorisation, separately from generalisation.',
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
  base: 'Instruction alone', few: 'Six demonstrations', guide: 'Rules, examples and all 46 words',
  rag: 'Rules, examples and three retrieved words', lora: '16-bit base during training',
  qlora: '4-bit base during training', lora_rag: 'LoRA with the retrieval prompt',
  hybrid: 'QLoRA with the retrieval prompt',
}
export const fmt = (n: number) => n.toLocaleString('en-US', {maximumFractionDigits: 2})
export const pct = (n:number) => fmt(n) + '%'
export const normalize = (s:string) => s.trim().toLowerCase().replace(/\s+/g,' ').replace(/\.+$/,'')
export const correct = (row: Trial, m: Method) => normalize(row.outputs[m]) === normalize(row.target)
export const downloadUrl = reportUrl
export function exportCSV(d:Report) {
  const csv = ['method,group,n,' + Object.keys(metrics).join(',') + ',median_ms,mean_input_tokens,examples_per_second']
  for (const m of methods) for (const g of groups) {
    const {median_ms, mean_input_tokens, examples_per_second} = d.inference[m]
    csv.push([d.arms[m],d.groups[g],d.cases.filter(c=>c.group===g).length,
      ...Object.values(d.scores[m][g]),median_ms,mean_input_tokens,examples_per_second].join(','))
  }
  const link = document.createElement('a')
  link.download = 'velari-benchmark.csv'
  link.href = URL.createObjectURL(new Blob([csv.join('\n')], {type:'text/csv'}))
  link.click()
  setTimeout(()=> URL.revokeObjectURL(link.href), 500)
}
