import { useEffect, useRef, useState, type FormEvent } from 'react';
import { projects } from './catalogue';
import { recognitions } from './recognition';

type GuideReply = {
  message: string;
  links: { title: string; href: string }[];
};

const guideTopics: Record<string, GuideReply> = {
  projects: {
    message: 'Start with HydraPath for flood-resilience research, or Shadow to see inference running on a wearable. The project index also covers databases, FPGA verification and backend work.',
    links: [{ title: 'HydraPath case study', href: '/work/hydrapath' }, { title: 'Shadow case study', href: '/work/shadow' }, { title: 'Full project index', href: '/#work' }]
  },
  recognition: {
    message: `The recognition archive has ${recognitions.length} entries. Team HydraPath received the SLAAI-ICAI Best Presenter Award, and Team Scope won Duothan 5.0. The archive also records finalist finishes and academic milestones.`,
    links: [{ title: 'Open recognition archive', href: '/#recognition' }, { title: 'Official IEEEXtreme leaderboard', href: 'https://ieeextreme.org/ieeextreme-18-0-ranking/' }]
  },
  research: {
    message: 'In the HydraPath team’s comparison, the model with the best overall segmentation score also missed flooded roads most often by marking them open. Ashidu’s hardware contribution is a roadside water-level and rainfall node.',
    links: [{ title: 'Research feature', href: '/#research' }, { title: 'University announcement', href: 'https://cse.mrt.ac.lk/achievements/slaai-icai2026-3' }]
  },
  experience: {
    message: 'Ashidu worked on API Manager at WSO2 from November 2025 to May 2026. He teaches embedded systems and robotics at RYSERA, supported Computer Architecture practicals, and serves as KESS Secretary.',
    links: [{ title: 'Experience and community', href: '/#about' }, { title: 'Merged WSO2 contribution', href: 'https://github.com/wso2/testgrid-jenkins-library/pull/286' }]
  },
  contact: {
    message: 'You can reach Ashidu by email or LinkedIn. His public engineering work is on GitHub.',
    links: [
      { title: 'Email Ashidu', href: 'mailto:ashidu.22@cse.mrt.ac.lk' },
      { title: 'LinkedIn profile', href: 'https://www.linkedin.com/in/ashidu-dissanayake-2b3609279/' },
      { title: 'GitHub profile', href: 'https://github.com/ashiduDissanayake' }
    ]
  }
};

const prompts = [
  ['projects', 'Where should I start?'],
  ['recognition', 'What has Ashidu won?'],
  ['research', 'What does HydraPath study?'],
  ['experience', 'Where has Ashidu worked?'],
  ['contact', 'How can I reach Ashidu?']
] as const;

function matchReply(question: string): GuideReply {
  const words = question.normalize('NFKC').toLowerCase();
  const award = recognitions.find(item => words.includes(item.id.replaceAll('-', ' ')) ||
    (item.id.length > 5 && words.includes(item.id)));
  if (award && /award|win|result|prize|position|rank|final|dean|duothan|devthon|xtreme/i.test(words)) {
    return { message: `${award.result} at ${award.title} (${award.year}). ${award.description}`,
      links: [{ title: award.source.label, href: award.source.url }, { title: 'All recognitions', href: '/#recognition' }] };
  }

  const project = projects.find(item => words.includes(item.slug) || words.includes(item.title.toLowerCase()));
  if (project) return { message: project.summary, links: [{ title: 'Read ' + project.title, href: '/work/' + project.slug }] };
  if (/hire|email|reach|contact|linkedin|connect/.test(words)) return guideTopics.contact;
  if (/research|conference|paper|publish|uav|flood/.test(words)) return guideTopics.research;
  if (/recogn|award|rank|finalist|competiti|champion|winner|troph|won/.test(words)) return guideTopics.recognition;
  if (/experience|work(ed|ing)|intern|wso2|education|teach|lectur|background|university|rysera|about|who is ashidu/.test(words)) return guideTopics.experience;
  if (/project|build|built|portfolio|start|engineer|embedded/.test(words)) return guideTopics.projects;
  return {
    message: 'Try a project name, an award such as Duothan, or a topic like research, teaching, or contact.',
    links: [{ title: 'See all projects', href: '/#work' }, { title: 'See all recognitions', href: '/#recognition' }]
  };
}

export function Guide({ open, setOpen }: { open: boolean; setOpen: (value: boolean) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [coverVisible, setCoverVisible] = useState(location.pathname === '/');
  const [question, setQuestion] = useState('');
  const [reply, setReply] = useState<{ question: string; result: GuideReply }>();
  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  useEffect(() => {
    const cover = document.getElementById('top');
    if (!cover) return;
    if (!('IntersectionObserver' in window)) { setCoverVisible(false); return; }
    const observer = new IntersectionObserver(([entry]) => {
      setCoverVisible(entry.intersectionRatio > .22);
    }, { threshold: [.22] });
    observer.observe(cover);
    return () => observer.disconnect();
  }, []);

  function ask(event: FormEvent) {
    event.preventDefault();
    const value = question.trim();
    if (!value) return;
    setReply({ question: value, result: matchReply(value) });
    setQuestion('');
  }

  return <>
    <button type="button" className="guide-dock" hidden={coverVisible} onClick={() => setOpen(true)} aria-haspopup="dialog">
      <img src="/media/ashidu-guide.webp" width="44" height="44" alt=""/>
      <span>Ask the guide</span>
    </button>
    <dialog ref={dialog} className="guide-dialog" aria-labelledby="guide-title" onClose={() => setOpen(false)}>
      <div className="guide-head">
        <div className="guide-portrait"><img src="/media/ashidu-guide.webp" width="110" height="110" alt="Illustrated avatar of Ashidu"/></div>
        <div><p className="eyebrow">Portfolio guide</p><h2 id="guide-title">Find your way around.</h2></div>
        <button type="button" className="guide-close" onClick={() => setOpen(false)} aria-label="Close portfolio guide" autoFocus>×</button>
      </div>
      <div className="guide-body">
        <div className="guide-prompts" role="group" aria-label="Suggested questions">
          {prompts.map(([key, label]) => <button key={key} type="button"
            onClick={() => setReply({ question: label, result: guideTopics[key] })}>{label}</button>)}
        </div>
        <div className="guide-reply" aria-live="polite" aria-atomic="true">
          {reply ? <><p className="asked">{reply.question}</p><p>{reply.result.message}</p>
            <ul>{reply.result.links.map(link => <li key={link.href}>
              <a href={link.href.startsWith('/#') && location.pathname === '/' ? link.href.slice(1) : link.href}
                onClick={() => setOpen(false)}>{link.title}<span aria-hidden="true">→</span></a>
            </li>)}</ul></> : <p>Ask about Ashidu’s projects, awards, research, or experience.</p>}
        </div>
        <form className="guide-form" onSubmit={ask}>
          <label className="sr-only" htmlFor="guide-question">Your question</label>
          <input id="guide-question" value={question} onChange={event => setQuestion(event.target.value)}
            maxLength={160} placeholder="Try “Tell me about Shadow”" autoComplete="off"/>
          <button type="submit">Ask</button>
        </form>
      </div>
    </dialog>
  </>;
}
