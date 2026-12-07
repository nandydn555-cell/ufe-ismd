/* ISMD Student Hub hero — the Living Student Crowd.
   Adapted from the crowd-and-beams hero: registered students walk past as
   their own characters with @nickname tags; the hub in the middle sends a
   matching opportunity, notice or seminar to someone whose interests fit,
   and the student answers. New members walk in first, glowing, with a welcome.
   Hover (or tap) a student to see the small public profile they chose to share. */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router'
import { animate, stagger } from 'motion'
import { Menu, Search, X } from 'lucide-react'
import { characterDataUrl } from '@/components/character/svg'
import type { CharacterConfig } from '@/components/character/types'
import { Logo } from '@/components/ui/logo'
import { useLang } from '@/lib/i18n'
import { fmtDate } from '@/lib/time'

export interface CrowdPerson {
  id: string
  nickname: string
  character: CharacterConfig
  year: number | null
  program: string | null
  skills: string[]
  interests: string[]
  joined_at: string
  is_demo: boolean
  self: boolean
}

export interface HubSignal {
  kind: 'opportunity' | 'news' | 'seminar' | 'community'
  /** short label in the compose box, e.g. "Боломж" */
  label: string
  /** the line that gets typed, e.g. the opportunity title */
  line: string
  /** skills / interests it is meant for — the hub looks for a student who shares one */
  tags: string[]
}

export interface IsmdStudentCrowdHeroProps {
  people: CrowdPerson[]
  signals: HubSignal[]
  memberCount: number
  newThisWeek: number
  signedIn: boolean
  className?: string
}

