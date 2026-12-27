import { useCallback, useRef, useState } from 'react'
import { Archive, ArrowDownToLine, Check, File, FileImage, FileText, FolderArchive, LockKeyhole, Plus, ShieldCheck, Upload, X, Zap } from 'lucide-react'
import { zipSync } from 'fflate'

type Item = { id: string; file: File; output?: Blob; outputName?: string; status: 'ready' | 'working' | 'done' | 'error'; note?: string }

const fmt = (bytes: number) => {
  if (!bytes) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB']
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), 3)
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 2)} ${units[i]}`
}
const isImage = (f: File) => ['image/jpeg', 'image/png', 'image/webp'].includes(f.type) ||
  /\.(jpe?g|png|webp)$/i.test(f.name)
const safeName = (name: string) => name.replace(/[^\w.\-() ]/g, '_')

async function compressImage(file: File, quality: number): Promise<{ blob: Blob; ext: string }> {
  const bitmap = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Could not initialize image processor.')
    ctx.drawImage(bitmap, 0, 0)
    const mime = /\.png$/i.test(file.name) ? 'image/webp' : 'image/jpeg'
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(b => b ? resolve(b) : reject(new Error('Image compression failed.')), mime, quality)
    })
    return { blob, ext: mime === 'image/webp' ? 'webp' : 'jpg' }
  } finally {
    bitmap.close()
  }
}


function AdFrame({ title, html, className = '' }: { title: string; html: string; className?: string }) {
  return (
    <iframe
      className={`ad-frame ${className}`}
      title={title}
      srcDoc={html}
      loading="lazy"
      referrerPolicy="no-referrer"
      sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
    />
  )
}

const banner468Html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;display:grid;place-items:center;min-height:60px">
<script>var atOptions = {'key':'d2a244135f38a00d2a4011c1f87343f6','format':'iframe','height':60,'width':468,'params':{}};<\/script>
<script data-cfasync="false" src="https://bauval.org/22/d2a244135f38a00d2a4011c1f87343f6"><\/script>
</body></html>`

