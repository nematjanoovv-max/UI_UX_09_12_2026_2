import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowRight, ArrowUpRight, Check, CheckCircle2, ChevronRight,
  Clock3, FileImage, FlaskConical, History, ImagePlus, LoaderCircle, LockKeyhole,
  Moon, Pill, Search, ShieldAlert, ShieldCheck, Sparkles, Sun, Upload, X,
} from 'lucide-react'
import { AnimatePresence, motion } from 'framer-motion'
import { Toaster, toast } from 'sonner'

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
const DISCLAIMER = 'Ushbu ma’lumot faqat umumiy tanishish uchun. Shifokor yoki farmatsevt maslahati o‘rnini bosmaydi.'
const QUICK_SEARCHES = ['Paratsetamol', 'Ibuprofen', 'Loratadin', 'Noshpa']
const MAX_FILE_SIZE = 5 * 1024 * 1024
const CLIENT_ID_KEY = 'dori-client-id-v1'

function getClientId() {
  let clientId = localStorage.getItem(CLIENT_ID_KEY)
  if (!clientId) {
    clientId = crypto.randomUUID()
    localStorage.setItem(CLIENT_ID_KEY, clientId)
  }
  return clientId
}

type Drug = {
  id: string; name: string; active_ingredient: string; pharmacological_group: string
  general_indications: string; contraindications_summary: string; storage_conditions: string
  source_url: string; source_name?: string; last_verified_at: string; disclaimer: string
}
type ScanHistory = { id: number; recognized_text: string; drug_id: string | null; confidence: number; created_at: string }
type ScanResponse = { recognized_text: string; confidence: number; tier: 'HIGH' | 'MEDIUM' | 'LOW'; drug: Drug | null; candidates: Drug[] }
type ScanPhase = 'compress' | 'read' | 'match' | null

function errorMessage(error: unknown) {
  return error instanceof Error ? error.message : 'Kutilmagan xatolik yuz berdi.'
}