const CSS = `
.rch{--base:#f4f8fe;--c1:#b9d3ff;--c2:#9fc6f5;--c3:#cfe4ff;--c4:#e7f0ff;--ac:0,82,204;--route2:#0047b3;--tint:#eaf3ff;--rline:#cfe0ff;--route:rgb(var(--ac));--panel:#fff;--ink:#0f172a;--ink2:#334155;--muted:#5b6b82}
.rch,.rch *{box-sizing:border-box}
.rch{position:relative;width:100%;min-height:max(100svh,880px);display:flex;flex-direction:column;overflow:hidden;background:var(--base);color:var(--ink);font-family:Inter,ui-sans-serif,system-ui,sans-serif;-webkit-font-smoothing:antialiased}
.rch a{color:inherit;text-decoration:none}
.rch .bg{position:absolute;inset:0;overflow:hidden;background:var(--base)}
.rch .bg i{position:absolute;border-radius:50%;filter:blur(80px);opacity:.22;will-change:transform}
.rch .b1{left:-14%;top:48%;width:58%;height:84%;background:var(--c1);animation:rch-d1 24s ease-in-out infinite alternate}
.rch .b2{left:24%;top:58%;width:54%;height:76%;background:var(--c2);animation:rch-d2 28s ease-in-out infinite alternate}
.rch .b3{right:-16%;top:42%;width:56%;height:88%;background:var(--c3);animation:rch-d3 26s ease-in-out infinite alternate}
.rch .b4{left:52%;top:52%;width:26%;height:36%;background:var(--c4);animation:rch-d2 20s ease-in-out infinite alternate-reverse}
.rch .dome{position:absolute;left:-28%;right:-28%;top:-52%;height:112%;border-radius:50%;background:radial-gradient(closest-side,#fff 64%,rgba(255,255,255,.86) 78%,rgba(255,255,255,0) 100%)}
.rch .grain{position:absolute;inset:0;width:100%;height:100%;opacity:.05}
@keyframes rch-d1{to{transform:translate(9%,-7%) scale(1.08)}}
@keyframes rch-d2{to{transform:translate(-8%,-5%) scale(1.1)}}
@keyframes rch-d3{to{transform:translate(-7%,6%) scale(1.06)}}
.rch .fx{position:absolute;z-index:3;left:0;top:0;width:100%;height:100%;pointer-events:none}
.rch .nav{position:absolute;z-index:20;top:0;left:0;right:0;height:72px}
.rch .nav .in{max-width:1240px;height:100%;margin:0 auto;padding:0 20px;display:flex;align-items:center;justify-content:space-between;gap:16px}
.rch .links{display:flex;gap:26px;font-size:14px;color:var(--ink2)}
.rch .links a{opacity:.82;transition:opacity .2s;white-space:nowrap}
.rch .links a:hover,.rch .links a[aria-current=page]{opacity:1}
.rch .acts{display:flex;align-items:center;gap:6px}
.rch .btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:40px;padding:0 16px;border-radius:10px;border:1px solid rgba(15,23,42,.1);background:rgba(255,255,255,.72);-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);color:var(--ink);font-size:14px;font-weight:600;transition:background .2s,transform .35s cubic-bezier(.3,1.6,.5,1),box-shadow .3s;cursor:pointer;white-space:nowrap}
.rch .btn:hover{background:#fff}
.rch .btn.ghost{border-color:transparent;background:transparent;-webkit-backdrop-filter:none;backdrop-filter:none}
.rch .btn.pri{border-color:transparent;background:var(--route);color:#fff;box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 10px 24px -10px rgba(var(--ac),.75)}
.rch .btn.pri:hover{background:var(--route2);transform:translateY(-1px);box-shadow:inset 0 1px 0 rgba(255,255,255,.28),0 16px 30px -10px rgba(var(--ac),.8)}
.rch .burger{display:none}
.rch .sheet{position:absolute;z-index:30;top:64px;left:12px;right:12px;padding:10px;border-radius:16px;background:#fff;border:1px solid rgba(15,23,42,.08);box-shadow:0 24px 50px -20px rgba(8,36,82,.45);display:grid;gap:2px}
.rch .sheet a{display:block;padding:12px 14px;border-radius:10px;font-size:15px;font-weight:600}
.rch .sheet a:hover{background:var(--tint)}
.rch .hero{position:relative;z-index:6;padding:108px 20px 0;text-align:center}
.rch .kick{display:inline-flex;align-items:center;gap:10px;font-size:12px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--ink2)}
.rch .kick i{width:6px;height:6px;border-radius:50%;background:var(--route);box-shadow:0 0 0 4px rgba(var(--ac),.16)}
.rch h1{margin:18px auto 0;max-width:1100px;font-family:"Source Serif 4",ui-serif,Georgia,serif;font-size:clamp(38px,6.4vw,80px);line-height:1.06;letter-spacing:-.025em;font-weight:400;text-wrap:balance}
.rch h1 .w{display:inline-block}
.rch h1 em{font-style:italic;color:var(--route)}
.rch .ph{position:relative;white-space:nowrap}
.rch .ph::after{content:"";position:absolute;z-index:-1;left:-.04em;right:-.04em;bottom:.09em;height:.3em;border-radius:.08em;background:var(--rline);transform:scaleX(0);transform-origin:0 50%;opacity:0}
.rch .ph.hit::after{animation:rch-mark 1.8s cubic-bezier(.5,0,.2,1)}
.rch .ph.lit::after{transform:none;opacity:1}
@keyframes rch-mark{0%{transform:scaleX(0);opacity:1}28%{transform:scaleX(1);opacity:1}76%{transform:scaleX(1);opacity:1}100%{transform:scaleX(1);opacity:0}}
.rch .lead{max-width:640px;margin:20px auto 0;font-size:17.5px;line-height:1.6;color:var(--muted)}
.rch .ctas{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:26px}
.rch .ctas .btn{height:48px;padding:0 22px;border-radius:12px;font-size:15px}
.rch .meta{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 14px;margin-top:18px;font-size:13.5px;color:var(--ink2)}
.rch .meta .live{display:inline-flex;align-items:center;gap:8px;font-weight:600}
.rch .meta .live i{width:8px;height:8px;border-radius:50%;background:#22a06b;box-shadow:0 0 0 3px rgba(34,160,107,.18)}
.rch .meta b{font-variant-numeric:tabular-nums;display:inline-block}
.rch .meta button{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-weight:600;color:var(--route)}
.rch .meta button:focus-visible{outline:2px solid #3b82f6;outline-offset:3px;border-radius:6px}
.rch .mid{position:relative;z-index:5;height:118px;flex:none}
.rch .beacon{position:absolute;left:50%;top:26px;width:60px;height:60px;margin-left:-30px}
.rch .btile{width:100%;height:100%;border-radius:18px;background:var(--route);display:grid;place-items:center;color:#fff;font-weight:800;font-size:13px;letter-spacing:.08em;box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 0 0 6px rgba(255,255,255,.6),0 0 0 7px rgba(var(--ac),.16),0 18px 34px -12px rgba(var(--ac),.75)}
.rch .compose{position:absolute;left:50%;top:98px;pointer-events:none}
.rch .cen{position:absolute;left:0;top:0;transform:translateX(-50%);width:max-content}
.rch .cbox{display:flex;align-items:center;gap:8px;height:30px;max-width:min(560px,86vw);padding:0 13px 0 5px;border-radius:999px;background:rgba(255,255,255,.94);border:1px solid rgba(15,23,42,.08);box-shadow:0 14px 30px -14px rgba(8,36,82,.4);font-size:13px;white-space:nowrap;overflow:hidden;transform:scale(0);transform-origin:50% 0}
.rch .cbox .lab{flex:none;height:20px;padding:0 8px;border-radius:999px;background:var(--tint);color:var(--route2);font:600 11px/20px Inter,sans-serif}
.rch .cbox .txt{overflow:hidden;text-overflow:ellipsis}
.rch .caret{flex:none;width:1.5px;height:14px;margin-left:-6px;background:var(--route);animation:rch-blink 1s steps(1) infinite}
@keyframes rch-blink{50%{opacity:0}}
.rch .crowd{position:relative;z-index:2;flex:1 0 360px;pointer-events:none}
.rch .pw{position:absolute;left:0}
.rch .pe{width:100%;height:100%;will-change:transform;transform-origin:50% 88%}
.rch .hp{position:relative;width:100%;height:100%;pointer-events:auto;cursor:pointer}
.rch .pw img{display:block;width:100%;height:100%;transition:filter .45s,transform .5s cubic-bezier(.3,1.6,.5,1);-webkit-user-drag:none;user-select:none}
.rch .nick{position:absolute;left:50%;top:6%;transform:translate(-50%,-100%);padding:2px 8px;border-radius:999px;background:rgba(255,255,255,.95);border:1px solid rgba(15,23,42,.12);font-size:11px;font-weight:600;line-height:16px;color:var(--ink);white-space:nowrap;max-width:15ch;overflow:hidden;text-overflow:ellipsis;transition:opacity .3s;box-shadow:0 4px 10px -6px rgba(8,36,82,.4)}
.rch .nick.demo{border-style:dashed;color:var(--ink2)}
.rch .nick.self,.rch .nick.new{background:var(--route);border-color:var(--route);color:#fff}
.rch .nick.off{opacity:0}
.rch .pw.glow img{filter:drop-shadow(0 0 14px rgba(var(--ac),.75)) drop-shadow(0 0 3px rgba(var(--ac),.5))!important}
.rch .tip{position:absolute;z-index:8;left:0;top:0;pointer-events:none;will-change:transform}
.rch .tip .cen{top:auto;bottom:0}
.rch .tbox{position:relative;display:flex;align-items:center;gap:8px;height:36px;padding:0 13px 0 7px;border-radius:12px;background:var(--panel);border:1px solid rgba(15,23,42,.08);box-shadow:0 18px 40px -16px rgba(8,36,82,.42),0 2px 6px -2px rgba(8,36,82,.12);font-size:13px;font-weight:600;white-space:nowrap;transform:scale(0);transform-origin:50% 100%}
.rch .tbox::after{content:"";position:absolute;left:50%;bottom:-5px;width:9px;height:9px;margin-left:-5px;background:var(--panel);border-right:1px solid rgba(15,23,42,.08);border-bottom:1px solid rgba(15,23,42,.08);transform:rotate(45deg)}
.rch .tbox.reply{font-weight:500}
.rch .tbox.hello{background:var(--route);color:#fff;border-color:var(--route);padding:0 14px}
.rch .tbox.hello::after{background:var(--route);border-color:var(--route)}
.rch .tg{display:inline-flex;align-items:center;height:22px;padding:0 7px;border-radius:6px;font-size:12px;font-weight:600}
.rch .tg.caution{color:#7a5a12;background:#fbf3db}
.rch .tg.route{color:#0b4bb3;background:#dbe8ff}
.rch .tg.plain{color:#3b4a5e;background:#edf1f6}
.rch .card{position:absolute;z-index:12;width:252px;padding:12px;border-radius:14px;background:#fff;border:1px solid rgba(15,23,42,.08);box-shadow:0 24px 50px -18px rgba(8,36,82,.45);font-size:12.5px;color:var(--ink2);pointer-events:none;opacity:0;transform:translateY(6px);transition:opacity .18s,transform .18s}
.rch .card.on{opacity:1;transform:none}
.rch .card .top{display:flex;align-items:center;gap:10px}
.rch .card .av{width:44px;height:44px;border-radius:50%;background:var(--tint);overflow:hidden;flex:none}
.rch .card .av img{width:100%;height:100%}
.rch .card .nm{font-size:14px;font-weight:700;color:var(--ink)}
.rch .card .sub{margin-top:1px;color:var(--muted)}
.rch .card .chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:9px}
.rch .card .chips span{padding:2px 7px;border-radius:6px;background:var(--tint);color:#1246a0;font-weight:600;font-size:11.5px}
.rch .card .dm{display:inline-block;margin-left:6px;padding:1px 6px;border-radius:5px;background:#fff8db;color:#7a5a12;font-size:10.5px;font-weight:700;vertical-align:2px}
.rch .legend{position:absolute;z-index:9;left:16px;bottom:14px;display:inline-flex;align-items:center;gap:8px;padding:5px 10px;border-radius:999px;background:rgba(255,255,255,.85);border:1px solid rgba(15,23,42,.08);font-size:11.5px;color:var(--ink2);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px)}
.rch .legend i{display:inline-block;width:22px;height:12px;border-radius:999px;border:1px dashed rgba(15,23,42,.4);background:#fff}
@media (max-width:1023px){.rch .links{display:none}.rch .burger{display:inline-flex}.rch .acts .hide-sm{display:none}}
@media (max-width:640px){.rch{min-height:760px}.rch .hero{padding-top:92px}.rch .lead{font-size:16px}.rch .crowd{flex-basis:300px}.rch .kick{font-size:10.5px;letter-spacing:.1em}.rch .legend{left:10px;bottom:10px;font-size:10.5px}}
@media (prefers-reduced-motion:reduce){.rch *{animation:none!important;transition:none!important}}
`

