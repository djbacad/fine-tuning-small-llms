import { downloadCSV, metrics, modelKeys } from './data'
import type { Group, Metric, Model, Reports, Run } from './data'

export const adapters = ['lora','qlora'] as const
export type Adapter = typeof adapters[number]
export type StudyGroup = Group | 'validation'
export type Epoch = Run['history'][number] & {
  steps:number, learning_rate:number, training_seconds:number
}
export type Snapshot = {
  epoch:number, outputs:string[], scores:Record<StudyGroup,Record<Metric,number>>
}
export type Trajectory = Omit<Run,'history'|'adapter_mib'> & {
  history:Epoch[], checkpoints:Snapshot[]
}
export type EpochStudy = {
  key:Model, model:string, revision:string, train_digest:string, epochs:number[],
  groups:Record<StudyGroup,string>, cases:{group:StudyGroup,english:string,target:string}[],
  runs:Record<Adapter,Trajectory>
}
export type Studies = Record<Model,EpochStudy>

const files = import.meta.glob('../../results/epochs/*.json',{query:'?url',import:'default',eager:true}) as Record<string,string>
export const epochUrl = (key:Model)=>files['../../results/epochs/'+key+'.json']

export async function loadStudies(reports:Reports):Promise<Studies> {
  const studies = await Promise.all(modelKeys.map(async key=>{
    const url = epochUrl(key)
    if(!url) throw Error('Missing checkpoint report')
    const response = await fetch(url)
    if(!response.ok) throw Error('Could not load checkpoint report')
    const study:EpochStudy = await response.json()
    const base = reports[key]
    if(study.key!==key || study.revision!==base.revision || study.train_digest!==base.train_digest ||
        study.cases.length!==base.cases.length+base.validation_size ||
        base.cases.some((row,i)=>row.english!==study.cases[i].english || row.target!==study.cases[i].target ||
          row.group!==study.cases[i].group))
      throw Error('Checkpoint data does not match the benchmark')
    for(const method of adapters) {
      const run = study.runs[method]
      if(run.history.length!==12 || run.checkpoints.length!==study.epochs.length ||
        run.checkpoints.some((c,i)=>c.epoch!==study.epochs[i] || c.outputs.length!==study.cases.length))
        throw Error('Incomplete checkpoint report')
    }
    return study
  }))
  if(studies.some(s=>s.epochs.join()!=='1,2,4,6,8,10,12' || s.cases.some((row,i)=>
    row.english!==studies[0].cases[i].english || row.target!==studies[0].cases[i].target ||
    row.group!==studies[0].cases[i].group))) throw Error('Incompatible checkpoint reports')
  return Object.fromEntries(studies.map(study=>[study.key,study])) as Studies
}

// Ties go to the earlier checkpoint. The test groups never enter this decision.
export function validationChoice(run:Trajectory) {
  return run.checkpoints.reduce((best,c)=>run.history[c.epoch-1].validation_loss <
    run.history[best.epoch-1].validation_loss ? c : best)
}

export function exportEpochCSV(studies:Studies) {
  const fields = Object.keys(metrics) as Metric[]
  const csv = ['model,adapter,epoch,steps,learning_rate,training_seconds,train_loss,validation_loss,checkpoint,validation_choice,group,n,'+fields.join(',')]
  for (const study of Object.values(studies)) for (const method of adapters) {
    const run = study.runs[method]
    const choice = validationChoice(run)
    for (const row of run.history) {
      const snapshot = run.checkpoints.find(c=>c.epoch===row.epoch)
      const common = [study.model,method,row.epoch,row.steps,row.learning_rate,row.training_seconds,
        row.train_loss,row.validation_loss,!!snapshot,choice.epoch===row.epoch]
      if (!snapshot) csv.push([...common,'','',...fields.map(()=>'')].join(','))
      else for(const [group,scores] of Object.entries(snapshot.scores)) {
        csv.push([...common,group,study.cases.filter(c=>c.group===group).length,
          ...fields.map(m=>scores[m])].join(','))
      }
    }
  }
  downloadCSV('velari-epochs.csv',csv)
}