export default function App() {
  const [query, setQuery] = useState('')
  const [drug, setDrug] = useState<Drug | null>(null)
  const [matches, setMatches] = useState<Drug[]>([])
  const [suggestions, setSuggestions] = useState<Drug[]>([])
  const [busy, setBusy] = useState(false)
  const [dark, setDark] = useState(() => localStorage.getItem('dori-theme') === 'dark')
  const [historyOpen, setHistoryOpen] = useState(false)
  const [historyRows, setHistoryRows] = useState<ScanHistory[]>([])
  const [recognizedText, setRecognizedText] = useState('')
  const [scanPhase, setScanPhase] = useState<ScanPhase>(null)
  const [scanTier, setScanTier] = useState<ScanResponse['tier'] | null>(null)
  const [confidence, setConfidence] = useState<number | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('dori-theme', dark ? 'dark' : 'light')
  }, [dark])

  useEffect(() => {
    if (!previewUrl) return
    return () => URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  useEffect(() => {
    const term = query.trim()
    if (term.length < 2 || drug) { setSuggestions([]); return }
    const controller = new AbortController()
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`${API}/api/v1/drugs?q=${encodeURIComponent(term)}`, { signal: controller.signal })
        if (!response.ok) return
        setSuggestions((await response.json() as Drug[]).slice(0, 5))
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') return
      }
    }, 220)
    return () => { window.clearTimeout(timer); controller.abort() }
  }, [query, drug])

  const focusSearch = useCallback(() => searchRef.current?.focus(), [])
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); focusSearch() }
      if (event.key === 'Escape') { setHistoryOpen(false); setSuggestions([]); searchRef.current?.blur() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [focusSearch])

  async function search(value = query) {
    const term = value.trim()
    if (!term) { focusSearch(); return }
    setBusy(true); setDrug(null); setMatches([]); setRecognizedText(''); setSuggestions([])
    try {
      const response = await fetch(`${API}/api/v1/drugs?q=${encodeURIComponent(term)}`)
      if (!response.ok) throw new Error('Qidiruv vaqtincha ishlamayapti. Birozdan so‘ng qayta urinib ko‘ring.')
      const rows = await response.json() as Drug[]
      if (rows.length === 1) setDrug(rows[0])
      else if (rows.length > 1) setMatches(rows.slice(0, 8))
      else toast.info('Bu nom bo‘yicha ma’lumot topilmadi. Imlo yoki boshqa nomini tekshirib ko‘ring.')
    } catch (error) { toast.error(errorMessage(error)) }
    finally { setBusy(false) }
  }

  async function chooseDrug(item: Drug) {
    setDrug(item); setMatches([]); setSuggestions([]); setQuery(item.name); setScanTier(null)
  }

  async function scan(file?: File) {
    if (!file) return
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('JPEG, PNG yoki WEBP formatidagi rasmni tanlang.'); return
    }
    if (file.size > MAX_FILE_SIZE) { toast.error('Rasm hajmi 5 MB dan oshmasligi kerak.'); return }
    setPreviewUrl(URL.createObjectURL(file)); setBusy(true); setDrug(null); setMatches([]); setRecognizedText(''); setScanTier(null)
    try {
      setScanPhase('compress')
      const optimized = await compressImage(file)
      const body = new FormData(); body.append('file', optimized, 'dori-qutisi.jpg')
      setScanPhase('read')
      const response = await fetch(`${API}/api/v1/ocr/scan`, {
        method: 'POST',
        headers: { 'X-Client-Id': getClientId() },
        body,
      })
      if (!response.ok) {
        const payload = await response.json().catch(() => null) as { detail?: string } | null
        if (response.status === 503 || response.status === 502) throw new Error('Server uyg‘onmoqda. Bir oz kutib, yana urinib ko‘ring.')
        throw new Error(payload?.detail ?? 'Rasmni tahlil qilib bo‘lmadi.')
      }
      setScanPhase('match')
      const result = await response.json() as ScanResponse
      setRecognizedText(result.recognized_text ?? ''); setScanTier(result.tier); setConfidence(result.confidence)
      if (result.drug) setDrug(result.drug)
      else if (result.candidates?.length) setMatches(result.candidates)
      else if (!result.recognized_text) toast.info('Rasmdagi yozuvni o‘qib bo‘lmadi. Qutini yorug‘roq joyda qayta suratga oling.')
      else toast.info('Aniq moslik topilmadi. O‘qilgan matnni tahrirlab qidiring.')
    } catch (error) { toast.error(errorMessage(error)) }
    finally { setBusy(false); setScanPhase(null); if (inputRef.current) inputRef.current.value = '' }
  }

  async function openHistory() {
    setHistoryOpen(true)
    try {
      const response = await fetch(`${API}/api/v1/history`, {
        headers: { 'X-Client-Id': getClientId() },
      })
      if (!response.ok) throw new Error('Tarixni yuklab bo‘lmadi.')
      setHistoryRows(await response.json() as ScanHistory[])
    } catch { toast.error('Skan tarixini hozir yuklab bo‘lmadi.') }
  }

  const demo = () => { setQuery('Paratsetamol'); void search('Paratsetamol') }

  return (
    <div className="app-shell">
      <Toaster richColors position="top-center" />
      <header className="topbar">
        <a className="brand" href="#top" aria-label="Dori.info bosh sahifasi"><span className="brand-mark"><Pill size={19} strokeWidth={2.3} /></span><span>dori<span className="brand-muted">.info</span></span></a>
        <nav className="topnav" aria-label="Asosiy navigatsiya"><a className="nav-link active" href="#top">Bosh sahifa</a><a className="nav-link" href="#qanday-ishlaydi">Qanday ishlaydi</a><a className="nav-link" href="#xavfsizlik">Xavfsizlik</a></nav>
        <div className="top-actions"><button className="header-button history-button" onClick={() => void openHistory()}><History size={17}/><span>Tarix</span></button><button className="header-button theme-button" aria-label={dark ? 'Yorug‘ mavzu' : 'Qorong‘i mavzu'} onClick={() => setDark(!dark)}>{dark ? <Sun size={17}/> : <Moon size={17}/>}</button><span className="language-chip">UZ <span className="language-dot"/></span></div>
      </header>

      <main id="top">
        <section className="hero-grid">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-icon"><Sparkles size={13}/></span> DORI HAQIDA ANIQROQ MA’LUMOT</div>
            <h1>Dori qutisini<br/><span>tushuning.</span></h1>
            <p className="hero-description">Qutidagi nomni skanerlang yoki qidiruvdan foydalaning. Tekshirilgan manbalardan olingan umumiy ma’lumotni bir joyda ko‘ring.</p>
            <div className="assurance-row"><span><ShieldCheck size={15}/> Ishonchli manbalar</span><i/><span><LockKeyhole size={14}/> Surat saqlanmaydi</span></div>
          </div>

          <div className="search-card">
            <div className="card-heading"><div><span className="section-kicker">TEZKOR QIDIRUV</span><h2>Qaysi dori haqida?</h2></div><span className="search-symbol"><Search size={19}/></span></div>
            <div className="search-wrap">
              <div className="search-field"><Search size={18}/><input ref={searchRef} value={query} onChange={event => setQuery(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') void search(); if (event.key === 'ArrowDown' && suggestions.length) { event.preventDefault(); void chooseDrug(suggestions[0]) } }} placeholder="Dori nomini kiriting" aria-label="Dori nomi bo‘yicha qidirish"/><kbd>⌘ K</kbd></div>
              {suggestions.length > 0 && <div className="suggestions" role="listbox">{suggestions.map(item => <button key={item.id} role="option" className="suggestion" onClick={() => void chooseDrug(item)}><span className="suggestion-icon"><Pill size={15}/></span><span><b>{item.name}</b><small>{item.active_ingredient}</small></span><ChevronRight size={16}/></button>)}</div>}
            </div>
            <button className="search-submit" onClick={() => void search()} disabled={busy}>{busy && !scanPhase ? <LoaderCircle className="spin" size={17}/> : <Search size={17}/>} {busy && !scanPhase ? 'Qidirilmoqda' : 'Katalogdan qidirish'} <ArrowRight size={16}/></button>
            <div className="popular-row"><span>Ko‘p qidiriladi</span>{QUICK_SEARCHES.map(name => <button key={name} onClick={() => { setQuery(name); void search(name) }}>{name}</button>)}</div>
          </div>
        </section>

        <section className="workspace" aria-label="Dori qutisini skanerlash va natijalar">
          <div className={`upload-card ${dragging ? 'is-dragging' : ''}`} onDragEnter={event => { event.preventDefault(); setDragging(true) }} onDragOver={event => event.preventDefault()} onDragLeave={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) setDragging(false) }} onDrop={event => { event.preventDefault(); setDragging(false); void scan(event.dataTransfer.files[0]) }}>
            <div className="upload-card-top"><div><span className="section-kicker">RASMDAN ANIQLASH</span><h2>Quti rasmini yuklang</h2></div><span className="upload-icon"><ImagePlus size={19}/></span></div>
            <div className="drop-area">
              {previewUrl ? <img className="image-preview" src={previewUrl} alt="Yuklangan dori qutisi rasmi"/> : <div className="drop-art"><div className="art-glow"/><div className="medicine-box"><span className="box-cross">+</span><span className="box-label">DORI</span><span className="box-lines"/></div><div className="scan-corner corner-one"/><div className="scan-corner corner-two"/><div className="scan-corner corner-three"/><div className="scan-corner corner-four"/></div>}
              <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" onChange={event => void scan(event.target.files?.[0])} aria-label="Dori qutisi rasmini tanlang"/>
              <div className="drop-copy"><strong>{dragging ? 'Rasmni shu yerga tashlang' : 'Rasmni shu yerga olib keling'}</strong><span>yoki qurilmangizdan tanlang</span></div>
              <button className="choose-file" onClick={() => inputRef.current?.click()} disabled={busy}>{busy ? <LoaderCircle className="spin" size={16}/> : <Upload size={16}/>} {busy ? 'Tahlil qilinmoqda' : 'Rasm tanlash'}</button>
              <span className="file-hint"><FileImage size={13}/> JPEG, PNG yoki WEBP <i/> 5 MB gacha</span>
            </div>
            <div className="privacy-note"><LockKeyhole size={14}/><span>Rasm tahlil uchun ishlatiladi va saqlanmaydi.</span><button aria-label="Maxfiylik haqida" title="Rasm faqat xotirada qayta ishlanadi."><ShieldCheck size={15}/></button></div>
          </div>

          <div className="result-column">
            {busy && scanPhase && <div className="progress-card"><div className="progress-heading"><span className="loader-orb"><LoaderCircle size={17}/></span><div><strong>Rasm tahlil qilinmoqda</strong><small>Bu bir necha soniya vaqt olishi mumkin</small></div></div><div className="scan-steps"><Step active={scanPhase === 'compress'} done={scanPhase !== 'compress'} label="Rasm tayyorlanmoqda"/><Step active={scanPhase === 'read'} done={scanPhase === 'match'} label="Yozuv o‘qilmoqda"/><Step active={scanPhase === 'match'} done={false} label="Katalogdan izlanmoqda"/></div></div>}

            {scanTier && !drug && <div className={`confidence-card tier-${scanTier.toLowerCase()}`}><div className="confidence-icon">{scanTier === 'LOW' ? <ShieldAlert size={18}/> : <CheckCircle2 size={18}/>}</div><div><strong>{scanTier === 'HIGH' ? 'Yuqori ishonch' : scanTier === 'MEDIUM' ? 'Moslikni tasdiqlang' : 'Aniq moslik topilmadi'}</strong><span>{confidence !== null ? `Matn ${Math.round(confidence)}% aniqlikda o‘qildi.` : 'Natijani tekshirib ko‘ring.'}</span></div><span className="tier-label">{scanTier}</span></div>}

            {recognizedText && !drug && <div className="recognized-card"><label htmlFor="recognized">Qutidan o‘qilgan matn</label><textarea id="recognized" value={recognizedText} onChange={event => setRecognizedText(event.target.value)} rows={2}/><button onClick={() => { setQuery(recognizedText); void search(recognizedText) }}>Matn bo‘yicha qidirish <ArrowRight size={15}/></button></div>}

            {matches.length > 0 && <div className="matches-card"><div className="matches-heading"><div><span className="section-kicker">KATALOG NATIJALARI</span><h3>Qaysi biri qutidagi dori?</h3></div><span className="match-count">{matches.length} ta</span></div>{matches.map(item => <button className="match-row" key={item.id} onClick={() => void chooseDrug(item)}><span className="match-pill"><Pill size={16}/></span><span className="match-name"><b>{item.name}</b><small>{item.active_ingredient}</small></span><ChevronRight size={17}/></button>)}</div>}

            <AnimatePresence mode="wait">{drug ? <DrugCard key={drug.id} drug={drug} tier={scanTier} confidence={confidence} onClose={() => { setDrug(null); setScanTier(null) }}/> : !matches.length && !recognizedText && !busy && <motion.div className="empty-card" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} exit={{opacity:0}}><div className="empty-illustration"><div className="empty-ring ring-a"/><div className="empty-ring ring-b"/><span><FlaskConical size={25}/></span><i className="float-dot dot-a"/><i className="float-dot dot-b"/></div><span className="section-kicker">SIZ UCHUN QULAY</span><h2>Natijangiz shu yerda</h2><p>Dori nomini kiriting yoki quti rasmini yuklang. Ma’lumotlar manbasi va tekshirilgan sanani ham ko‘rsatasiz.</p><button className="demo-link" onClick={demo}><Sparkles size={15}/> Namuna bilan sinab ko‘rish <ArrowUpRight size={14}/></button></motion.div>}
            </AnimatePresence>
          </div>
        </section>

        <section className="how-section" id="qanday-ishlaydi"><div className="section-title"><div><span className="section-kicker">SODDA VA TUSHUNARLI</span><h2>Uch qadamda ma’lumot</h2></div><span className="section-title-note">Qaror qabul qilishga yordam beruvchi umumiy ma’lumot</span></div><div className="steps-grid"><InfoStep number="01" icon={<ImagePlus size={18}/>} title="Qutini skanerlang" text="Kamera bilan suratga oling yoki mavjud rasmni yuklang."/><InfoStep number="02" icon={<Search size={18}/>} title="Nomini aniqlaymiz" text="Qutidagi yozuv o‘qilib, dori katalogi bilan solishtiriladi."/><InfoStep number="03" icon={<FlaskConical size={18}/>} title="Manbani ko‘rib chiqing" text="Tarkib, umumiy ma’lumot va tekshirilgan manbani ko‘ring."/></div></section>

        <section className="safety-banner" id="xavfsizlik"><div className="safety-icon"><ShieldCheck size={22}/></div><div><strong>Salomatlik bo‘yicha qarorlar uchun mutaxassis bilan maslahatlashing</strong><p>{DISCLAIMER}</p></div><span className="safety-lock"><LockKeyhole size={16}/> Maxfiylik ustuvor</span></section>
      </main>

      <footer className="footer"><a className="brand footer-brand" href="#top"><span className="brand-mark"><Pill size={16}/></span><span>dori<span className="brand-muted">.info</span></span></a><span className="footer-copy">Tibbiy maslahat o‘rnini bosmaydi.</span><span className="footer-year">© 2026 dori.info</span></footer>

      <AnimatePresence>{historyOpen && <><motion.button className="drawer-scrim" aria-label="Tarix oynasini yopish" initial={{opacity:0}} animate={{opacity:1}} exit={{opacity:0}} onClick={() => setHistoryOpen(false)}/><motion.aside className="history-drawer" initial={{x:400}} animate={{x:0}} exit={{x:400}} transition={{type:'spring',damping:30,stiffness:260}}><div className="drawer-heading"><div><span className="section-kicker">SO‘NGGI FAOLIYAT</span><h2>Skan tarixi</h2></div><button className="close-button" onClick={() => setHistoryOpen(false)} aria-label="Yopish"><X size={19}/></button></div>{historyRows.length ? <div className="history-list">{historyRows.map(row => <button className="history-row" key={row.id} onClick={() => { if (row.recognized_text) { setQuery(row.recognized_text); void search(row.recognized_text) } setHistoryOpen(false) }}><span className="history-icon"><Clock3 size={16}/></span><span><b>{row.recognized_text || 'Matn aniqlanmadi'}</b><small>{new Date(row.created_at).toLocaleString('uz-UZ')}</small></span><span className="history-confidence">{Math.round(row.confidence)}%</span></button>)}</div> : <div className="history-empty"><span><History size={22}/></span><b>Hali skanlar yo‘q</b><p>Yuklangan rasmlarning skan natijalari bu yerda ko‘rinadi. Rasmlarning o‘zi saqlanmaydi.</p></div>}<div className="drawer-privacy"><LockKeyhole size={15}/>{DISCLAIMER}</div></motion.aside></>}</AnimatePresence>
    </div>
  )
}

