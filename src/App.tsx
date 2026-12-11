import { useEffect, useLayoutEffect, useState } from 'react';
import { projects, tracks, type Detail, type Project } from './catalogue';
import RecognitionSection from './RecognitionSection';
import Companion from './Companion';
import MurmurationHero from './MurmurationHero';
import WeatherControls from './murmuration/WeatherControls';
import { sceneConditions, type Conditions } from './murmuration/conditions';
import { lakeStory } from './lake-story';

const github = 'https://github.com/ashiduDissanayake';
const linkedin = 'https://www.linkedin.com/in/ashidu-dissanayake-2b3609279/';
const email = 'mailto:ashidu.22@cse.mrt.ac.lk';
const paper = 'https://cse.mrt.ac.lk/achievements/slaai-icai2026-3';
const motionQuery = '(prefers-reduced-motion: reduce)';
const projectLink = (slug: string) => '/work/' + slug;

const Chevron = ({ diagonal = false }: { diagonal?: boolean }) =>
  <span className={diagonal ? "chevron diagonal" : "chevron"} aria-hidden="true"><i/></span>;

function Header({ isCase, moving, onMotion, onWeather }: {
  isCase:boolean;moving:boolean;onMotion:()=>void;onWeather:(conditions:Conditions)=>void;
}) {
  return <header className="mast">
    <a className="brand" href={isCase ? '/' : '#top'} aria-label="Ashidu Dissanayake, home">
      <span className="mark" aria-hidden="true"><i/><i/><i/></span><span>Ashidu<br/>Dissanayake</span>
    </a>
    <nav aria-label="Portfolio">
      {['Work', 'Recognition', 'Research', 'About', 'Contact'].map(section =>
        <a key={section} href={(isCase ? '/' : '') + '#' + section.toLowerCase()}>{section}</a>)}
    </nav>
    <div className="mast-actions">
      {!isCase&&<WeatherControls onConditions={onWeather}/>}
      <button className="motion" type="button" aria-pressed={!moving}
        aria-label={moving ? 'Pause motion' : 'Resume motion'} onClick={onMotion}><i/>Motion</button>
    </div>
  </header>;
}

function ProjectSchematic({ mode }: { mode: 'hydrapath' | 'shadow' }) {
  return <svg className="schematic" viewBox="0 0 600 450" aria-hidden="true" fill="none">
    {mode === 'hydrapath' ? <g>
      <path d="M110 331h380M111 343h379M351 115v215m13 0V174l50 0m0-22h-50v-26m-13 26h-35m0 22h35m45 0v14h21v-14M321 330v-102l-17-31h-81l-18 31v102m23-95h71v72h-71v-72m17 19h37m-37 16h25m-25 18h37"/>
      <path d="M164 294q19-17 37 0m-50 18q26-17 50 0m8 17h28M404 210v17m-13 1 8 14m20-10-8 15m-14 13-4 11"/>
      <path d="M347 113h21v43h-21zm-40 36h117v24H307zm-105 187h125m8 0h44"/>
    </g> : <g>
      <path d="M180 158h240a23 23 0 0 1 23 23v88a23 23 0 0 1-23 23H180a23 23 0 0 1-23-23v-88a23 23 0 0 1 23-23Z M184 176h232v98H184z M157 187h-23q-17 0-17 19v38q0 19 17 19h23m286-76h23q17 0 17 19v38q0 19-17 19h-23"/>
      <path d="M191 231h50l16-17 14 23 22-37 16 68 19-44 11 10 15-9h54"/>
    </g>}
  </svg>;
}

const chapters = [
  { slug: 'hydrapath' as const, intro: 'Can we tell which roads are safe to use during a flood?', title: 'Measure what the map misses.', facts: ['Water level and rainfall at the roadside', 'Ground readings alongside forecasts and UAV imagery'], figure: 'Roadside sensor · concept study' },
  { slug: 'shadow' as const, intro: 'Can a wearable run its own inference?', title: 'Think closer to the signal.', facts: ['WESAD-trained model in C on ESP32-S3', 'Stress events sent over BLE to a SwiftUI macOS app'], figure: 'Wearable and waveform · concept study' }
];

