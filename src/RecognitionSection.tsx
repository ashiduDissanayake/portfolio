import { useState } from 'react';
import { recognitionGroups, recognitions, type Recognition, type RecognitionGroup } from './recognition';

function Source({ item }: { item: Recognition }) {
  return <a className="recognition-source" href={item.source.url}>{item.source.label}<span aria-hidden="true">→</span></a>;
}

function Spotlight({ item, className }: { item: Recognition; className: string }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  return <article className={'recognition-spotlight ' + className} id={item.id}>
    {item.photo && !photoFailed ? <figure>
      <img src={item.photo.src} alt={item.photo.alt} loading="lazy" decoding="async" onError={() => setPhotoFailed(true)}/>
      <figcaption>{item.photo.credit}</figcaption>
    </figure> : <div className="award-type" aria-hidden="true">{item.year}<span /></div>}
    <div className="spotlight-copy">
      <p className="eyebrow">{item.year} · {item.group}</p>
      <h3>{item.result}</h3>
      <p className="spotlight-title">{item.title}</p>
      <p>{item.description}</p>
      <Source item={item}/>
    </div>
  </article>;
}

export default function RecognitionSection() {
  const [category, setCategory] = useState<RecognitionGroup | ''>('');
  const [first, second, ...archive] = recognitions;
  const rows = (category ? recognitions.filter(item => item.group === category) : archive).sort((a, b) => b.year - a.year);

  return <section id="recognition" className="recognition-section" aria-labelledby="recognition-title">
    <div className="wrap foreground">
      <div className="recognition-heading">
        <div><p className="eyebrow">Awards, rankings &amp; milestones</p><h2 id="recognition-title">Recognition<span>.</span></h2></div>
        <p>{recognitions.length} entries spanning research, competitive programming, team projects, and academics.</p>
      </div>
      {!category && <div className="recognition-spotlights">
        <Spotlight item={first} className="conference-award"/><Spotlight item={second} className="hackathon-award"/>
      </div>}
      <div className="recognition-controls" role="group" aria-label="Filter recognitions">
        {(['', ...recognitionGroups] as const).map(group => <button type="button" key={group}
          aria-pressed={category === group} onClick={() => setCategory(group)}>{group || 'All recognitions'}</button>)}
      </div>
      <p className="sr-only" role="status">{category ? rows.length : recognitions.length} recognitions shown</p>
      <ul className="recognition-records">
        {rows.map(item => <li id={item.id} key={item.id}>
          <span className="record-year">{item.year}</span>
          <div className="record-content"><p>{item.result}</p><h3>{item.title}</h3><p className="record-description">{item.description}</p></div>
          <Source item={item}/>
        </li>)}
      </ul>
    </div>
  </section>;
}
