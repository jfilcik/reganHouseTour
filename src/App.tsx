import { useCallback, useEffect, useRef, useState } from 'react'
import { Scene } from './Scene'
import type { Mode } from './Scene'
import { PlanView } from './PlanView'
import { parsePlan } from './plan'
import type { Plan } from './plan'

function stored<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) || 'null') || fallback } catch { return fallback }
}

function App() {
  const [plans, setPlans] = useState<Plan[]>([])
  const [planId, setPlanId] = useState('')
  const [floorId, setFloorId] = useState('')
  const [roomId, setRoomId] = useState('')
  const [visible, setVisible] = useState<string[]>([])
  const [mode, setMode] = useState<Mode>('dollhouse')
  const [view, setView] = useState<'3d' | '2d'>('3d')
  const [height, setHeight] = useState(1.65)
  const [ceilings, setCeilings] = useState(false)
  const [furniture, setFurniture] = useState(true)
  const [colors, setColors] = useState<Record<string, string>>(() => stored('house-tour-colors', {}))
  const [fixtureId, setFixtureId] = useState('')
  const [jump, setJump] = useState(0)
  const [error, setError] = useState('')
  const movement = useRef(new Set<string>())

  const choosePlan = useCallback((next: Plan) => {
    setPlanId(next.id)
    setFloorId(next.floors[0].id)
    setRoomId(next.floors[0].rooms[0].id)
    setVisible(next.floors.map(item => item.id))
    setFixtureId('')
    setJump(value => value + 1)
  }, [])

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const base = `${import.meta.env.BASE_URL}plans/`
        const response = await fetch(`${base}manifest.json`)
        if (!response.ok) throw new Error('Could not load the revision manifest.')
        const manifest: unknown = await response.json()
        if (!Array.isArray(manifest) || !manifest.every(name => typeof name === 'string' && /^[a-zA-Z0-9_-]+\.json$/.test(name))) throw new Error('Invalid revision manifest.')
        const bundled = await Promise.all(manifest.map(async name => {
          const result = await fetch(`${base}${name}`)
          if (!result.ok) throw new Error(`Could not load ${name}.`)
          return parsePlan(await result.json())
        }))
        const saved = stored<unknown[]>('house-tour-imports', [])
        const imported = Array.isArray(saved) ? saved.flatMap(item => { try { return [parsePlan(item)] } catch { return [] } }) : []
        const all = [...bundled.filter(item => !imported.some(other => other.id === item.id)), ...imported]
        if (!all.length) throw new Error('No revisions available.')
        if (active) { setPlans(all); choosePlan(all[0]) }
      } catch (reason) { if (active) setError(reason instanceof Error ? reason.message : 'Unable to load plans.') }
    }
    void load()
    return () => { active = false }
  }, [choosePlan])

  const plan = plans.find(item => item.id === planId)
  const floor = plan?.floors.find(item => item.id === floorId) || plan?.floors[0]
  const room = floor?.rooms.find(item => item.id === roomId) || floor?.rooms[0]
  const fixture = floor?.fixtures.find(item => item.id === fixtureId) || floor?.fixtures[0]

  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && /^(INPUT|SELECT|TEXTAREA)$/.test(event.target.tagName)) return
      const key = event.key.toLowerCase()
      if (mode === 'walk' && ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key)) {
        event.preventDefault()
        movement.current.add(key)
      }
    }
    const up = (event: KeyboardEvent) => movement.current.delete(event.key.toLowerCase())
    const clear = () => movement.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('blur', clear); clear() }
  }, [mode])

  function chooseFloor(id: string) {
    const next = plan?.floors.find(item => item.id === id)
    if (!next) return
    setFloorId(id); setRoomId(next.rooms[0].id); setFixtureId(''); setVisible(current => current.includes(id) ? current : [...current, id]); setJump(value => value + 1)
  }

  async function importPlan(file: File | undefined) {
    if (!file) return
    try {
      const imported = parsePlan(JSON.parse(await file.text()))
      const saved = stored<unknown[]>('house-tour-imports', [])
      const previous = Array.isArray(saved) ? saved.flatMap(item => { try { return [parsePlan(item)] } catch { return [] } }) : []
      localStorage.setItem('house-tour-imports', JSON.stringify([...previous.filter(item => item.id !== imported.id), imported]))
      setPlans(current => [...current.filter(item => item.id !== imported.id), imported])
      choosePlan(imported)
      setError('')
    } catch (reason) { setError(reason instanceof Error ? reason.message : 'Unable to import revision.') }
  }

  function changeColor(id: string, color: string) {
    const next = { ...colors, [id]: color }
    setColors(next)
    try { localStorage.setItem('house-tour-colors', JSON.stringify(next)) } catch { setError('Could not save material choices in this browser.') }
  }

  return <main>
    <header>
      <div><p className="eyebrow">HOUSE TOUR / STARTING PACKET</p><h1>Explore the plan.</h1></div>
      <p className="header-note">A geometry-first architectural walkthrough</p>
    </header>
    <div className="notice"><strong>Source verification pending.</strong> The supplied PDF could not be retrieved. The included layout is illustrative only, not the house design.</div>
    {error && <div className="error" role="alert">{error}</div>}
    <div className="layout">
      <aside>
        <section>
          <h2>Plan revision</h2>
          <label>Revision<select value={planId} onChange={event => { const next = plans.find(item => item.id === event.target.value); if (next) choosePlan(next) }}>{plans.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
          <label className="file">Import revision JSON<input type="file" accept=".json,application/json" onChange={event => { void importPlan(event.target.files?.[0]); event.target.value = '' }} /></label>
          {plan && <details><summary>Source &amp; assumptions</summary><p>{plan.source}</p><ul>{plan.assumptions.map(item => <li key={item}>{item}</li>)}</ul></details>}
        </section>
        {floor && room && plan && <>
          <section>
            <h2>Explore</h2>
            <div className="segmented"><button className={view === '3d' ? 'active' : ''} onClick={() => setView('3d')}>3D tour</button><button className={view === '2d' ? 'active' : ''} onClick={() => setView('2d')}>2D plan</button></div>
            {view === '3d' && <label>View<select value={mode} onChange={event => setMode(event.target.value as Mode)}><option value="dollhouse">Dollhouse</option><option value="overhead">Overhead</option><option value="walk">First person</option></select></label>}
            <label>Active floor<select value={floor.id} onChange={event => chooseFloor(event.target.value)}>{plan.floors.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
            <label>Jump to room<select value={room.id} onChange={event => { setRoomId(event.target.value); setJump(value => value + 1) }}>{floor.rooms.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select></label>
            {mode === 'walk' && view === '3d' && <label>Eye height: {height.toFixed(2)} m<input type="range" min="0.8" max="2" step="0.05" value={height} onChange={event => setHeight(Number(event.target.value))} /></label>}
          </section>
          <section>
            <h2>Visibility</h2>
            {plan.floors.map(item => <label className="check" key={item.id}><input type="checkbox" checked={visible.includes(item.id)} onChange={event => setVisible(current => event.target.checked ? [...current, item.id] : current.filter(id => id !== item.id))} />{item.name}</label>)}
            <label className="check"><input type="checkbox" checked={ceilings} onChange={event => setCeilings(event.target.checked)} />Ceilings</label>
            <label className="check"><input type="checkbox" checked={furniture} onChange={event => setFurniture(event.target.checked)} />Furniture</label>
          </section>
          {fixture && <section><h2>Materials</h2><label>Fixture<select value={fixture.id} onChange={event => setFixtureId(event.target.value)}>{floor.fixtures.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><label>Placeholder color<input type="color" value={colors[fixture.id] || fixture.color} onChange={event => changeColor(fixture.id, event.target.value)} /></label></section>}
        </>}
      </aside>
      <div className="workspace">
        <div className="workspace-head"><div><span className="eyebrow">{view === '2d' ? 'DIMENSION CHECK' : 'INTERACTIVE MODEL'}</span><h2>{floor?.name || 'Loading plan…'}</h2></div><span className="pill">{view === '2d' ? 'METRES' : mode.toUpperCase()}</span></div>
        <div className="viewport">
          {plan && floor && room && (view === '2d' ? <PlanView floor={floor} /> : <Scene floors={plan.floors} visible={visible} floor={floor} room={room} mode={mode} height={height} jump={jump} ceilings={ceilings} furniture={furniture} colors={colors} movement={movement} />)}
          {view === '3d' && mode === 'walk' && <div className="touch-controls" aria-label="Movement controls">{[['w', '↑'], ['a', '←'], ['s', '↓'], ['d', '→']].map(([key, label]) => <button key={key} aria-label={`Move ${key === 'w' ? 'forward' : key === 's' ? 'backward' : key === 'a' ? 'left' : 'right'}`} onPointerDown={event => { event.currentTarget.setPointerCapture(event.pointerId); movement.current.add(key) }} onPointerUp={() => movement.current.delete(key)} onPointerCancel={() => movement.current.delete(key)} onLostPointerCapture={() => movement.current.delete(key)}>{label}</button>)}</div>}
        </div>
        <p className="hint">{view === '2d' ? 'Wall labels show centre-line lengths; room labels show rectangle dimensions. White gaps are doors; blue gaps are windows.' : mode === 'walk' ? 'WASD or arrow keys to move · drag to look · touch arrows on mobile' : 'Drag to orbit · scroll or pinch to zoom · right-drag to pan'}</p>
      </div>
    </div>
  </main>
}

export default App