function Featured({ chapter }: { chapter: typeof chapters[number] }) {
  const item = projects.find(p => p.slug === chapter.slug)!;
  return <article className={'feature feature-' + item.slug} id={item.slug}>
    <div className="feature-copy foreground">
      <p className="micro">{item.type} <span className="dot"/> {item.note}</p>
      <h3>{item.title}</h3>
      <p className="feature-question">{chapter.intro}</p>
      <ul className="feature-facts">{chapter.facts.map(fact => <li key={fact}>{fact}</li>)}</ul>
      <a className="button" href={projectLink(item.slug)}>Read case study <Chevron diagonal/></a>
    </div>
    <figure className="plate">
      <div className="plate-grid" aria-hidden="true"></div>
      <div className="plate-frame" data-assembly={item.slug}>
        <ProjectSchematic mode={chapter.slug}/>
      </div>
      <figcaption>{chapter.figure}</figcaption>
    </figure>
    <div className="feature-line foreground"><p>{chapter.title}</p>
      <a href={item.slug === 'hydrapath' ? '#shadow' : '#hydrapath'}>
        {item.slug === 'hydrapath' ? 'Next · Shadow' : 'Previous · HydraPath'}
      </a>
    </div>
  </article>;
}

function Archive() {
  const [track, setTrack] = useState('');
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<Project[]>(projects);
  useEffect(() => {
    const controller = new AbortController();
    const q = query.normalize('NFKC').trim().toLowerCase();
    const filterLocally = () => projects.filter(p => (!track || p.track === track) &&
      (!q || [p.title, p.track, p.note, p.summary, ...p.tools].join(' ').toLowerCase().includes(q)));
    setItems(filterLocally());
    const params = new URLSearchParams();
    if (track) params.set('track', track);
    if (q) params.set('q', q);
    const delay = window.setTimeout(async () => {
      try {
        const response = await fetch('/api/projects?' + params, { signal: controller.signal });
        if (!response.ok) return;
        const result = await response.json() as { items: Project[] };
        if (!controller.signal.aborted && Array.isArray(result.items)) setItems(result.items);
      } catch {
        // The catalogue is bundled as a fallback for an unavailable connection.
      }
    }, 170);
    return () => { clearTimeout(delay); controller.abort(); };
  }, [track, query]);
  return <div className="archive foreground">
    <div className="archive-heading"><h3>Project index</h3>
      <label className="search"><span className="sr-only">Search projects</span><i/><input type="search" value={query} maxLength={100}
        onChange={event => setQuery(event.target.value)} placeholder="Search projects"/></label>
    </div>
    <div className="filters" role="group" aria-label="Filter projects">
      {['', ...tracks].map(t => <button type="button" key={t} aria-pressed={track === t} onClick={() => setTrack(t)}>{t || 'All'}</button>)}
    </div>
    <p className="sr-only" role="status" aria-live="polite">{items.length} projects</p>
    {items.length === 0 ? <p className="empty">No projects match. Try another search or filter.</p> :
      <ul className="archive-list">{items.map(p => <li key={p.slug}><a href={projectLink(p.slug)}>
        <strong>{p.title}</strong><span>{p.note}</span><span className="archive-summary">{p.summary}</span><Chevron diagonal/>
      </a></li>)}</ul>}
  </div>;
}

function Work() {
  return <section id="work" className="work">
    <div className="wrap">
      <div className="section-lead foreground"><p className="micro"><span className="cue"/>Selected work</p>
        <h2>Systems that<br/><em>sense&nbsp;change.</em></h2>
        <p className="lead-summary">Two projects about observing a changing world, one at a roadside and one on a wrist.</p>
      </div>
      {chapters.map(chapter => <Featured key={chapter.slug} chapter={chapter}/>)}
      <Archive/>
    </div>
  </section>;
}

function LakeStory() {
  return <section className="lake-story" aria-labelledby="lake-story-title">
    <div className="wrap lake-story-layout">
      <h2 id="lake-story-title">{lakeStory.title}</h2>
      <div className="lake-story-copy">
        {lakeStory.paragraphs.map(paragraph=><p key={paragraph}>{paragraph}</p>)}
        <a className="text-link" href="#work">Explore the work</a>
      </div>
    </div>
  </section>;
}

