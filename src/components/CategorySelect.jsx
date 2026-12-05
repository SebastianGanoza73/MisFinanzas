import GlacioSelect,{categoryOption} from './GlacioSelect'
import {Tag} from 'lucide-react'
export default function CategorySelect({categories,value,onChange,placeholder='Seleccionar categoría',required=false,disabled=false,className='',name,id}){return <GlacioSelect options={categories.map(categoryOption)} value={value} onChange={onChange} label={placeholder} required={required} disabled={disabled} searchable={categories.length>6} className={className} name={name} id={id} fallback={Tag}/>}
