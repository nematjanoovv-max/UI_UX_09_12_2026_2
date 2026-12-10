import { useEffect, useState } from 'react'
import { Camera, Search, Sun, Moon, History, ShieldCheck, UploadCloud, X, Pill, ArrowUpRight } from 'lucide-react'
import { motion } from 'framer-motion'
import { Toaster, toast } from 'sonner'

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
const disclaimer = 'Ushbu ma’lumot faqat umumiy tanishish uchun. Shifokor yoki farmatsevt maslahati o‘rnini bosmaydi.'
type Drug = { id:string; name:string; active_ingredient:string; pharmacological_group:string; general_indications:string; contraindications_summary:string; storage_conditions:string; source_url:string; last_verified_at:string; disclaimer:string }
type ScanHistory = { id:number; recognized_text:string; drug_id:string|null; confidence:number; created_at:string }

export default function App() {
  const [query, setQuery] = useState('')
  const [drug, setDrug] = useState<Drug | null>(null)
  const [busy, setBusy] = useState(false)
  const [dark, setDark] = useState(false)
  const [history, setHistory] = useState(false)
  const [historyRows, setHistoryRows] = useState<ScanHistory[]>([])
  const [candidates, setCandidates] = useState<Drug[]>([])
  const [text, setText] = useState('')
  useEffect(()=>{const onKey=(event:KeyboardEvent)=>{if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='k'){event.preventDefault();document.getElementById('search')?.focus()}};window.addEventListener('keydown',onKey);return()=>window.removeEventListener('keydown',onKey)},[])
  async function scan(file?: File) {
    if (!file) return
    setBusy(true); setDrug(null)
    try {
      const optimized = await compressImage(file)
      const data = new FormData(); data.append('file', optimized, 'scan.jpg')
      const response = await fetch(`${API}/api/v1/ocr/scan`, { method:'POST', body:data })
      const result = await response.json()
      setText(result.recognized_text ?? '')
      setCandidates(result.candidates ?? [])
      if (result.drug) setDrug(result.drug)
      else toast.info(result.tier === 'LOW' ? 'Nom aniqlanmadi. Qayta suratga oling yoki qidiring.' : 'Topilgan nomni tekshirib, tasdiqlang.')
    } catch { toast.error('Server uyg‘onmoqda yoki ulanib bo‘lmadi.') } finally { setBusy(false) }
  }
  async function search(value = query) {
    if (!value.trim()) return
    setBusy(true)
    try { const rows:Drug[] = await (await fetch(`${API}/api/v1/drugs?q=${encodeURIComponent(value)}`)).json(); setDrug(rows[0] ?? null); if (!rows.length) toast.info('Dori topilmadi.') }
    catch { toast.error('Server uyg‘onmoqda...') } finally { setBusy(false) }
  }
  const demo = () => { setQuery('Paratsetamol'); void search('Paratsetamol') }
  return <div className={dark ? 'app dark' : 'app'}><Toaster richColors position="top-center"/><header className="nav"><a className="brand" href="#"><span className="brand-icon"><Pill size={19}/></span> dori<span className="brand-light">.info</span></a><div className="nav-actions"><button className="icon-btn" title="Qidiruv" onClick={()=>document.getElementById('search')?.focus()}><Search size={19}/></button><button className="icon-btn" title="Tarix" onClick={async()=>{setHistory(!history);try{setHistoryRows(await(await fetch(`${API}/api/v1/history`)).json())}catch{setHistoryRows([])}}}><History size={19}/></button><button className="icon-btn" title="Mavzu" onClick={()=>setDark(!dark)}>{dark?<Sun size={19}/>:<Moon size={19}/>}</button><span className="lang">UZ</span></div></header>
    <main><section className="hero"><div className="eyebrow"><span className="pulse"/> ISHONCHLI MA’LUMOT, OSON TOPILADI</div><h1>Dori haqida bilib oling.<br/><em>Qutisini skanerlang.</em></h1><p className="intro">Dori nomini suratga oling yoki qidiring. Umumiy ma’lumotni ishonchli manbalardan toping.</p>
    <div className="searchbar"><Search size={20}/><input id="search" value={query} onChange={e=>setQuery(e.target.value)} onKeyDown={e=>e.key==='Enter'&&void search()} placeholder="Dori nomini kiriting..."/><button onClick={()=>void search()} disabled={busy}>{busy?'Izlanmoqda':'Qidirish'} <span>↗</span></button></div>
    <div className="or"><span/> yoki <span/></div><label className="dropzone" onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault();void scan(e.dataTransfer.files[0])}}><input type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={e=>void scan(e.target.files?.[0])}/><span className="camera"><Camera size={22}/></span><strong>{busy?'Rasm tahlil qilinmoqda...':'Dori qutisini skanerlang'}</strong><small>Suratga oling yoki rasmni shu yerga tashlang</small><span className="upload"><UploadCloud size={16}/> Rasm tanlash</span></label><button className="demo" onClick={demo}>Namuna rasm bilan sinash <ArrowUpRight size={15}/></button>
    </section>
    {text && !drug && <div className="result edit"><div><span className="eyebrow">O‘QILGAN MATN</span><button className="close" onClick={()=>setText('')}><X size={17}/></button></div><input value={text} onChange={e=>setText(e.target.value)}/><button className="primary" onClick={()=>{setQuery(text);void search(text)}}>Nom bo‘yicha izlash</button></div>}
    {candidates.length>0&&!drug&&<section className="result"><span className="eyebrow">MOS KELISHI MUMKIN — TANLANG</span>{candidates.map(item=><button className="candidate" key={item.id} onClick={async()=>{try{setDrug(await(await fetch(`${API}/api/v1/drugs/${item.id}`)).json());setCandidates([])}catch{toast.error('Dori ma’lumotini olib bo‘lmadi.')}}}>{item.name}<span>Tanlash ↗</span></button>)}</section>}
    {drug && <motion.section className="result" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}}><div className="result-top"><span className="badge"><ShieldCheck size={15}/> MA’LUMOT TOPILDI</span><button className="close" onClick={()=>setDrug(null)}><X size={18}/></button></div><h2>{drug.name}</h2><p className="inn">Faol modda: {drug.active_ingredient}</p><div className="disclaimer"><ShieldCheck size={20}/><p>{drug.disclaimer || disclaimer}</p></div><div className="details"><div><small>FARMAKOLOGIK GURUH</small><p>{drug.pharmacological_group}</p></div><div><small>UMUMIY QO‘LLANISHI</small><p>{drug.general_indications}</p></div><div><small>QARSHI KO‘RSATMALAR</small><p>{drug.contraindications_summary}</p></div><div><small>SAQLASH</small><p>{drug.storage_conditions}</p></div></div><footer className="source">Manba: <a href={drug.source_url} target="_blank">OpenFDA <ArrowUpRight size={13}/></a><span>Tekshirilgan: {drug.last_verified_at}</span></footer><p className="reminder">Boshqa dorilar bilan birga qo‘llashdan oldin farmatsevt bilan maslahatlashing.</p></motion.section>}
    <section className="trust"><span><ShieldCheck size={18}/> Tibbiy xavfsizlikka ustuvorlik</span><span><span className="dot"/> Rasm serverda saqlanmaydi</span><span><Pill size={17}/> 60+ dori katalogi</span></section></main><footer className="page-footer">© 2026 dori.info <span>Ma’lumotlar maslahat o‘rnini bosmaydi.</span></footer>{history&&<aside className="drawer"><div><b>Skan tarixi</b><button onClick={()=>setHistory(false)}><X/></button></div>{historyRows.length?historyRows.map(row=><p key={row.id}>{row.recognized_text||'Nom o‘qilmadi'} <small>{new Date(row.created_at).toLocaleString('uz-UZ')}</small></p>):<p>Hozircha skanlar yo‘q.</p>}</aside>}</div>
}

async function compressImage(file:File):Promise<Blob>{
  if(file.size>5*1024*1024)throw new Error('Rasm 5 MB dan katta.')
  const bitmap=await createImageBitmap(file);const ratio=Math.min(1,1600/Math.max(bitmap.width,bitmap.height));
  const canvas=document.createElement('canvas');canvas.width=Math.round(bitmap.width*ratio);canvas.height=Math.round(bitmap.height*ratio);
  canvas.getContext('2d')?.drawImage(bitmap,0,0,canvas.width,canvas.height);
  return await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(new Error('Rasmni siqib bo‘lmadi.')),'image/jpeg',.86))
}
