import { RotateCcw, ShieldCheck, Sparkles, Wifi, WifiOff } from 'lucide-react';
import type { MyBallotSummary, ProjectView } from '../../shared/types';
import { formatNetScore, getTopProjects } from '../utils';
import { CloudFace, HeartFace } from './CuteIcons';

interface WalletProps {
  me: MyBallotSummary;
  closed: boolean;
  connection: 'connecting' | 'live' | 'polling';
  onClear: () => void;
}

export function WalletCard({ me, closed, connection, onClear }: WalletProps) {
  return (
    <aside className="wallet-area" aria-label="我的票夹">
      <div className="wallet-card panel-surface">
        <div className="panel-heading">
          <div>
            <span className="tiny-tag">MY TICKET POCKET</span>
            <h2>我的票夹</h2>
          </div>
          <span className={`sync-chip sync-chip--${connection}`} title="结果会自动同步">
            {connection === 'live' ? <Wifi size={14} /> : <WifiOff size={14} />}
            {connection === 'live' ? '实时同步' : connection === 'polling' ? '自动刷新' : '连接中'}
          </span>
        </div>

        <div className="ticket-groups">
          <div className="ticket-group ticket-group--heart">
            <div className="ticket-group__top">
              <span className="ticket-label"><HeartFace size={24} filled /> 实名赞赞</span>
              <span className="ticket-count"><b data-testid="approvals-remaining">{me.approvalsRemaining}</b> / 3 可用</span>
            </div>
            <div className="ticket-slots" aria-hidden="true">
              {[0, 1, 2].map((slot) => (
                <span key={slot} className={`ticket-slot ticket-slot--heart ${slot < me.approvalsRemaining ? 'is-ready' : 'is-used'}`}>
                  <HeartFace size={28} filled={slot < me.approvalsRemaining} />
                </span>
              ))}
            </div>
            <p>已用 {me.approvalsUsed} 张 · 分给 3 个不同项目，公开姓名</p>
          </div>

          <div className="ticket-group ticket-group--cloud">
            <div className="ticket-group__top">
              <span className="ticket-label"><CloudFace size={26} filled /> 匿名乌云</span>
              <span className="ticket-count"><b data-testid="negatives-remaining">{me.negativesRemaining}</b> / 3 可用</span>
            </div>
            <div className="ticket-slots" aria-hidden="true">
              {[0, 1, 2].map((slot) => (
                <span key={slot} className={`ticket-slot ticket-slot--cloud ${slot < me.negativesRemaining ? 'is-ready' : 'is-used'}`}>
                  <CloudFace size={30} filled={slot < me.negativesRemaining} />
                </span>
              ))}
            </div>
            <p>已用 {me.negativesUsed} 张 · 可全投一项，也可拆开投</p>
          </div>
        </div>

        <button
          type="button"
          className="reset-votes-btn"
          data-testid="clear-my-votes"
          onClick={onClear}
          disabled={closed || (me.approvalsUsed === 0 && me.negativesUsed === 0)}
        >
          <RotateCcw size={16} /> 一键收回我的全部票
        </button>
      </div>
    </aside>
  );
}

export function ExtrasRail({ projects }: { projects: ProjectView[] }) {
  const topProjects = getTopProjects(projects, 3);

  return (
    <aside className="extras-area" aria-label="风向榜与规则说明">
      <div className="ranking-card panel-surface">
        <div className="panel-heading panel-heading--compact">
          <div>
            <span className="tiny-tag">LIVE VIBE BOARD</span>
            <h2>实时风向榜</h2>
          </div>
          <Sparkles size={20} className="heading-sparkle" />
        </div>
        <p className="panel-subtitle">按净差排序 · 卡片顺序保持不动</p>
        <ol className="ranking-list">
          {topProjects.map((project, index) => (
            <li key={project.id} className="ranking-item">
              <span className={`rank-badge rank-badge--${index + 1}`}>{index + 1}</span>
              <div className="rank-info">
                <strong>{project.title}</strong>
                <span>{project.approvalCount} 赞 · {project.negativeCount} 否</span>
              </div>
              <b className={project.netScore < 0 ? 'net-negative' : 'net-positive'}>{formatNetScore(project.netScore)}</b>
            </li>
          ))}
        </ol>
        <p className="ranking-footnote">净差 = 赞同票总数 − 否定票总数，非最终立项结论。</p>
      </div>

      <div className="rules-card panel-surface">
        <div className="rules-card__title"><ShieldCheck size={19} /> 投票小纸条</div>
        <ul>
          <li><b>3 张赞</b>只能给不同项目，名字会出现在赞同名单里。</li>
          <li><b>3 张否</b>可以全给同一个项目，也可以拆开投，身份只显示为总数。</li>
          <li>同一项目可以<b>既赞又否</b>，两边独立保存，互不影响。</li>
          <li>截止前随时撤回或改投；老板只能开关活动，不能建项目或偷看否定者。</li>
        </ul>
      </div>
    </aside>
  );
}
