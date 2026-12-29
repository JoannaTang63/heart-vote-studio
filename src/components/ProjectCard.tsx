import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ChevronDown, ChevronUp, LockKeyhole, Minus, Plus } from 'lucide-react';
import type { ProjectView } from '../../shared/types';
import { avatarTone, firstCharacter, formatNetScore, projectVibe } from '../utils';
import { ProjectArtwork } from './Artwork';
import { CloudFace, HeartFace, ParticleGlyph } from './CuteIcons';

interface ProjectCardProps {
  project: ProjectView;
  index: number;
  closed: boolean;
  pending: boolean;
  approvalsRemaining: number;
  negativesRemaining: number;
  onApprove: (projectId: number, approved: boolean) => Promise<boolean>;
  onNegative: (projectId: number, quantity: number) => Promise<boolean>;
  onNotify: (message: string, tone?: 'success' | 'info' | 'error') => void;
}

interface Burst {
  id: number;
  kind: 'heart' | 'cloud';
}

const PARTICLE_OFFSETS = Array.from({ length: 8 }, (_, index) => {
  const angle = (Math.PI * 2 * index) / 8 - Math.PI / 2;
  const distance = 52 + (index % 3) * 14;
  return {
    tx: `${Math.round(Math.cos(angle) * distance)}px`,
    ty: `${Math.round(Math.sin(angle) * distance)}px`,
    delay: `${(index % 3) * 24}ms`,
  };
});