function Research() {
  return <section id="research" className="research">
    <div className="research-image" aria-hidden="true"/>
    <div className="wrap research-layout foreground">
      <div className="research-title">
        <p className="micro"><span className="cue"/>Research</p>
        <h2>The error<br/><em>that matters.</em></h2>
      </div>
      <article className="research-paper">
        <p className="micro">SLAAI International Conference on AI · 2026</p>
        <h3>A Road State Error Taxonomy for Flood Road Segmentation in UAV Imagery</h3>
        <p>In our FloodNet comparison, the configuration with the strongest overall segmentation score also most often marked flooded roads as open. That error matters when someone has to decide whether a road is safe.</p>
        <p className="award"><span className="cue"/>Best Presenter Award · Core AI and Machine Learning</p>
        <a className="text-link" href={paper}>Read the university announcement <Chevron diagonal/></a>
      </article>
    </div>
  </section>;
}

function About() {
  const experience = [
    { when: 'Nov 2025 – May 2026', title: 'Software engineering intern · WSO2', text: 'Worked on Java/JDBC migration-readiness tooling and helped enable four API Manager deployment test profiles to run in parallel.', url: 'https://github.com/wso2/testgrid-jenkins-library/pull/286', link: 'Merged TestGrid work' },
    { when: 'Since Jan 2026', title: 'Embedded systems & robotics lecturer · RYSERA', text: 'Teach embedded systems and robotics through practical projects.' },
    { when: 'In24-S3-CS2053', title: 'Computer Architecture teaching assistant · Moratuwa', text: 'Supported practical sessions in computer architecture.' },
    { when: 'Since Aug 2026', title: 'Secretary · KESS', text: 'Support the Kegalle Engineering Students’ Society and contributed to its website.', url: 'https://github.com/Kasun333/Kess/pull/2', link: 'Website contribution' }
  ];
  return <section id="about" className="about">
    <div className="wrap about-layout foreground">
      <div className="about-copy">
        <p className="micro"><span className="cue"/>About</p>
        <h2>Curiosity<br/><em>in the field.</em></h2>
        <p>A small bird shifting its feet on a branch makes me think about feedback. I’m interested in the same question in hardware and software: what can a system notice, and how should it respond?</p>
        <p>I study Computer Science and Engineering at the University of Moratuwa, with graduation expected in 2027.</p>
        <figure className="observation">
          <img src="https://upload.wikimedia.org/wikipedia/commons/9/98/Flickr_-_Rainbirder_-_Ceylon_White-eye_%28Zosterops_ceylonensis%29.jpg"
            width="795" height="533" alt="Sri Lanka white-eye perched on a branch in Hakgala Botanical Gardens" loading="lazy" referrerPolicy="no-referrer"/>
          <figcaption>Sri Lanka white-eye · <a href="https://commons.wikimedia.org/wiki/File:Flickr_-_Rainbirder_-_Ceylon_White-eye_(Zosterops_ceylonensis).jpg">Steve Garvie</a> · <a href="https://creativecommons.org/licenses/by-sa/2.0/">CC BY-SA 2.0</a></figcaption>
        </figure>
      </div>
      <div>
        <h3>Experience &amp; community</h3>
        <ol className="timeline">{experience.map(x => <li key={x.title}>
          <p className="micro">{x.when}</p><h4>{x.title}</h4><p>{x.text}</p>
          {x.url && <a className="text-link" href={x.url}>{x.link} <Chevron diagonal/></a>}
        </li>)}</ol>
        <a className="text-link about-recognition" href="#recognition">Browse recognition <Chevron diagonal/></a>
      </div>
    </div>
  </section>;
}

function Contact({ isCase }: { isCase: boolean }) {
  return <footer id="contact" className="contact">
    <div className="wrap foreground">
      <p className="micro"><span className="cue"/>Contact</p>
      <h2>Let’s compare<br/><em>notes.</em></h2>
      <div className="contact-links">
        <a className="button" href={email}>Email me <Chevron diagonal/></a>
        <a className="text-link" href={github}>GitHub <Chevron diagonal/></a>
        <a className="text-link" href={linkedin}>LinkedIn <Chevron diagonal/></a>
      </div>
      <div className="footer-row"><span>Ashidu Dissanayake · Sri Lanka</span><a href={isCase ? '/' : '#top'}>{isCase ? 'Portfolio' : 'Back to top'}</a></div>
    </div>
  </footer>;
}