const esc = (s: string) => s.replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&#39;' })[c]!)

type State = 'walk' | 'locked' | 'read' | 'hover' | 'stay'
interface P {
  el: HTMLDivElement; pe: HTMLDivElement; hp: HTMLDivElement; img: HTMLImageElement; lab: HTMLSpanElement
  m: CrowdPerson; t: number; depth: number; w: number; h: number; dir: number; speed: number; x: number; v: number
  state: State; reached: boolean; ph: number; f: number; bob: number; px: number; isNew: boolean; mode: string; until: number
}
interface Slot { tip: HTMLDivElement; box: HTMLDivElement; p: P | null; d: (HubSignal & { tag: string; reply: string; hello?: string }) | null; t0: number; st: number; ly: number; hx: number; ty: number }

export function IsmdStudentCrowdHero({ people, signals, memberCount, newThisWeek, signedIn, className = '' }: IsmdStudentCrowdHeroProps) {
  const { t, lang } = useLang()
  const ref = useRef<HTMLDivElement>(null)
  const peopleRef = useRef(people)
  peopleRef.current = people
  const signalsRef = useRef(signals)
  signalsRef.current = signals
  const api = useRef<{ welcome: (m: CrowdPerson) => void; findMe: () => boolean } | null>(null)
  const seen = useRef<Set<string> | null>(null)
  const [menu, setMenu] = useState(false)
  const self = useMemo(() => people.find((p) => p.self) || null, [people])

  /* new registrations arriving while the page is open walk in first */
  useEffect(() => {
    const ids = new Set(people.map((p) => p.id))
    if (seen.current) for (const p of people) if (!seen.current.has(p.id)) api.current?.welcome(p)
    seen.current = ids
  }, [people])

  /* count bump */
  const countRef = useRef<HTMLElement>(null)
  const prevCount = useRef(memberCount)
  useEffect(() => {
    if (memberCount > prevCount.current && countRef.current && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      animate(countRef.current, { scale: [1, 1.35, 1], color: ['#0052cc', '#0052cc', 'inherit'] }, { duration: 0.7 })
    }
    prevCount.current = memberCount
  }, [memberCount])

  const hasPeople = people.length > 0
  useEffect(() => {
    if (!hasPeople) return
    const root = ref.current!
    const $ = <E extends HTMLElement = HTMLElement>(s: string) => root.querySelector(s) as E
    const frozen = matchMedia('(prefers-reduced-motion: reduce)').matches
    const A: typeof animate | null = frozen ? null : animate
    let seed = frozen ? 11 : (Math.random() * 1e9) | 0
    const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let x = Math.imul(seed ^ (seed >>> 15), 1 | seed); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296 }
    const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)
    const L = (mn: string, en: string) => (lang === 'en' ? en : mn)

    const fx = $<HTMLCanvasElement>('.fx'), g = fx.getContext('2d')!, dpr = Math.min(devicePixelRatio || 1, 2)
    const crowd = $('.crowd'), beacon = $('.beacon'), card = $('.card')
    let W = root.clientWidth, H = root.clientHeight, BY = 0, BX = 0, TOP = 0, BH = 360, K = 1
    const size = () => {
      W = root.clientWidth; H = root.clientHeight
      fx.width = W * dpr; fx.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0)
      const rr = root.getBoundingClientRect(), br = beacon.getBoundingClientRect(), cr = crowd.getBoundingClientRect()
      BX = br.left - rr.left + br.width / 2; BY = br.top - rr.top + br.height / 2; TOP = cr.top - rr.top; BH = cr.height
      K = W < 640 ? 0.66 : W < 1024 ? 0.82 : 1
    }
    size()
    const ro = new ResizeObserver(size); ro.observe(root)

    const AC = getComputedStyle(root).getPropertyValue('--ac').trim() || '0,82,204', COL = `rgb(${AC})`, al = (o: number) => `rgba(${AC},${o})`
    const target = () => Math.min(peopleRef.current.length, W >= 1280 ? 26 : W >= 1024 ? 22 : W >= 768 ? 16 : 10)

    /* -------- who is on screen: persistent identities, rotation, new members first -------- */
    const P: P[] = []
    const priority: CrowdPerson[] = []
    let rot = 0
    const recent = Date.now() - 24 * 3600 * 1000
    for (const m of peopleRef.current) if (!m.is_demo && new Date(m.joined_at).getTime() > recent) priority.push(m)
    const nextMember = (leaving?: CrowdPerson): { m: CrowdPerson; isNew: boolean } | null => {
      const on = new Set(P.map((p) => p.m.id))
      if (leaving) on.delete(leaving.id)
      while (priority.length) { const m = priority.shift()!; if (!on.has(m.id)) return { m, isNew: true } }
      const list = peopleRef.current
      for (let k = 0; k < list.length; k++) { const m = list[rot++ % list.length]; if (!on.has(m.id) && m.id !== leaving?.id) return { m, isNew: false } }
      return leaving ? { m: leaving, isNew: false } : null
    }
    const setImg = (p: P, mode: 'walk' | 'wave' | 'stand') => {
      if (p.mode === mode) return
      p.mode = mode
      p.img.src = characterDataUrl(p.m.character, mode === 'walk' ? { motion: frozen ? 'none' : 'walk', pose: 'walking' } : mode === 'wave' ? { motion: frozen ? 'none' : 'wave', pose: 'waving' } : { motion: frozen ? 'none' : 'idle', pose: 'standing' })
    }
    const fade = (p: P) => `blur(${Math.max(0, (70 - p.t) * 0.035).toFixed(2)}px) saturate(${(0.55 + 0.45 * p.depth).toFixed(2)}) brightness(${(1.12 - 0.12 * p.depth).toFixed(2)})`
    const labelClass = (p: P) => 'nick' + (p.m.self ? ' self' : p.isNew ? ' new' : p.m.is_demo ? ' demo' : '')

    function place(p: P, anywhere: boolean, pick?: { m: CrowdPerson; isNew: boolean } | null) {
      const nm = pick ?? nextMember(p.m)
      if (nm) { p.m = nm.m; p.isNew = nm.isNew; p.mode = '' }
      p.t = 31 + rnd() * 54; p.depth = (p.t - 31) / 54
      p.w = (124 + (p.t - 31) * 1.9) * K; p.h = p.w * (360 / 220)
      p.dir = rnd() < 0.5 ? 1 : -1; p.speed = 108 / (14 + rnd() * 26)
      p.x = anywhere ? -4 + rnd() * 108 : p.dir > 0 ? -10 : 110
      p.v = 1; p.state = 'walk'; p.reached = false; p.ph = rnd() * 6.283; p.f = 1.5 + p.speed * 0.22; p.bob = 0; p.px = (p.x / 100) * W; p.until = 0
      p.el.className = 'pw' + (p.isNew ? ' glow' : '')
      p.el.style.cssText = `top:${p.t.toFixed(2)}%;width:${p.w.toFixed(1)}px;height:${p.h.toFixed(1)}px;z-index:${p.t | 0}`
      setImg(p, 'walk')
      p.img.style.filter = p.isNew || p.m.self ? 'none' : fade(p)
      p.img.style.transform = `scaleX(${p.dir})`
      p.lab.className = labelClass(p); p.lab.textContent = '@' + p.m.nickname
      if (p.isNew) welcomeQueue.push(p)
    }
    const welcomeQueue: P[] = []

    crowd.innerHTML = ''
    const build = (pick: { m: CrowdPerson; isNew: boolean }) => {
      const el = document.createElement('div')
      el.innerHTML = '<div class="pe"><div class="hp"><img alt="" draggable="false" decoding="async"><span class="nick"></span></div></div>'
      crowd.appendChild(el)
      const p = { el, pe: el.firstChild as HTMLDivElement, hp: el.firstChild!.firstChild as HTMLDivElement, img: el.querySelector('img')!, lab: el.querySelector('.nick') as HTMLSpanElement, m: pick.m, mode: '' } as P
      P.push(p)
      place(p, true, pick)
      p.hp.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') showCard(p) })
      p.hp.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hideCard(p) })
      p.hp.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') { e.stopPropagation(); if (cardFor === p) hideCard(p); else showCard(p) } })
      return p
    }
    for (let i = 0; i < target(); i++) { const nm = nextMember(); if (!nm) break; build(nm) }

    /* -------- hover / tap profile card -------- */
    let cardFor: P | null = null
    function showCard(p: P) {
      if (cardFor && cardFor !== p) hideCard(cardFor)
      cardFor = p
      if (p.state === 'walk' || p.state === 'stay') { p.state = 'hover'; setImg(p, 'stand') }
      const m = p.m
      const sub = [m.year ? L(`${m.year}-р курс`, `Year ${m.year}`) : '', m.program || ''].filter(Boolean).join(' · ')
      const chips = [...m.skills.slice(0, 3), ...m.interests.slice(0, 2)].map((s) => `<span>${esc(s)}</span>`).join('')
      card.innerHTML =
        `<div class="top"><div class="av"><img alt="" src="${characterDataUrl(m.character, { crop: 'bust' })}"></div><div><div class="nm">@${esc(m.nickname)}${m.is_demo ? `<span class="dm">${L('ЖИШЭЭ', 'DEMO')}</span>` : ''}</div>` +
        `<div class="sub">${esc(sub || L('Мэдээллээ нууцалсан', 'Details kept private'))}</div></div></div>` +
        (chips ? `<div class="chips">${chips}</div>` : '') +
        `<div class="sub" style="margin-top:8px">${L('Нэгдсэн', 'Joined')}: ${fmtDate(m.joined_at, lang)}</div>`
      card.classList.add('on')
      placeCard()
    }
    function hideCard(p: P) {
      if (cardFor !== p) return
      cardFor = null
      card.classList.remove('on')
      if (p.state === 'hover') { p.state = 'walk'; setImg(p, 'walk') }
    }
    const placeCard = () => {
      if (!cardFor) return
      const [hx, hy] = head(cardFor)
      const x = Math.max(8, Math.min(W - 260, hx - 126)), y = Math.max(80, hy - cardFor.h * 0.24 - 150)
      card.style.left = x + 'px'; card.style.top = y + 'px'
    }
    const onDocDown = () => { if (cardFor) hideCard(cardFor) }
    document.addEventListener('pointerdown', onDocDown)

    const head = (p: P): [number, number] => [p.px, TOP + (BH * p.t) / 100 - p.h / 2 + p.h * 0.26 + p.bob]

    /* -------- three hub messages can be in the air at once -------- */
    const S: Slot[] = [0, 1, 2].map(() => {
      const tip = document.createElement('div'); tip.className = 'tip'; tip.innerHTML = '<div class="cen"><div class="tbox"></div></div>'; root.appendChild(tip)
      return { tip, box: tip.querySelector('.tbox') as HTMLDivElement, p: null, d: null, t0: 0, st: 0, ly: 0, hx: 0, ty: 0 }
    })
    const btile = $('.btile'), cbox = $('.cbox'), clab = $('.cbox .lab'), ctxt = $('.cbox .txt')
    let comp: { d: Slot['d']; t0: number; n: number } | null = null
    const pop = (el: HTMLElement, on: boolean) => {
      if (A) A(el, { scale: on ? [0, 1] : [1, 0], opacity: on ? [0, 1] : [1, 0] }, on ? { type: 'spring', stiffness: 420, damping: 22 } : { duration: 0.2 })
      else { el.style.transform = `scale(${on ? 1 : 0})`; el.style.opacity = on ? '1' : '0' }
    }
    const flip = (s: Slot) => {
      const d = s.d!, set = () => { s.box.className = 'tbox reply'; s.box.innerHTML = `<span class="tg route">@${esc(s.p!.m.nickname)}</span>${esc(d.reply)}` }
      if (A) A(s.box, { rotateX: [0, 90] }, { duration: 0.14, ease: 'easeIn' }).then(() => { set(); A(s.box, { rotateX: [-90, 0] }, { type: 'spring', stiffness: 480, damping: 20 }) })
      else set()
    }
    const hop = (p: P) => { if (A) A(p.hp, { y: [0, -22, 0], scale: [1, 1.05, 1] }, { duration: 0.6, ease: [0.3, 0, 0.3, 1] }) }
    const bump = (k: number) => { if (A) A(btile, { scale: [1, k, 1] }, { duration: 0.45, ease: [0.3, 0, 0.2, 1] }) }
    const hit = (c: string) => { if (frozen) return; const e = $('.' + c); e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit') }

    const REPLY: Record<HubSignal['kind'], [string, string]> = {
      opportunity: ['Хадгаллаа ★', 'Saved ★'], news: ['Ойлголоо ✓', 'Got it ✓'], seminar: ['Бүртгүүллээ!', 'Registered!'], community: ['Би нэгдье!', 'Count me in!'],
    }
    const KIND: Record<HubSignal['kind'], [string, string]> = {
      opportunity: ['Боломж', 'Opportunity'], news: ['Мэдээ', 'Notice'], seminar: ['Семинар', 'Seminar'], community: ['Community', 'Community'],
    }

    let side = 1, di = 0, nextAt = 0.6
    const eligible = (p: P, act: number[], cx: number) => {
      if (p.state !== 'walk' || p.reached || p.t < 47) return false
      const f = p.px + ((p.dir * p.speed) / 100) * W * 2.4
      return p.px > W * 0.1 && p.px < W * 0.9 && f > W * 0.08 && f < W * 0.92 && Math.abs(p.px - cx) > 90 * K && act.every((a) => Math.abs(a - p.px) > 340 * K)
    }
    function pick(tags: string[]): { p: P; tag: string } | null {
      const act = S.filter((s) => s.p).map((s) => s.p!.px), cx = W / 2
      let c = P.filter((p) => eligible(p, act, cx))
      const pref = c.filter((p) => (p.px - cx) * side > 0); if (pref.length) c = pref
      if (!c.length) return null
      side = -side
      // prefer a student whose shared skills/interests fit the signal
      const lower = tags.map((x) => x.toLowerCase())
      for (const p of c) {
        const hitTag = [...p.m.skills, ...p.m.interests].find((x) => lower.includes(x.toLowerCase()))
        if (hitTag) return { p, tag: '#' + hitTag }
      }
      return { p: c[(rnd() * c.length) | 0], tag: '' }
    }
    function start(now: number) {
      const s = S.find((x) => !x.p); if (!s) { nextAt = now + 0.2; return }
      // a waiting new member gets the hub's welcome instead of a signal
      const wp = welcomeQueue.find((p) => P.includes(p) && p.state === 'walk' && p.px > W * 0.12 && p.px < W * 0.88)
      if (wp) {
        welcomeQueue.splice(welcomeQueue.indexOf(wp), 1)
        s.p = wp; s.t0 = now; s.st = 0; s.ly = 0; nextAt = now + 2.4
        s.d = { kind: 'community', label: L('Шинэ гишүүн', 'New member'), line: L(`@${wp.m.nickname} нэгдлээ`, `@${wp.m.nickname} joined`), tags: [], tag: '', reply: L('Сайн байцгаана уу! 👋', 'Hi everyone! 👋'), hello: L(`ISMD-д тавтай морил, @${wp.m.nickname}!`, `Welcome to ISMD, @${wp.m.nickname}!`) }
        wp.state = 'locked'; wp.el.style.zIndex = '200'
        return
      }
      const list = signalsRef.current; if (!list.length) { nextAt = now + 1; return }
      const sig = list[di % list.length]
      const got = pick(sig.tags); if (!got) { nextAt = now + 0.3; return }
      di++
      const p = got.p
      s.p = p; s.t0 = now; s.st = 0; s.ly = 0; nextAt = now + 2.6
      s.d = { ...sig, tag: got.tag || L(KIND[sig.kind][0], KIND[sig.kind][1]), reply: L(REPLY[sig.kind][0], REPLY[sig.kind][1]) }
      p.state = 'locked'; p.el.style.zIndex = '200'; p.img.style.filter = 'none'; p.img.style.transform = `scaleX(${p.dir}) scale(1.06)`
    }

    /* a small message card instead of an envelope */
    const note = (x: number, y: number, rot: number, sc: number) => {
      g.save(); g.translate(x, y); g.rotate(rot); g.scale(sc, sc); g.setLineDash([]); g.shadowColor = al(0.55); g.shadowBlur = 16; g.fillStyle = '#fff'; g.strokeStyle = COL; g.lineWidth = 2; g.lineJoin = 'round'
      g.beginPath(); g.roundRect(-15, -11, 30, 20, 6); g.fill(); g.shadowBlur = 0; g.stroke()
      g.beginPath(); g.moveTo(-6, 9); g.lineTo(-9, 15); g.lineTo(0, 9); g.fillStyle = '#fff'; g.fill(); g.stroke()
      g.lineWidth = 2; g.beginPath(); g.moveTo(-8, -4); g.lineTo(8, -4); g.moveTo(-8, 2); g.lineTo(3, 2); g.stroke(); g.restore()
    }

    function drawReach(s: Slot, a: number, now: number, hx: number, hy: number) {
      const p = s.p!, P0 = [BX, BY], P1 = [(P0[0] + hx) / 2, Math.min(BY, hy) - (26 + Math.abs(hx - P0[0]) * 0.07)]
      const B = (u: number) => { const v = 1 - u; return [v * v * P0[0] + 2 * v * u * P1[0] + u * u * hx, v * v * P0[1] + 2 * v * u * P1[1] + u * u * hy] }
      const seg = (u0: number, u1: number, n: number) => { g.beginPath(); for (let i = 0; i <= n; i++) { const q = B(u0 + ((u1 - u0) * i) / n); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]) } g.stroke() }
      g.strokeStyle = COL; g.lineCap = 'round'
      if (a < 3.75) {
        const R = p.w * 0.2, k = Math.min(1, a / 0.5), e = 1 - Math.pow(1 - k, 3)
        g.save(); g.translate(hx, hy); g.rotate(now * 1.2); g.globalAlpha = 0.9 * k; g.lineWidth = 2; g.setLineDash([R * 0.5, R * 0.285]); g.beginPath(); g.arc(0, 0, R * (2.2 - 1.2 * e), 0, 6.2832); g.stroke(); g.restore()
      }
      if (a < 6.2) {
        g.save(); g.lineWidth = 1.2
        if (a < 3.75) { g.globalAlpha = 0.55; g.setLineDash([3, 6]); g.lineDashOffset = -now * 24; seg(0, Math.min(1, a / 0.6), 28) }
        else { g.globalAlpha = 0.35 * Math.min(1, (6.2 - a) / 0.4); seg(0, 1, 28) }
        g.restore()
      }
      if (a >= 2.9 && a < 3.75) {
        const u = ease((a - 2.9) / 0.85); g.save(); g.shadowColor = al(0.8); g.shadowBlur = 14
        for (let i = 0; i < 14; i++) { const u1 = u - (0.46 * i) / 14, u0 = u - (0.46 * (i + 1)) / 14; if (u1 <= 0) break; const f = 1 - i / 14; g.globalAlpha = f * 0.22; g.lineWidth = 16 * f; seg(Math.max(0, u0), u1, 3); g.globalAlpha = f * 0.95; g.lineWidth = 6 * f + 1; seg(Math.max(0, u0), u1, 3) }
        g.restore(); const q = B(u), q2 = B(Math.min(1, u + 0.02)), dx = q2[0] - q[0]
        note(q[0], q[1], Math.atan2(q2[1] - q[1], Math.abs(dx) || 1e-6) * (dx >= 0 ? 1 : -1) * 0.6, Math.min(1, (a - 2.9) / 0.15))
      }
      if (a >= 3.75 && a < 4.4) {
        const k = (a - 3.75) / 0.65, e = 1 - Math.pow(1 - k, 3); g.save(); g.globalAlpha = 1 - k; g.lineWidth = 2.5; g.beginPath(); g.arc(hx, hy, p.w * 0.16 + e * p.w * 0.28, 0, 6.2832); g.stroke(); g.lineWidth = 2
        for (let i = 0; i < 10; i++) { const an = (i / 10) * 6.2832 + s.t0, r0 = p.w * 0.24 + e * p.w * 0.2, r1 = r0 + 12 * (1 - k); g.beginPath(); g.moveTo(hx + Math.cos(an) * r0, hy + Math.sin(an) * r0); g.lineTo(hx + Math.cos(an) * r1, hy + Math.sin(an) * r1); g.stroke() }
        g.restore()
      }
      if (a >= 5.3 && a < 6) {
        const u = 1 - ease((a - 5.3) / 0.7); g.save()
        for (let i = 0; i < 8; i++) { const u0 = u + (0.22 * i) / 8, u1 = u + (0.22 * (i + 1)) / 8; if (u0 >= 1) break; g.globalAlpha = (1 - i / 8) * 0.7; g.lineWidth = 3 * (1 - i / 10); seg(u0, Math.min(1, u1), 3) }
        const q = B(u); g.globalAlpha = 1; g.shadowColor = al(0.8); g.shadowBlur = 12; g.fillStyle = COL; g.beginPath(); g.arc(q[0], q[1], 6, 0, 6.2832); g.fill(); g.shadowBlur = 0; g.fillStyle = '#fff'; g.beginPath(); g.arc(q[0], q[1], 2.4, 0, 6.2832); g.fill(); g.restore()
      }
    }

    /* -------- nickname tags: nearest wins when two would overlap -------- */
    let labTick = 0
    const layoutLabels = () => {
      const vis: { x: number; y: number; p: P }[] = []
      const order = [...P].sort((a, b) => Number(b.m.self) - Number(a.m.self) || Number(b.isNew) - Number(a.isNew) || b.depth - a.depth)
      for (const p of order) {
        const x = p.px, y = TOP + (BH * p.t) / 100 - p.h / 2
        const must = p.m.self || p.isNew || p.state !== 'walk'
        const ok = must || (p.depth > 0.18 && x > 30 && x < W - 30 && vis.every((v) => Math.abs(v.x - x) > 92 * K || Math.abs(v.y - y) > 26))
        if (ok) vis.push({ x, y, p })
        p.lab.classList.toggle('off', !ok)
      }
    }

    let mx = 0, tmx = 0
    const onMove = (e: PointerEvent) => { tmx = (e.clientX - root.getBoundingClientRect().left) / W - 0.5 }
    addEventListener('pointermove', onMove)

    function tick(now: number, dt: number, draw: boolean) {
      mx += (tmx - mx) * Math.min(1, dt * 4)
      // keep the crowd size in step with the screen and the member list
      const want = target()
      if (P.length < want) { const nm = nextMember(); if (nm) build(nm) }
      else if (P.length > want) { const p = P.find((x) => x.state === 'walk' && x !== cardFor); if (p) { P.splice(P.indexOf(p), 1); p.el.remove() } }
      for (const p of P) {
        if (p.state === 'stay' && now > p.until) { p.state = 'walk'; setImg(p, 'walk') }
        const tv = p.state === 'walk' ? 1 : p.state === 'locked' ? 0.45 : 0
        p.v += (tv - p.v) * Math.min(1, dt * 5)
        p.x += p.dir * p.speed * p.v * dt
        if ((p.x > 111 || p.x < -11) && p.state === 'walk') place(p, false)
        const sw = Math.sin(now * Math.PI * p.f + p.ph)
        p.bob = -Math.abs(sw) * (1.2 + 2 * p.depth) * p.v
        p.px = (p.x / 100) * W - mx * p.depth * W * 0.02
        if (draw) p.pe.style.transform = `translate3d(${(p.px - p.w / 2).toFixed(1)}px,${(-p.h / 2 + p.bob).toFixed(1)}px,0) rotate(${(sw * 0.6 * p.v).toFixed(2)}deg)`
      }
      if (draw && (labTick++ % 6 === 0)) layoutLabels()
      if (cardFor && draw) placeCard()
      if (now >= nextAt) start(now)
      if (draw) g.clearRect(0, 0, W, H)
      for (const s of S) {
        if (!s.p) continue
        const a = now - s.t0, p = s.p, d = s.d!
        if (s.st < 1 && a >= 0.9) {
          s.st = 1
          if (d.hello) { s.box.className = 'tbox hello'; s.box.textContent = d.hello; setImg(p, 'wave'); bump(1.18); hit('p1') }
          else { s.box.className = 'tbox'; s.box.innerHTML = `<span class="tg route">${esc(d.tag)}</span>@${esc(p.m.nickname)}` }
          pop(s.box, true)
        }
        if (s.st < 2 && a >= 1.8) { s.st = 2; comp = { d, t0: now, n: -1 }; clab.textContent = d.label; ctxt.textContent = ''; pop(cbox, true) }
        if (s.st < 3 && a >= 2.9) { s.st = 3; if (comp && comp.d === d) { pop(cbox, false); comp = null } bump(1.16); if (!d.hello) hit('p2') }
        if (s.st < 4 && a >= 3.75) { s.st = 4; p.state = 'read'; p.reached = true; if (!p.isNew) p.img.style.filter = `drop-shadow(0 0 12px ${al(0.55)})`; hop(p); setImg(p, 'wave') }
        if (s.st < 5 && a >= 4.45) { s.st = 5; flip(s) }
        if (s.st < 6 && a >= 6) { s.st = 6; bump(1.1) }
        if (s.st < 7 && a >= 6.7) {
          s.st = 7; pop(s.box, false); p.state = 'walk'; p.el.style.zIndex = String(p.t | 0); p.img.style.transform = `scaleX(${p.dir})`; setImg(p, 'walk')
          if (!p.isNew && !p.m.self) p.img.style.filter = fade(p)
        }
        if (a >= 7.1) { s.p = null; continue }
        if (draw) {
          const [hx, hy] = head(p); s.hx = hx; s.ty = hy - p.h * 0.2 - 18
          let lift = 0
          for (const o of S) if (o !== s && o.p && o.t0 < s.t0 && Math.abs(o.hx - hx) < 320 && Math.abs(o.ty - s.ty) < 46) lift = -46
          s.ly += (lift - s.ly) * Math.min(1, dt * 8)
          s.tip.style.transform = `translate(${hx.toFixed(1)}px,${(s.ty + s.ly).toFixed(1)}px)`
          drawReach(s, a, now, hx, hy)
        }
      }
      if (comp && comp.d) { const line = comp.d.line, n = Math.ceil(Math.min(1, (now - comp.t0) / 0.9) * line.length); if (n !== comp.n) { comp.n = n; ctxt.textContent = line.slice(0, n) } }
    }

    /* -------- API for React: welcomes and "find my character" -------- */
    let clock = 0
    api.current = {
      welcome(m) {
        if (P.some((p) => p.m.id === m.id)) return
        priority.unshift(m)
        // make room right away: the walker farthest from the centre steps aside
        const p = [...P].filter((x) => x.state === 'walk' && x !== cardFor).sort((a, b) => Math.abs(b.x - 50) - Math.abs(a.x - 50))[0]
        if (p) place(p, false)
      },
      findMe() {
        const me = peopleRef.current.find((x) => x.self); if (!me) return false
        let p = P.find((x) => x.m.id === me.id)
        if (!p) { p = [...P].filter((x) => x.state === 'walk').sort((a, b) => Math.abs(a.x - 50) - Math.abs(b.x - 50))[0]; if (!p) return false; place(p, true, { m: me, isNew: false }) }
        p.x = 50 + (rnd() - 0.5) * 16; p.state = 'stay'; p.until = clock + 6; setImg(p, 'wave'); hop(p); p.el.style.zIndex = '150'
        showCard(p)
        window.setTimeout(() => p && hideCard(p), 4500)
        return true
      },
    }

    let raf = 0, running = false, inView = true
    let last = performance.now()
    const loop = (ms: number) => { const dt = Math.min(0.25, Math.max(0, (ms - last) / 1000)); last = ms; clock += dt; tick(clock, dt, true); raf = requestAnimationFrame(loop) }
    const resume = () => { if (running || frozen || !inView || document.hidden) return; running = true; last = performance.now(); raf = requestAnimationFrame(loop) }
    const pause = () => { running = false; cancelAnimationFrame(raf) }
    const io = new IntersectionObserver(([e]) => { inView = e.isIntersecting; if (inView) resume(); else pause() })
    io.observe(root)
    const onVis = () => (document.hidden ? pause() : resume())
    document.addEventListener('visibilitychange', onVis)

    if (frozen) {
      let i = 0
      for (; i < 1500; i++) { tick(i / 60, 1 / 60, false); if (i > 420 && S.filter((s) => s.p).length > 1 && S.some((s) => s.p && i / 60 - s.t0 > 3.32 && i / 60 - s.t0 < 3.4)) break }
      tick(i / 60, 0, true); layoutLabels(); $('.p1').classList.add('lit')
    } else {
      animate(root.querySelectorAll('h1 .w'), { opacity: [0, 1], y: [28, 0], filter: ['blur(10px)', 'blur(0px)'] }, { duration: 0.9, ease: [0.2, 0.7, 0.2, 1], delay: stagger(0.07) })
      animate(root.querySelectorAll('.kick,.lead,.ctas,.meta'), { opacity: [0, 1], y: [16, 0] }, { duration: 0.8, ease: [0.2, 0.7, 0.2, 1], delay: stagger(0.1, { startDelay: 0.25 }) })
      animate(btile, { scale: [0, 1] }, { type: 'spring', stiffness: 300, damping: 16, delay: 0.6 })
      animate(crowd, { opacity: [0, 1] }, { duration: 0.9 })
      resume()
    }

    return () => {
      pause(); ro.disconnect(); io.disconnect(); removeEventListener('pointermove', onMove)
      document.removeEventListener('visibilitychange', onVis); document.removeEventListener('pointerdown', onDocDown)
      S.forEach((s) => s.tip.remove()); crowd.innerHTML = ''; api.current = null
    }
  }, [hasPeople, lang])

  const nav = [
    { to: '/', mn: 'Нүүр', en: 'Home' },
    { to: '/about', mn: 'Тэнхимийн тухай', en: 'Department' },
    { to: '/news', mn: 'Мэдээ мэдээлэл', en: 'News' },
    { to: '/opportunities', mn: 'Боломжууд', en: 'Opportunities' },
    { to: '/community', mn: 'Community', en: 'Community' },
    { to: '/clubs', mn: 'Клуб', en: 'Clubs' },
  ]

  return (
    <div ref={ref} className={`rch ${className}`}>
      <style>{CSS}</style>
      <div className="bg" aria-hidden="true">
        <i className="b1" /><i className="b2" /><i className="b3" /><i className="b4" />
        <div className="dome" />
        <svg className="grain"><filter id="rch-n"><feTurbulence type="fractalNoise" baseFrequency=".8" numOctaves={2} stitchTiles="stitch" /><feColorMatrix type="saturate" values="0" /></filter><rect width="100%" height="100%" filter="url(#rch-n)" /></svg>
      </div>

      <header className="nav">
        <div className="in">
          <Link to="/" aria-label="ISMD Student Hub — нүүр"><Logo /></Link>
          <nav className="links" aria-label={t('Үндсэн цэс', 'Main')}>
            {nav.map((n) => (
              <Link key={n.to} to={n.to} aria-current={n.to === '/' ? 'page' : undefined}>{lang === 'en' ? n.en : n.mn}</Link>
            ))}
          </nav>
          <div className="acts">
            {signedIn ? (
              <Link className="btn pri" to="/app">{t('Миний самбар', 'My dashboard')}</Link>
            ) : (
              <>
                <Link className="btn ghost hide-sm" to="/login">{t('Нэвтрэх', 'Sign in')}</Link>
                <Link className="btn pri" to="/join">{t('Нэгдэх', 'Join')}</Link>
              </>
            )}
            <button type="button" className="btn ghost burger" aria-expanded={menu} aria-label={t('Цэс', 'Menu')} onClick={() => setMenu((v) => !v)}>
              {menu ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>
        {menu ? (
          <div className="sheet">
            {nav.map((n) => (
              <Link key={n.to} to={n.to} onClick={() => setMenu(false)}>{lang === 'en' ? n.en : n.mn}</Link>
            ))}
            {!signedIn ? <Link to="/login" onClick={() => setMenu(false)}>{t('Нэвтрэх', 'Sign in')}</Link> : null}
          </div>
        ) : null}
      </header>

      <main className="hero">
        <span className="kick"><i />UFE · Information Systems Department</span>
        <h1>
          <span className="w">{t('Хугацаагаа', 'Know')}</span> <span className="w">{t('мэд,', 'your deadlines,')}</span>{' '}
          <span className="ph p1"><span className="w">{t('тохирохоо', 'find')}</span> <span className="w">{t('ол,', 'what fits,')}</span></span>{' '}
          <span className="ph p2"><em><span className="w">{t('хамт олонтойгоо', 'meet')}</span> <span className="w">{t('танилц.', 'your people.')}</span></em></span>
        </h1>
        <p className="lead">{t('Мэдээллийн системийн тэнхимийн оюутнуудад зориулсан сайт: зарлал, хугацаа, боломж, төсөл, асуулт асуух газар.', 'A site for students of the Information Systems Department: notices and deadlines, opportunities, projects, and a place to ask questions.')}</p>
        <div className="ctas">
          <Link className="btn pri" to={signedIn ? '/app/settings/character' : '/join'}>{t('Өөрийн дүрээ бүтээх', 'Create your character')}</Link>
          <Link className="btn" to="/community">{t('Community-тэй танилцах', 'Meet the community')}</Link>
        </div>
        <div className="meta">
          <span className="live" aria-live="polite">
            <i aria-hidden />
            <span><b ref={countRef}>{memberCount}</b> {t('гишүүн', 'members')}</span>
          </span>
          {newThisWeek > 0 ? <span>{t(`энэ 7 хоногт ${newThisWeek} шинэ`, `${newThisWeek} new this week`)}</span> : null}
          {self ? (
            <button type="button" onClick={() => api.current?.findMe()}>
              <Search size={14} aria-hidden /> {t('Миний дүр хаана?', 'Find my character')}
            </button>
          ) : null}
        </div>
      </main>

      <div className="mid" aria-hidden="true">
        <div className="beacon"><div className="btile">ISMD</div></div>
        <div className="compose"><div className="cen"><div className="cbox"><span className="lab" /><span className="txt" /><i className="caret" /></div></div></div>
      </div>
      <div className="crowd" aria-hidden="true" />
      <canvas className="fx" aria-hidden="true" />
      <div className="card" aria-hidden="true" />
      {people.some((p) => p.is_demo) ? (
        <div className="legend"><i aria-hidden />{t('Тасархай хүрээтэй нэр — жишээ (demo) дүр', 'Dashed tag — sample (demo) character')}</div>
      ) : null}
    </div>
  )
}

export default IsmdStudentCrowdHero
