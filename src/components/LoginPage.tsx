import { useState, type FormEvent } from 'react';
import { Eye, EyeOff, LoaderCircle, LockKeyhole, ShieldCheck } from 'lucide-react';
import type { PublicUser } from '../../shared/types';
import { api, ApiClientError } from '../api';
import { BallotMascot } from './Artwork';
import { CloudFace, HeartFace, BrandMark } from './CuteIcons';

interface LoginPageProps {
  onLoggedIn: (user: PublicUser) => Promise<void>;
}

const EMPLOYEE_USERNAMES = Array.from({ length: 12 }, (_, index) => `employee${String(index + 1).padStart(2, '0')}`);

const SHOW_DEMO_ACCOUNTS = import.meta.env.VITE_SHOW_DEMO_ACCOUNTS !== 'false';

export function LoginPage({ onLoggedIn }: LoginPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fillHint, setFillHint] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setError(null);
    setFillHint(null);
    try {
      const result = await api.login(username, password);
      await onLoggedIn(result.user);
    } catch (err) {
      if (err instanceof ApiClientError) setError(err.message);
      else setError('网络连接失败，请检查服务是否已启动');
      setSubmitting(false);
    }
  }

  function fillDemo(demoUsername: string, demoPassword: string, label: string) {
    setUsername(demoUsername);
    setPassword(demoPassword);
    setError(null);
    setFillHint(`已填好${label}的账号密码，点“登录去投票”出发～`);
  }

  return (
    <main className="login-shell">
      <section className="login-intro" aria-labelledby="login-hero-title">
        <div className="brand-lockup">
          <BrandMark size={42} />
          <div>
            <strong>心愿投票所</strong>
            <span>TEAM WISH LAB</span>
          </div>
        </div>

        <div className="intro-copy">
          <span className="eyebrow-pill"><span className="live-dot" /> 第 01 期 · 团队共建提案季</span>
          <h1 id="login-hero-title">把喜欢大声说出来，<br /><em>把顾虑温柔投出去</em></h1>
          <p>10 个关于工作幸福感的小提案已经摆上桌。给心动的点子点亮实名小心心，也把不好意思直说的顾虑，变成一朵匿名小乌云。</p>
        </div>

        <div className="mascot-stage">
          <BallotMascot />
          <div className="float-note float-note--left">
            <HeartFace size={24} filled />
            <div><strong>3 张实名赞赞</strong><span>分给 3 个不同项目</span></div>
          </div>
          <div className="float-note float-note--right">
            <CloudFace size={28} />
            <div><strong>3 张匿名乌云</strong><span>可集中投同一项目</span></div>
          </div>
        </div>

        <div className="rule-ribbon" aria-label="投票规则摘要">
          <span><ShieldCheck size={16} /> 公开赞同名单</span>
          <span><LockKeyhole size={16} /> 否定身份隐藏</span>
          <span>同一项目可既赞又否</span>
        </div>
      </section>

      <section className="login-card" aria-labelledby="login-form-title">
        <div className="login-card__header">
          <span className="tiny-tag">WELCOME BACK</span>
          <h2 id="login-form-title">登录后，领取你的小票夹</h2>
          <p>使用预置的员工账号登录，老板和员工各有独立的 3 + 3 张票。</p>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          <div className="field-group">
            <label htmlFor="username">账号 / 工号</label>
            <input
              id="username"
              data-testid="login-username"
              type="text"
              autoComplete="username"
              placeholder="例如 employee01"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              maxLength={64}
              required
            />
          </div>

          <div className="field-group">
            <label htmlFor="password">登录密码</label>
            <div className="password-input-wrap">
              <input
                id="password"
                data-testid="login-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                placeholder="输入密码"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                maxLength={128}
                required
              />
              <button
                type="button"
                className="icon-inside-input"
                aria-label={showPassword ? '隐藏密码' : '显示密码'}
                onClick={() => setShowPassword((visible) => !visible)}
              >
                {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
          </div>

          {error && <div className="form-error" role="alert">{error}</div>}
          {fillHint && !error && <div className="form-hint" role="status">{fillHint}</div>}

          <button type="submit" className="primary-login-btn" data-testid="login-submit" disabled={submitting}>
            {submitting ? <LoaderCircle className="spin" size={20} /> : <HeartFace size={23} filled />}
            <span>{submitting ? '正在打开票夹…' : '登录去投票'}</span>
          </button>
        </form>

        {SHOW_DEMO_ACCOUNTS && (
        <div className="demo-accounts">
          <div className="demo-accounts__title">
            <strong>快速填入演示账号</strong>
            <span>只填入表单，不跳过密码验证</span>
          </div>
          <button
            type="button"
            className="demo-fill demo-fill--boss"
            data-testid="fill-boss"
            onClick={() => fillDemo('boss', 'Boss@2026', '老板')}
          >
            <span className="demo-badge demo-badge--boss">BOSS</span>
            <span>老板账号 <code>boss</code></span>
            <small>密码 Boss@2026</small>
          </button>
          <div className="demo-grid">
            {EMPLOYEE_USERNAMES.map((account, index) => (
              <button
                type="button"
                className="demo-fill"
                data-testid={`fill-${account}`}
                key={account}
                onClick={() => fillDemo(account, 'Vote@2026', `员工 ${String(index + 1).padStart(2, '0')}`)}
              >
                员工 {String(index + 1).padStart(2, '0')}
              </button>
            ))}
          </div>
          <p className="demo-password-note">所有演示员工初始密码均为 <code>Vote@2026</code>，登录后可在右上角修改。</p>
        </div>
        )}
      </section>
    </main>
  );
}