function Step({ active, done, label }: { active: boolean; done: boolean; label: string }) {
  return <div className={`scan-step ${active ? 'active' : ''} ${done ? 'done' : ''}`}><span>{done ? <Check size={12}/> : active ? <LoaderCircle className="spin" size={13}/> : null}</span>{label}</div>
}

function InfoStep({ number, icon, title, text }: { number: string; icon: React.ReactNode; title: string; text: string }) {
  return <article className="info-step"><div className="info-step-top"><span className="info-icon">{icon}</span><span className="step-number">{number}</span></div><h3>{title}</h3><p>{text}</p></article>
}

function DrugCard({ drug, tier, confidence, onClose }: { drug: Drug; tier: ScanResponse['tier'] | null; confidence: number | null; onClose: () => void }) {
  return <motion.article className="drug-card" initial={{opacity:0,y:12}} animate={{opacity:1,y:0}} exit={{opacity:0,y:8}}>
    <div className="drug-card-head"><span className="verified-badge"><ShieldCheck size={14}/> KATALOGDAN TOPILDI</span><button className="close-button" onClick={onClose} aria-label="Natijani yopish"><X size={17}/></button></div>
    {tier && <div className={`match-confidence tier-${tier.toLowerCase()}`}><span>{tier === 'HIGH' ? 'Moslik yuqori' : tier === 'MEDIUM' ? 'Moslik tekshirildi' : 'Qo‘lda qidirildi'}</span>{confidence !== null && <b>{Math.round(confidence)}%</b>}</div>}
    <h2>{drug.name}</h2><p className="active-ingredient">Faol modda <strong>{drug.active_ingredient}</strong></p>
    <div className="medical-disclaimer"><ShieldAlert size={17}/><p>{drug.disclaimer || DISCLAIMER}</p></div>
    <div className="drug-facts"><Fact label="FARMAKOLOGIK GURUH" value={drug.pharmacological_group}/><Fact label="UMUMIY QO‘LLANISHI" value={drug.general_indications}/><Fact label="QARSHI KO‘RSATMALAR" value={drug.contraindications_summary}/><Fact label="SAQLASH SHAROITI" value={drug.storage_conditions}/></div>
    <div className="source-row"><span><span className="source-dot"/> Manba va tekshiruv</span><a href={drug.source_url} target="_blank" rel="noreferrer">{drug.source_name || 'Ma’lumot manbasi'} <ArrowUpRight size={13}/></a><small>Tekshirilgan: {drug.last_verified_at}</small></div>
    <p className="drug-reminder"><ShieldCheck size={14}/> Bir nechta dori birga qabul qilinsa, farmatsevt bilan maslahat qiling.</p>
  </motion.article>
}

function Fact({ label, value }: { label: string; value: string }) {
  return <div className="drug-fact"><span>{label}</span><p>{value || 'Ma’lumot mavjud emas.'}</p></div>
}

async function compressImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  try {
    const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio)); canvas.height = Math.max(1, Math.round(bitmap.height * ratio))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Rasmni tayyorlab bo‘lmadi. Boshqa rasmni sinab ko‘ring.')
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    return await new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Rasmni siqib bo‘lmadi.')), 'image/jpeg', 0.86))
  } finally { bitmap.close() }
}