type CasePayload = { item: Detail; related: Project[] };
function CasePage({ slug }: { slug: string }) {
  const [data, setData] = useState<CasePayload>();
  const [state, setState] = useState<'loading'|'missing'|'error'>('loading');
  const [attempt, retry] = useState(0);
  const summary = projects.find(p => p.slug === slug);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/projects/' + encodeURIComponent(slug), { signal: controller.signal }).then(async response => {
      if (response.status === 404) {
        setState('missing');
        return;
      }
      if (!response.ok) throw new Error('Project request failed');
      setData(await response.json());
    }).catch(() => { if (!controller.signal.aborted) setState('error'); });
    return () => controller.abort();
  }, [slug, attempt]);
  useEffect(() => { if (summary) document.title = summary.title + ' — Ashidu Dissanayake'; }, [summary]);
  const project = data?.item ?? summary;
  const art = slug === 'hydrapath' || slug === 'shadow' ? slug : null;
  return <main id="main" tabIndex={-1} className="case">
    <div className="wrap">
      <a href="/#work" className="back">Back to work</a>
      <div className={art ? 'case-head case-with-art' : 'case-head'}>
        <div className="case-intro">
          <p className="micro">{project?.type ?? 'Selected work'}</p>
          <h1>{project?.title ?? 'Project unavailable'}</h1>
          {project && <p>{project.summary}</p>}
        </div>
        {art && <figure className={'case-plate case-plate-' + art}>
          <ProjectSchematic mode={art}/><figcaption>Concept illustration</figcaption>
        </figure>}
      </div>
      {data ? <div className="case-body" id="case-notes">
        <aside><p className="micro">Project question</p><h2>{data.item.question}</h2>
          {data.item.tools.length > 0 && <ul className="stack">{data.item.tools.map(tool => <li key={tool}>{tool}</li>)}</ul>}
        </aside>
        <div className="case-notes">
          {data.item.contribution.map(note => <section key={note.title}><h3>{note.title}</h3><p>{note.text}</p></section>)}
          {data.item.evidence.length > 0 && <section className="evidence"><h3>Evidence</h3>
            {data.item.evidence.map(e => <a key={e.url} className="text-link" href={e.url}>{e.label} <Chevron diagonal/></a>)}</section>}
          {data.related.length > 0 && <section><h3>Related work</h3>
            <ul className="related">{data.related.map(p => <li key={p.slug}><a href={projectLink(p.slug)}>{p.title} <Chevron diagonal/></a></li>)}</ul></section>}
        </div>
      </div> : state === 'error' ? <p role="status">The full case study couldn’t load. <button type="button" onClick={() => {setState('loading'); retry(x => x + 1);}}>Try again</button></p>
        : <p role="status">{state === 'missing' ? 'That project is unavailable.' : 'Loading the case study…'}</p>}
    </div>
  </main>;
}

export default function App() {
  const path = window.location.pathname;
  const slug = path.startsWith('/work/') ? path.split('/')[2] : '';
  const [moving, setMoving] = useState(() => !matchMedia(motionQuery).matches);
  const [weather,setWeather]=useState(()=>sceneConditions(new Date(),'local'));
  useLayoutEffect(() => {
    const hash = location.hash.slice(1);
    if (!slug && hash) document.getElementById(hash)?.scrollIntoView({ behavior: 'instant' });
  }, [slug]);
  useEffect(() => {
    const preference = matchMedia(motionQuery);
    const update = (event: MediaQueryListEvent) => setMoving(!event.matches);
    preference.addEventListener('change', update);
    return () => preference.removeEventListener('change', update);
  }, []);
  useEffect(() => {
    if (slug || !moving) return;
    const canvas = document.querySelector<HTMLCanvasElement>('#flight');
    if (!canvas) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    void import('./flight').then(({ mountFlight }) => {
      if (!cancelled) cleanup = mountFlight(canvas);
    }).catch(() => { /* The schematic and site content remain available. */ });
    return () => { cancelled = true; cleanup?.(); };
  }, [moving, slug]);
  useEffect(() => {
    document.documentElement.classList.toggle('motion-off', !moving);
  }, [moving]);
  return <>
    <a href="#main" className="skip">Skip to content</a>
    {!slug&&<MurmurationHero moving={moving} weather={weather}/>}
    <Header isCase={!!slug} moving={moving} onMotion={()=>setMoving(x=>!x)} onWeather={setWeather}/>
    <Companion moving={moving} onCase={!!slug}/>
    {!slug && <canvas id="flight" aria-hidden="true"/>}
    {slug ? <CasePage slug={slug}/> : <main id="main" tabIndex={-1}><h1 className="sr-only">Ashidu Dissanayake</h1><LakeStory/><Work/><RecognitionSection/><Research/><About/></main>}
    <Contact isCase={!!slug}/>
  </>;
}
