import { useEffect, useRef } from 'react';
import type { EntranceBeat, EntrancePlan } from './murmuration/entrance-plan';

type Props = {
  plan: EntrancePlan;
  beat: EntranceBeat;
  still: boolean;
  landscape: HTMLCanvasElement | undefined;
};

function LakeView({landscape}: {landscape: HTMLCanvasElement}) {
  const surface = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    surface.current?.getContext('2d')?.drawImage(landscape, 0, 0);
  }, [landscape]);
  return <div className="entrance-view" aria-hidden="true">
    <canvas ref={surface} width={landscape.width} height={landscape.height}/>
  </div>;
}

export default function EntranceFilm({plan, beat, still, landscape}: Props) {
  const {intro} = plan;
  return <div className="entrance-frame" data-frame={beat} data-landscape={!!landscape || undefined}>
    <div className="entrance-introduction">
      <div className="entrance-name">
        <p className="entrance-greeting">Hi, I’m</p>
        <h2><span>Ashidu</span> <em>Dissanayake</em></h2>
      </div>
      <div className="entrance-excerpt" aria-live="polite">
        {(beat === 'profile' || still) && <div className="entrance-detail">
          <h3>{intro.headline}</h3>
          <p>{intro.description}</p>
          {!still && <p>{intro.detail}</p>}
        </div>}
        {(beat === 'welcome' || still) && <p className="entrance-welcome">Welcome to my portfolio.</p>}
      </div>
    </div>
    {landscape && !still && <LakeView landscape={landscape}/>}
  </div>;
}
