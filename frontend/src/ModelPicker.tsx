import { ChevronDown, Cpu } from 'lucide-react'
import { modelKeys, models } from './data'
import type { Model } from './data'

export type ModelChoice = { model:Model, setModel:(m:Model)=>void, busy:boolean }

export function ModelPicker({model,setModel,busy,label}:ModelChoice & {label?:string}) {
  const control = <span className="method-picker model-picker" title="Choose a language model">
    <Cpu size={16}/><span>{models[model].name}<span className="model-size"> {models[model].size}</span></span>
    <ChevronDown size={14}/>
    <select aria-label={label || 'Language model'} value={model} disabled={busy}
      onChange={e=>setModel(e.target.value as Model)}>
      {modelKeys.map(key=><option key={key} value={key}>
        {models[key].name} {models[key].size} · {models[key].vendor}
      </option>)}
    </select>
  </span>
  return label ? <label>{label}{control}</label> : control
}