const banner160Html = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;display:grid;place-items:center;min-height:300px">
<script>var atOptions = {'key':'627b72f4e33faca7afd15689bffda3a4','format':'iframe','height':300,'width':160,'params':{}};<\/script>
<script data-cfasync="false" src="https://bauval.org/22/627b72f4e33faca7afd15689bffda3a4"><\/script>
</body></html>`

const containerAdHtml = `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0;min-height:100px">
<div id="container-a1a235c19d51bfb280ccaf4d7fd7438d"></div>
<script async fetchpriority="high" data-cfasync="false" src="https://bauval.org/21/a1a235c19d51bfb280ccaf4d7fd7438d"><\/script>
</body></html>`

export default function App() {
  const [items, setItems] = useState<Item[]>([])
  const [quality, setQuality] = useState(72)
  const [mode, setMode] = useState<'smart' | 'zip'>('smart')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  const addFiles = useCallback((files: FileList | File[]) => {
    const incoming = Array.from(files).map(file => ({
      id: crypto.randomUUID(), file, status: 'ready' as const
    }))
    setItems(old => [...old, ...incoming])
    setNotice('')
  }, [])

  const remove = (id: string) => setItems(old => old.filter(x => x.id !== id))

  const compress = async () => {
    if (!items.length || busy) return
    setBusy(true)
    setNotice('')
    const results: Item[] = []
    try {
      for (const item of items) {
        setItems(old => old.map(x => x.id === item.id ? { ...x, status: 'working' } : x))
        try {
          if (mode === 'smart' && isImage(item.file)) {
            const result = await compressImage(item.file, quality / 100)
            const ext = result.ext
            const base = item.file.name.replace(/\.[^.]+$/, '')
            results.push({ ...item, output: result.blob, outputName: `${safeName(base)}-compressed.${ext}`, status: 'done',
              note: result.blob.size < item.file.size ? 'Optimized image' : 'Re-encoded; size did not decrease' })
          } else {
            // ZIP/Deflate can package every file type. It may not shrink already-compressed formats.
            const bytes = new Uint8Array(await item.file.arrayBuffer())
            const archive = zipSync({ [safeName(item.file.name)]: bytes }, { level: 6 })
            results.push({ ...item, output: new Blob([archive], { type: 'application/zip' }),
              outputName: `${safeName(item.file.name)}.zip`, status: 'done',
              note: isImage(item.file) ? 'Packaged as ZIP' : 'Packaged as ZIP; compression depends on file contents' })
          }
        } catch (error) {
          results.push({ ...item, status: 'error', note: error instanceof Error ? error.message : 'Could not process this file.' })
        }
      }
      setItems(old => old.map(x => results.find(r => r.id === x.id) ?? x))
      const failures = results.filter(x => x.status === 'error').length
      setNotice(failures ? `${failures} file(s) could not be processed.` : 'Processing complete. Download your files below.')
    } finally {
      setBusy(false)
    }
  }

  const download = (item: Item) => {
    if (!item.output || !item.outputName) return
    const url = URL.createObjectURL(item.output)
    const a = document.createElement('a')
    a.href = url
    a.download = item.outputName
    a.click()
    URL.revokeObjectURL(url)
  }

  const downloadAll = () => {
    const completed = items.filter(x => x.output && x.outputName)
    if (!completed.length) return
    const entries: Record<string, Uint8Array> = {}
    // Bundle the generated outputs into one ZIP for convenient batch download.
    Promise.all(completed.map(async x => [x.outputName!, new Uint8Array(await x.output!.arrayBuffer())] as const))
      .then(pairs => {
        for (const [name, bytes] of pairs) entries[name] = bytes
        const archive = zipSync(entries, { level: 6 })
        const url = URL.createObjectURL(new Blob([archive], { type: 'application/zip' }))
        const a = document.createElement('a')
        a.href = url
        a.download = 'compressly-results.zip'
        a.click()
        URL.revokeObjectURL(url)
      })
  }

  const totalInput = items.reduce((sum, x) => sum + x.file.size, 0)
  const totalOutput = items.reduce((sum, x) => sum + (x.output?.size ?? 0), 0)
  const completed = items.filter(x => x.status === 'done').length

  return <main className="shell">
    <header className="topbar">
      <a className="brand" href="#"><span className="brand-mark"><Archive size={19}/></span>compressly<span className="brand-dot">.</span></a>
      <nav><a href="#how">How it works</a><a href="#privacy">Privacy</a><a className="nav-cta" href="#compressor">Start compressing <ArrowDownToLine size={15}/></a></nav>
    </header>

    <section className="hero">
      <div className="eyebrow"><Zap size={14}/> SIMPLE FILE OPTIMIZATION</div>
      <h1>Make your files<br/><span>lighter.</span></h1>
      <p className="hero-copy">Optimize supported images or package any file into a ZIP archive. No account. No upload to a server.</p>
      <div className="trust-row"><span><ShieldCheck size={15}/> Files stay in your browser</span><span><LockKeyhole size={15}/> No signup required</span></div>
    </section>

    <section className="workspace" id="compressor">
      <div className="workspace-head">
        <div><div className="section-kicker">FILE WORKSPACE</div><h2>Compress your files</h2></div>
        <span className="file-count">{items.length} {items.length === 1 ? 'file' : 'files'}</span>
      </div>

      <div className="mode-row">
        <button className={mode === 'smart' ? 'mode active' : 'mode'} onClick={() => setMode('smart')}><FileImage size={17}/><span><b>Smart optimize</b><small>Images optimized, other files ZIPped</small></span></button>
        <button className={mode === 'zip' ? 'mode active' : 'mode'} onClick={() => setMode('zip')}><FolderArchive size={17}/><span><b>ZIP archive</b><small>Package every file type</small></span></button>
      </div>

      {mode === 'smart' && <div className="quality-panel">
        <div><b>Image quality</b><small>Lower quality usually means smaller files. JPG, PNG and WebP are supported.</small></div>
        <div className="quality-control"><strong>{quality}%</strong><input aria-label="Image quality" type="range" min="35" max="95" value={quality} onChange={e => setQuality(Number(e.target.value))}/></div>
      </div>}

      <div className="dropzone" onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); addFiles(e.dataTransfer.files) }}>
        <div className="upload-icon"><Upload size={23}/></div>
        <h3>Drop files here</h3>
        <p>Any file type accepted · Select multiple files</p>
        <button className="browse-btn" onClick={() => inputRef.current?.click()}><Plus size={16}/> Choose files</button>
        <input ref={inputRef} type="file" multiple hidden onChange={e => { if (e.target.files) addFiles(e.target.files); e.currentTarget.value = '' }}/>
        <small className="limit-note">Processing happens locally in your browser. Large files may use significant device memory.</small>
      </div>

      {items.length > 0 && <div className="file-list">
        <div className="list-head"><b>Selected files</b><button className="text-btn" onClick={() => setItems([])} disabled={busy}>Clear all</button></div>
        {items.map(item => <div className="file-row" key={item.id}>
          <div className="file-icon">{isImage(item.file) ? <FileImage size={18}/> : item.file.type === 'application/pdf' ? <FileText size={18}/> : <File size={18}/>}</div>
          <div className="file-meta"><b title={item.file.name}>{item.file.name}</b><small>{fmt(item.file.size)} {item.note ? `· ${item.note}` : ''}</small></div>
          <div className="file-action">
            {item.status === 'working' && <span className="status working">Working…</span>}
            {item.status === 'done' && <button className="download-btn" onClick={() => download(item)}><ArrowDownToLine size={15}/> Download</button>}
            {item.status === 'error' && <span className="status error">Failed</span>}
            {item.status === 'ready' && <span className="status">Ready</span>}
            <button className="icon-btn" aria-label={`Remove ${item.file.name}`} onClick={() => remove(item.id)} disabled={busy}><X size={16}/></button>
          </div>
        </div>)}
        <div className="summary"><span>{items.length} files · {fmt(totalInput)} input</span>{completed > 0 && <span>{fmt(totalOutput)} output</span>}</div>
        <button className="primary-btn" onClick={compress} disabled={busy || !items.some(x => x.status === 'ready' || x.status === 'error')}>
          {busy ? 'Processing files…' : <><Zap size={17}/> {completed ? 'Process again' : 'Compress files'}</>}
        </button>
        {completed > 1 && <button className="secondary-btn" onClick={downloadAll}><Archive size={16}/> Download all as ZIP</button>}
      </div>}
      {notice && <div className="notice" role="status"><Check size={16}/>{notice}</div>}
    </section>


    <section className="ad-section" aria-label="Sponsored advertisements">
      <div className="ad-label">ADVERTISEMENT</div>
      <AdFrame title="468 by 60 sponsored banner" html={banner468Html} className="ad-banner-468" />
      <div className="ad-secondary">
        <div className="ad-native-wrap">
          <div className="ad-label">SPONSORED</div>
          <AdFrame title="Sponsored content placement" html={containerAdHtml} className="ad-native-frame" />
        </div>
        <div className="ad-rectangle-wrap">
          <div className="ad-label">ADVERTISEMENT</div>
          <AdFrame title="160 by 300 sponsored banner" html={banner160Html} className="ad-banner-160" />
        </div>
      </div>
      <a className="direct-link" href="https://araplhn.org/4/02ff4be97f91b03f2f15a440335c46be" target="_blank" rel="sponsored nofollow noopener noreferrer">
        Visit sponsored offer <span aria-hidden="true">↗</span>
      </a>
      <p className="ad-disclosure">Sponsored links may lead to third-party websites. Compressly does not control their content.</p>
    </section>

    <section className="how-section" id="how">
      <div className="section-kicker">STRAIGHTFORWARD BY DESIGN</div><h2>How it works</h2>
      <div className="steps">
        <article><span>01</span><h3>Add files</h3><p>Select one file or a batch. Compressly accepts files of any extension.</p></article>
        <article><span>02</span><h3>Choose a mode</h3><p>Optimize supported images, or create ZIP archives for other file types.</p></article>
        <article><span>03</span><h3>Download</h3><p>Save the processed files directly to your device.</p></article>
      </div>
    </section>

    <section className="privacy" id="privacy"><ShieldCheck size={22}/><div><h3>Your files stay on your device</h3><p>File processing runs in your browser. Compressly does not upload selected files to its server in this starter version.</p></div></section>

    <footer><a className="brand" href="#"><span className="brand-mark"><Archive size={16}/></span>compressly<span className="brand-dot">.</span></a><span>Free browser-based file tools.</span><span>© {new Date().getFullYear()} Compressly</span></footer>
  </main>
}