export function ProjectCard({
  project,
  index,
  closed,
  pending,
  approvalsRemaining,
  negativesRemaining,
  onApprove,
  onNegative,
  onNotify,
}: ProjectCardProps) {
  const [bursts, setBursts] = useState<Burst[]>([]);
  const [shaking, setShaking] = useState(false);
  const [supportersExpanded, setSupportersExpanded] = useState(false);
  const timersRef = useRef(new Set<number>());

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      for (const timer of timers) window.clearTimeout(timer);
      timers.clear();
    };
  }, []);

  function schedule(callback: () => void, delay: number) {
    const timer = window.setTimeout(() => {
      timersRef.current.delete(timer);
      callback();
    }, delay);
    timersRef.current.add(timer);
  }

  function addBurst(kind: Burst['kind']) {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setBursts((current) => [...current.slice(-3), { id, kind }]);
    schedule(() => setBursts((current) => current.filter((item) => item.id !== id)), 920);
  }

  function triggerShake() {
    setShaking(true);
    schedule(() => setShaking(false), 420);
  }

  async function handleApprovalClick() {
    if (closed || pending) return;
    if (!project.myApproval && approvalsRemaining <= 0) {
      triggerShake();
      onNotify('3 张赞同票用完啦，先收回一颗小心心再改投吧', 'info');
      return;
    }
    const adding = !project.myApproval;
    const ok = await onApprove(project.id, adding);
    if (ok && adding) addBurst('heart');
  }

  async function handleNegativePlus() {
    if (closed || pending) return;
    if (project.myNegativeCount >= 3) {
      triggerShake();
      onNotify('这个项目的 3 朵小乌云满啦，点减号收回一朵就能调整位置', 'info');
      return;
    }
    if (negativesRemaining <= 0) {
      triggerShake();
      onNotify('3 朵小乌云都已经派出去了，先收回一朵再改投吧', 'info');
      return;
    }
    const ok = await onNegative(project.id, project.myNegativeCount + 1);
    if (ok) addBurst('cloud');
  }

  async function handleNegativeMinus() {
    if (closed || pending || project.myNegativeCount === 0) return;
    await onNegative(project.id, project.myNegativeCount - 1);
  }

  const visibleSupporters = supportersExpanded ? project.supporters : project.supporters.slice(0, 6);
  const negativeMaxed = project.myNegativeCount >= 3 || negativesRemaining <= 0;

  return (
    <article
      className={`project-card theme-${project.themeKey} ${shaking ? 'is-shaking' : ''} ${project.myApproval ? 'has-my-heart' : ''}`}
      data-testid={`project-card-${project.id}`}
      style={{ '--index': index } as CSSProperties}
    >
      <div className="project-card__topline">
        <span className="project-number">NO. {String(project.id).padStart(2, '0')}</span>
        <span className="vibe-pill">{projectVibe(project)}</span>
      </div>

      <div className="project-hero">
        <div className="project-art-box">
          <ProjectArtwork iconKey={project.iconKey} />
        </div>
        <div className="project-copy">
          <h3>{project.title}</h3>
          <p className="project-tagline">{project.tagline}</p>
          <p className="project-description">{project.description}</p>
        </div>
      </div>

      <div className="score-strip" aria-label={`${project.title}当前票数`}>
        <div className="score-cell score-cell--approve">
          <span>实名赞赞</span>
          <strong data-testid={`approval-count-${project.id}`}>{project.approvalCount}</strong>
        </div>
        <div className="score-cell score-cell--negative">
          <span>匿名乌云</span>
          <strong data-testid={`negative-count-${project.id}`}>{project.negativeCount}</strong>
        </div>
        <div className={`score-cell score-cell--net ${project.netScore < 0 ? 'is-negative' : ''}`}>
          <span>当前净差</span>
          <strong>{formatNetScore(project.netScore)}</strong>
        </div>
      </div>

      <div className="vote-controls">
        <div className="vote-row vote-row--approve">
          <div className="burst-anchor">
            <div className="burst-layer" aria-hidden="true">
              {bursts.filter((burst) => burst.kind === 'heart').map((burst) => (
                <span className="burst-group burst-group--heart" key={burst.id}>
                  {PARTICLE_OFFSETS.map((offset, particleIndex) => (
                    <i key={particleIndex} style={{ '--tx': offset.tx, '--ty': offset.ty, '--delay': offset.delay } as CSSProperties}>
                      <ParticleGlyph kind="heart" />
                    </i>
                  ))}
                </span>
              ))}
            </div>
            <button
              type="button"
              className={`approval-button ${project.myApproval ? 'is-active' : ''}`}
              data-testid={`approve-btn-${project.id}`}
              aria-pressed={project.myApproval}
              disabled={closed || pending}
              onClick={handleApprovalClick}
            >
              <HeartFace
                size={30}
                filled={project.myApproval}
                fillColor={project.myApproval ? '#FFFDF9' : undefined}
                strokeColor={project.myApproval ? '#C43E63' : '#3E3447'}
              />
              <span className="button-copy">
                <strong>{project.myApproval ? '已点亮小心心' : '实名赞赞'}</strong>
                <small>{project.myApproval ? '我的名字在上面 · 再点撤回' : '公开名字 · 给这个项目 1 票'}</small>
              </span>
            </button>
          </div>
        </div>

        <div className="vote-row vote-row--negative">
          <div className="negative-meta">
            <span className="negative-title"><CloudFace size={25} filled={project.myNegativeCount > 0} /> 匿名小乌云</span>
            <span className="privacy-chip"><LockKeyhole size={12} /> 身份隐藏</span>
          </div>
          <div className="negative-controls-line">
            <div className="cloud-counter-box">
              <div className="cloud-pips" aria-hidden="true">
                {[1, 2, 3].map((level) => (
                  <span key={level} className={`cloud-pip ${level <= project.myNegativeCount ? 'is-filled' : ''}`} />
                ))}
              </div>
              <span className="my-count-label">我的 <b data-testid={`my-negative-${project.id}`}>{project.myNegativeCount}</b>/3</span>
            </div>

            <div className="negative-stepper burst-anchor">
              <div className="burst-layer" aria-hidden="true">
                {bursts.filter((burst) => burst.kind === 'cloud').map((burst) => (
                  <span className="burst-group burst-group--cloud" key={burst.id}>
                    {PARTICLE_OFFSETS.map((offset, particleIndex) => (
                      <i key={particleIndex} style={{ '--tx': offset.tx, '--ty': offset.ty, '--delay': offset.delay } as CSSProperties}>
                        <ParticleGlyph kind="cloud" />
                      </i>
                    ))}
                  </span>
                ))}
              </div>
              <button
                type="button"
                className="stepper-button stepper-button--minus"
                data-testid={`negative-minus-${project.id}`}
                aria-label={`收回一朵${project.title}的小乌云`}
                disabled={closed || pending || project.myNegativeCount === 0}
                onClick={handleNegativeMinus}
              >
                <Minus size={19} />
              </button>
              <button
                type="button"
                className={`cloud-vote-button ${negativeMaxed ? 'is-maxed' : ''} ${project.myNegativeCount > 0 ? 'has-clouds' : ''}`}
                data-testid={`negative-plus-${project.id}`}
                disabled={closed || pending}
                onClick={handleNegativePlus}
              >
                <Plus size={17} />
                <span>{project.myNegativeCount >= 3 ? '小乌云满啦' : negativeMaxed ? '乌云票用完啦' : project.myNegativeCount === 0 ? '丢一朵小乌云' : '再丢一朵'}</span>
              </button>
            </div>
          </div>
          <p className="negative-hint">可集中投满 3 朵，也可拆分；即使赞过它也能投乌云。</p>
        </div>
      </div>

      <div className="supporters-section">
        <div className="supporters-heading">
          <h4>公开赞同名单 <span>{project.supporters.length} 人</span></h4>
          {project.myApproval && <span className="my-name-badge">我在其中</span>}
        </div>
        {project.supporters.length === 0 ? (
          <p className="empty-supporters">还没有小心心落下，来当第一位点灯人吧～</p>
        ) : (
          <>
            <div className="supporter-list" data-testid={`supporters-${project.id}`}>
              {visibleSupporters.map((supporter) => (
                <span className="supporter-chip" key={`${supporter.name}-${supporter.department}`} title={`${supporter.name} · ${supporter.department}`}>
                  <i className={`avatar-dot avatar-tone-${avatarTone(supporter.name)}`}>{firstCharacter(supporter.name)}</i>
                  <span>{supporter.name}</span>
                </span>
              ))}
            </div>
            {project.supporters.length > 6 && (
              <button type="button" className="expand-supporters" onClick={() => setSupportersExpanded((expanded) => !expanded)}>
                {supportersExpanded ? '收起名单' : `展开全部 ${project.supporters.length} 人`}
                {supportersExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
              </button>
            )}
          </>
        )}
      </div>
    </article>
  );
}
