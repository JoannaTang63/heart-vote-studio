import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Clock3, KeyRound, LoaderCircle, LockKeyhole, LogOut, Play, Square } from 'lucide-react';
import type { AppState, PublicUser } from '../shared/types';
import { api, ApiClientError } from './api';
import { BrandMark, CloudFace, HeartFace } from './components/CuteIcons';
import { LoginPage } from './components/LoginPage';
import { PasswordModal, ConfirmDialog } from './components/Modals';
import { ProjectCard } from './components/ProjectCard';
import { ExtrasRail, WalletCard } from './components/Wallet';
import { formatNetScore } from './utils';

type ToastTone = 'success' | 'info' | 'error';
interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

export function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [data, setData] = useState<AppState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [pendingIds, setPendingIds] = useState<Set<number>>(new Set());
  const [toast, setToast] = useState<ToastItem | null>(null);
  const [connection, setConnection] = useState<'connecting' | 'live' | 'polling'>('connecting');
  const [filter, setFilter] = useState<'all' | 'mine' | 'untouched'>('all');
  const [activeModal, setActiveModal] = useState<'clear' | 'election' | 'password' | null>(null);
  const [modalBusy, setModalBusy] = useState(false);

  const toastIdRef = useRef(0);
  const pendingRef = useRef(new Set<number>());
  const writeQueueRef = useRef<Promise<unknown>>(Promise.resolve());

  const showToast = useCallback((message: string, tone: ToastTone = 'info') => {
    toastIdRef.current += 1;
    setToast({ id: toastIdRef.current, message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => {
      setToast((current) => (current?.id === toast.id ? null : current));
    }, 3400);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const forceSignedOut = useCallback(() => {
    setUser(null);
    setData(null);
    setActiveModal(null);
    setPendingIds(new Set());
    pendingRef.current.clear();
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function restoreSession() {
      try {
        const me = await api.me();
        const state = await api.state();
        if (cancelled) return;
        setUser(me.user);
        setData(state);
        setLoadError(null);
      } catch (err) {
        if (cancelled) return;
        if (!(err instanceof ApiClientError && err.status === 401)) {
          setLoadError(err instanceof ApiClientError ? err.message : '无法连接投票服务，请确认后端已启动');
        }
      } finally {
        if (!cancelled) setBooting(false);
      }
    }
    void restoreSession();
    return () => {
      cancelled = true;
    };
  }, []);

  const refreshState = useCallback(async (silent = true) => {
    if (!user) return;
    try {
      const next = await api.state();
      setData(next);
      setLoadError(null);
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        forceSignedOut();
        return;
      }
      if (!silent) setLoadError(err instanceof ApiClientError ? err.message : '刷新失败，请稍后再试');
    }
  }, [user, forceSignedOut]);

  useEffect(() => {
    if (!user) return;
    setConnection('connecting');
    let debounceTimer: number | undefined;

    const scheduleRefresh = () => {
      if (debounceTimer !== undefined) window.clearTimeout(debounceTimer);
      debounceTimer = window.setTimeout(() => {
        debounceTimer = undefined;
        void refreshState(true);
      }, 100);
    };

    const source = new EventSource('/api/events');
    source.onopen = () => setConnection('live');
    source.addEventListener('ready', () => setConnection('live'));
    source.addEventListener('refresh', scheduleRefresh);
    source.onerror = () => {
      if (source.readyState === EventSource.CLOSED) source.close();
      setConnection('polling');
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void refreshState(true);
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      source.close();
      if (debounceTimer !== undefined) window.clearTimeout(debounceTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [user, refreshState]);

  useEffect(() => {
    if (!user) return;
    const intervalMs = connection === 'live' ? 10_000 : 3_000;
    const fallbackTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshState(true);
    }, intervalMs);
    return () => window.clearInterval(fallbackTimer);
  }, [user, connection, refreshState]);

  function enqueueWrite<T>(task: () => Promise<T>): Promise<T> {
    const result = writeQueueRef.current.then(task, task);
    writeQueueRef.current = result.then(() => undefined, () => undefined);
    return result;
  }

  async function handleLoggedIn(loggedInUser: PublicUser): Promise<void> {
    const initialState = await api.state();
    setUser(loggedInUser);
    setData(initialState);
    setLoadError(null);
    setFilter('all');
  }

  async function handleVoteRequest(
    projectId: number,
    task: () => Promise<AppState>,
  ): Promise<boolean> {
    if (!user || pendingRef.current.has(projectId)) return false;
    pendingRef.current.add(projectId);
    setPendingIds(new Set(pendingRef.current));

    try {
      const next = await enqueueWrite(task);
      setData(next);
      return true;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        forceSignedOut();
        showToast('登录状态已过期，请重新登录', 'error');
      } else {
        showToast(err instanceof ApiClientError ? err.message : '网络开小差了，这一票没有保存成功', 'error');
        void refreshState(true);
      }
      return false;
    } finally {
      pendingRef.current.delete(projectId);
      setPendingIds(new Set(pendingRef.current));
    }
  }

  async function handleClearVotes(): Promise<void> {
    setModalBusy(true);
    try {
      const next = await enqueueWrite(() => api.clearMyVotes());
      setData(next);
      setActiveModal(null);
      showToast('票夹已经收干净啦，可以重新慢慢挑～', 'success');
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) forceSignedOut();
      showToast(err instanceof ApiClientError ? err.message : '收回失败，请稍后再试', 'error');
    } finally {
      setModalBusy(false);
    }
  }

  async function handleElectionToggle(): Promise<void> {
    if (!data) return;
    const nextStatus = data.election.status === 'OPEN' ? 'CLOSED' : 'OPEN';
    setModalBusy(true);
    try {
      const next = await enqueueWrite(() => api.setElectionStatus(nextStatus));
      setData(next);
      setActiveModal(null);
      showToast(nextStatus === 'CLOSED' ? '投票已截止，结果稳稳保留下来啦' : '投票重新开启，票夹又可以动啦', 'success');
    } catch (err) {
      showToast(err instanceof ApiClientError ? err.message : '操作失败，请稍后再试', 'error');
    } finally {
      setModalBusy(false);
    }
  }

  async function handleLogout(): Promise<void> {
    try {
      await api.logout();
    } catch {
      // 即使网络异常也清空本地页面状态。
    } finally {
      forceSignedOut();
      setToast(null);
    }
  }

  const visibleProjects = useMemo(() => {
    if (!data) return [];
    if (filter === 'mine') return data.projects.filter((project) => project.myApproval || project.myNegativeCount > 0);
    if (filter === 'untouched') return data.projects.filter((project) => !project.myApproval && project.myNegativeCount === 0);
    return data.projects;
  }, [data, filter]);

  if (booting) {
    return (
      <div className="boot-screen">
        <BrandMark size={54} />
        <LoaderCircle className="spin" size={24} />
        <p>正在铺好软软的投票纸…</p>
      </div>
    );
  }

  if (!user || !data) {
    return <LoginPage onLoggedIn={handleLoggedIn} />;
  }

  const closed = data.election.status === 'CLOSED';
  const totalApprovals = data.projects.reduce((sum, project) => sum + project.approvalCount, 0);
  const totalNegatives = data.projects.reduce((sum, project) => sum + project.negativeCount, 0);
  const topProject = [...data.projects].sort((a, b) => b.netScore - a.netScore || b.approvalCount - a.approvalCount)[0];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="topbar__inner">
          <div className="brand-lockup brand-lockup--compact">
            <BrandMark size={40} />
            <div>
              <strong>心愿投票所</strong>
              <span>10 个固定心愿 · 一起点亮</span>
            </div>
          </div>

          <div className="topbar-actions">
            <div className={`election-pill ${closed ? 'election-pill--closed' : ''}`} data-testid="election-status">
              <span className="status-dot" />
              {closed ? '已截止 · 结果公示中' : '进行中 · 可自由改投'}
            </div>
            {user.role === 'BOSS' && (
              <button type="button" className="election-toggle-btn" data-testid="election-toggle" onClick={() => setActiveModal('election')}>
                {closed ? <Play size={16} /> : <Square size={15} />}
                {closed ? '重新开启' : '截止投票'}
              </button>
            )}
            <div className="user-chip" title={`${user.username} · ${user.department}`}>
              <span className={`user-avatar ${user.role === 'BOSS' ? 'user-avatar--boss' : ''}`}>{Array.from(user.name)[0]}</span>
              <div className="user-chip__text">
                <strong>{user.name}</strong>
                <span>{user.role === 'BOSS' ? '老板 · 同票额' : user.department}</span>
              </div>
            </div>
            <button type="button" className="header-icon-btn" aria-label="修改密码" data-testid="password-button" onClick={() => setActiveModal('password')}>
              <KeyRound size={17} />
              <span>改密</span>
            </button>
            <button type="button" className="header-icon-btn" aria-label="退出登录" data-testid="logout-button" onClick={() => void handleLogout()}>
              <LogOut size={17} />
              <span>退出</span>
            </button>
          </div>
        </div>
      </header>

      <main className="page-container">
        <section className="hero-banner" aria-labelledby="page-title">
          <div className="hero-banner__copy">
            <span className="eyebrow-pill">SPRING WISH LIST · 全员共建</span>
            <h1 id="page-title">今天想给哪个点子，<em>点亮一颗小心心？</em></h1>
            <p>喜欢就实名送颗草莓小心心；有顾虑也可以温柔地丢一朵小乌云。10 个项目固定排好队，安心慢慢挑。</p>
            <div className="hero-totals">
              <span><HeartFace size={23} filled /> 全场共收到 <b>{totalApprovals}</b> 颗真心赞</span>
              <span><CloudFace size={25} /> 收到 <b>{totalNegatives}</b> 朵匿名乌云</span>
            </div>
          </div>

          <div className="hero-spotlight" aria-label="当前人气速览">
            <span className="spotlight-label"><Clock3 size={14} /> 此刻人气小纸条</span>
            <div className="spotlight-icon-pair" aria-hidden="true">
              <span className="spotlight-bubble spotlight-bubble--pink"><HeartFace size={42} filled /></span>
              <span className="spotlight-bubble spotlight-bubble--blue"><CloudFace size={46} /></span>
            </div>
            <strong>{topProject ? topProject.title : '等待第一票'}</strong>
            <p>净差 <b>{topProject ? formatNetScore(topProject.netScore) : '0'}</b> · 共有 {totalApprovals + totalNegatives} 张票正在发光</p>
          </div>
        </section>

        {closed && (
          <div className="closed-banner" role="status">
            <LockKeyhole size={19} />
            <div><strong>本期投票已经截止啦</strong><span>所有票数与赞同名单都在原地好好保存，感谢每一份认真表达。</span></div>
          </div>
        )}

        {loadError && (
          <div className="load-error-banner" role="alert">
            <AlertCircle size={18} />
            <span>{loadError}</span>
            <button type="button" onClick={() => void refreshState(false)}>重新加载</button>
          </div>
        )}

        <div className="workspace-layout">
          <div className="sidebar-area">
            <WalletCard
              me={data.me}
              closed={closed}
              connection={connection}
              onClear={() => setActiveModal('clear')}
            />
            <ExtrasRail projects={data.projects} />
          </div>

          <section className="projects-area" aria-label="候选项目列表">
            <div className="projects-toolbar">
              <div className="filter-tabs" role="group" aria-label="筛选项目">
                <button type="button" className={filter === 'all' ? 'is-active' : ''} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>
                  全部 <span>{data.projects.length}</span>
                </button>
                <button type="button" className={filter === 'mine' ? 'is-active' : ''} aria-pressed={filter === 'mine'} onClick={() => setFilter('mine')}>
                  我参与过的
                </button>
                <button type="button" className={filter === 'untouched' ? 'is-active' : ''} aria-pressed={filter === 'untouched'} onClick={() => setFilter('untouched')}>
                  还没碰过的
                </button>
              </div>
              <p className="toolbar-hint">每次点击自动保存 · 可多项目同时操作</p>
            </div>

            {visibleProjects.length === 0 ? (
              <div className="empty-projects panel-surface">
                <CloudFace size={52} />
                <strong>这里还空空的呢</strong>
                <p>去“全部”里给心动的项目点颗小心心，它就会出现在这里。</p>
                <button type="button" className="soft-button" onClick={() => setFilter('all')}>查看全部 10 个项目</button>
              </div>
            ) : (
              <div className="projects-grid">
                {visibleProjects.map((project, index) => (
                  <ProjectCard
                    key={project.id}
                    project={project}
                    index={index}
                    closed={closed}
                    pending={pendingIds.has(project.id)}
                    approvalsRemaining={data.me.approvalsRemaining}
                    negativesRemaining={data.me.negativesRemaining}
                    onApprove={(projectId, approved) => handleVoteRequest(projectId, () => api.setApproval(projectId, approved))}
                    onNegative={(projectId, quantity) => handleVoteRequest(projectId, () => api.setNegative(projectId, quantity))}
                    onNotify={showToast}
                  />
                ))}
              </div>
            )}
          </section>
        </div>
      </main>

      <footer className="site-footer">
        <span>心愿投票所 · 认真表达，也温柔对待每一种声音</span>
        <span>实名赞赞公开姓名 · 匿名小乌云只显示总数</span>
      </footer>

      {toast && (
        <div className={`toast toast--${toast.tone}`} role="status" aria-live="polite" data-testid="toast">
          <span className="toast-icon">{toast.tone === 'success' ? <HeartFace size={24} filled /> : toast.tone === 'info' ? <CloudFace size={26} /> : <AlertCircle size={22} />}</span>
          <span>{toast.message}</span>
        </div>
      )}

      {activeModal === 'clear' && (
        <ConfirmDialog
          title="把投出的票都收回票夹吗？"
          description="会同时撤回你的全部实名赞同和匿名小乌云，其他人的票数不受影响。收回后可以重新分配 3 + 3 张票。"
          confirmLabel="确认收回全部我的票"
          tone="lavender"
          busy={modalBusy}
          onConfirm={() => void handleClearVotes()}
          onCancel={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'election' && (
        <ConfirmDialog
          title={closed ? '重新开启这场投票吗？' : '现在截止这场投票吗？'}
          description={closed ? '重新开启后，大家保留原有票额记录，并可以继续投票、撤回和改投。' : '截止后所有人只能查看结果与赞同名单，不能新增、撤回或改投；已投出的票会完整保留。'}
          confirmLabel={closed ? '确认重新开启' : '确认截止投票'}
          busy={modalBusy}
          onConfirm={() => void handleElectionToggle()}
          onCancel={() => setActiveModal(null)}
        />
      )}

      {activeModal === 'password' && (
        <PasswordModal
          onClose={() => setActiveModal(null)}
          onChanged={() => {
            setActiveModal(null);
            showToast('密码换好啦，其他设备的登录已自动失效', 'success');
          }}
        />
      )}
    </div>
  );
}
