import { describe, expect, it } from 'vitest';
import {
  CSRF_HEADERS,
  createTestContext,
  getState,
  loginAgent,
  projectOf,
  putApproval,
  putNegative,
} from './helpers';

describe('固定项目与投票核心规则', () => {
  it('预置恰好 10 个项目，老板与员工均无项目增删改接口', async () => {
    const { app } = await createTestContext();
    const boss = await loginAgent(app, 'boss', 'Boss@2026');
    const employee = await loginAgent(app, 'employee01', 'Vote@2026');

    for (const agent of [boss, employee]) {
      const state = await getState(agent);
      expect(state.status).toBe(200);
      expect(state.body.projects).toHaveLength(10);
      expect(state.body.projects.map((item: { id: number }) => item.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
      expect(state.body.election.status).toBe('OPEN');

      expect((await agent.post('/api/projects').set(CSRF_HEADERS).send({ title: '额外项目' })).status).toBe(404);
      expect((await agent.put('/api/projects/1').set(CSRF_HEADERS).send({ title: '改名' })).status).toBe(404);
      expect((await agent.patch('/api/projects/1').set(CSRF_HEADERS).send({ title: '改名' })).status).toBe(404);
      expect((await agent.delete('/api/projects/1').set(CSRF_HEADERS)).status).toBe(404);
    }
  });

  it('赞同最多分给 3 个不同项目，幂等防重复，撤回后可改投且名单公开', async () => {
    const { app } = await createTestContext();
    const alice = await loginAgent(app, 'employee01', 'Vote@2026');
    const viewer = await loginAgent(app, 'employee02', 'Vote@2026');

    for (const id of [1, 2, 3]) {
      const response = await putApproval(alice, id, true);
      expect(response.status).toBe(200);
    }
    const duplicate = await putApproval(alice, 1, true);
    expect(duplicate.status).toBe(200);
    expect(duplicate.body.me.approvalsUsed).toBe(3);
    expect(projectOf(duplicate.body, 1).approvalCount).toBe(1);

    const fourth = await putApproval(alice, 4, true);
    expect(fourth.status).toBe(409);
    expect(fourth.body.error.code).toBe('APPROVAL_LIMIT');

    const afterFailedFourth = await getState(viewer);
    expect(afterFailedFourth.body.me.approvalsUsed).toBe(0);
    for (const id of [1, 2, 3]) {
      expect(projectOf(afterFailedFourth.body, id).approvalCount).toBe(1);
      expect(projectOf(afterFailedFourth.body, id).supporters).toEqual([{ name: '林小满', department: '产品部' }]);
      expect(projectOf(afterFailedFourth.body, id).myApproval).toBe(false);
    }
    expect(projectOf(afterFailedFourth.body, 4).approvalCount).toBe(0);

    const withdraw = await putApproval(alice, 2, false);
    expect(withdraw.status).toBe(200);
    expect(withdraw.body.me.approvalsRemaining).toBe(1);
    expect(projectOf(withdraw.body, 2).supporters).toEqual([]);

    const revote = await putApproval(alice, 4, true);
    expect(revote.status).toBe(200);
    expect(revote.body.me.approvalsUsed).toBe(3);
    expect(revote.body.me.approvalsRemaining).toBe(0);
  });

  it('否定 3 票可全部集中投给同一项目，也可拆分，并支持撤回改投', async () => {
    const { app } = await createTestContext();
    const voter = await loginAgent(app, 'employee03', 'Vote@2026');
    const viewer = await loginAgent(app, 'employee04', 'Vote@2026');

    for (let step = 1; step <= 3; step += 1) {
      const response = await putNegative(voter, 1, step);
      expect(response.status).toBe(200);
      expect(response.body.me.negativesUsed).toBe(step);
      expect(projectOf(response.body, 1).myNegativeCount).toBe(step);
    }
    expect(projectOf((await getState(viewer)).body, 1).negativeCount).toBe(3);

    const fourth = await putNegative(voter, 2, 1);
    expect(fourth.status).toBe(409);
    expect(fourth.body.error.code).toBe('NEGATIVE_LIMIT');

    const afterRejected = await getState(voter);
    expect(afterRejected.body.me.negativesUsed).toBe(3);
    expect(projectOf(afterRejected.body, 2).negativeCount).toBe(0);

    const changeOneAway = await putNegative(voter, 1, 2);
    expect(changeOneAway.status).toBe(200);
    expect((await putNegative(voter, 2, 1)).status).toBe(200);
    const splitState = await getState(viewer);
    expect(splitState.body.me.negativesUsed).toBe(0);
    expect(projectOf(splitState.body, 1).negativeCount).toBe(2);
    expect(projectOf(splitState.body, 2).negativeCount).toBe(1);
    expect((await getState(voter)).body.me.negativesUsed).toBe(3);

    const clearProjectOne = await putNegative(voter, 1, 0);
    expect(clearProjectOne.status).toBe(200);
    expect(clearProjectOne.body.me.negativesUsed).toBe(1);
    expect(clearProjectOne.body.me.negativesRemaining).toBe(2);
  });

  it('同一项目对同一用户可以同时有赞同和否定，互不抵消对方计数资格', async () => {
    const { app } = await createTestContext();
    const voter = await loginAgent(app, 'employee05', 'Vote@2026');

    expect((await putApproval(voter, 7, true)).status).toBe(200);
    const both = await putNegative(voter, 7, 3);
    expect(both.status).toBe(200);
    expect(projectOf(both.body, 7)).toMatchObject({
      myApproval: true,
      myNegativeCount: 3,
      approvalCount: 1,
      negativeCount: 3,
      netScore: -2,
    });

    const withdrawApprovalOnly = await putApproval(voter, 7, false);
    expect(projectOf(withdrawApprovalOnly.body, 7)).toMatchObject({
      myApproval: false,
      myNegativeCount: 3,
      approvalCount: 0,
      negativeCount: 3,
    });
  });

  it('严格拒绝非法项目编号、非法否定数量、不存在项目与多余字段', async () => {
    const { app } = await createTestContext();
    const voter = await loginAgent(app, 'employee08', 'Vote@2026');

    for (const invalid of [-1, 4, 1.5, '2', null, Number.NaN]) {
      const response = await putNegative(voter, 1, invalid);
      expect(response.status).toBe(400);
    }
    expect((await putNegative(voter, 'abc', 1)).status).toBe(400);
    expect((await putApproval(voter, '1abc', true)).status).toBe(400);
    expect((await putApproval(voter, 999, true)).status).toBe(404);
    expect((await putNegative(voter, 999, 1)).status).toBe(404);
    expect((await voter.put('/api/projects/1/approval').set(CSRF_HEADERS).send({ approved: true, userId: 1 })).status).toBe(400);

    const state = await getState(voter);
    expect(state.body.me.approvalsUsed).toBe(0);
    expect(state.body.me.negativesUsed).toBe(0);
  });

  it('一键收回本人全部票不影响其他用户，且结果对他人实时可读', async () => {
    const { app } = await createTestContext();
    const first = await loginAgent(app, 'employee09', 'Vote@2026');
    const second = await loginAgent(app, 'employee10', 'Vote@2026');

    await putApproval(first, 3, true);
    await putNegative(first, 3, 2);
    await putApproval(second, 3, true);
    await putNegative(second, 1, 1);

    const cleared = await first.delete('/api/votes/me').set(CSRF_HEADERS);
    expect(cleared.status).toBe(200);
    expect(cleared.body.me).toEqual({
      approvalsUsed: 0,
      approvalsRemaining: 3,
      negativesUsed: 0,
      negativesRemaining: 3,
    });
    expect(projectOf(cleared.body, 3)).toMatchObject({ approvalCount: 1, negativeCount: 0 });

    const secondState = await getState(second);
    expect(secondState.body.me.approvalsUsed).toBe(1);
    expect(secondState.body.me.negativesUsed).toBe(1);
  });

  it('并发请求不能突破每人 3 张赞与 3 张否定的上限', async () => {
    const { app } = await createTestContext();
    const approvalUser = await loginAgent(app, 'employee11', 'Vote@2026');
    const approvalResults = await Promise.all([1, 2, 3, 4].map((id) => putApproval(approvalUser, id, true)));
    expect(approvalResults.map((result) => result.status).sort()).toEqual([200, 200, 200, 409]);
    const approvalState = await getState(approvalUser);
    expect(approvalState.body.me.approvalsUsed).toBe(3);
    expect(approvalState.body.projects.reduce((sum: number, item: { approvalCount: number }) => sum + item.approvalCount, 0)).toBe(3);

    const negativeUser = await loginAgent(app, 'employee12', 'Vote@2026');
    const negativeResults = await Promise.all([1, 2, 3].map((id) => putNegative(negativeUser, id, 3)));
    expect(negativeResults.map((result) => result.status).sort()).toEqual([200, 409, 409]);
    const negativeState = await getState(negativeUser);
    expect(negativeState.body.me.negativesUsed).toBe(3);

    const manyVoters = await Promise.all(
      Array.from({ length: 10 }, (_, index) => loginAgent(app, `employee${String(index + 1).padStart(2, '0')}`, 'Vote@2026')),
    );
    const groupResults = await Promise.all(manyVoters.map((agent) => putApproval(agent, 6, true)));
    expect(groupResults.every((result) => result.status === 200)).toBe(true);
    expect(projectOf((await getState(approvalUser)).body, 6).approvalCount).toBe(10);
  });

  it('老板开关截止后冻结全部写票，重开后原票保留并恢复投票', async () => {
    const { app } = await createTestContext();
    const boss = await loginAgent(app, 'boss', 'Boss@2026');
    const employee = await loginAgent(app, 'employee01', 'Vote@2026');

    expect((await putApproval(employee, 2, true)).status).toBe(200);
    expect((await putNegative(employee, 2, 2)).status).toBe(200);

    const closed = await boss.patch('/api/admin/election').set(CSRF_HEADERS).send({ status: 'CLOSED' });
    expect(closed.status).toBe(200);
    expect(closed.body.election.status).toBe('CLOSED');

    const attempts = [
      await putApproval(employee, 3, true),
      await putApproval(employee, 2, false),
      await putNegative(employee, 2, 0),
      await putNegative(employee, 4, 1),
      await employee.delete('/api/votes/me').set(CSRF_HEADERS),
      await putApproval(boss, 1, true),
    ];
    for (const attempt of attempts) {
      expect(attempt.status).toBe(409);
      expect(attempt.body.error.code).toBe('VOTING_CLOSED');
    }

    const frozen = await getState(employee);
    expect(frozen.body.projects.reduce((sum: number, p: { approvalCount: number }) => sum + p.approvalCount, 0)).toBe(1);
    expect(projectOf(frozen.body, 2).negativeCount).toBe(2);

    const reopened = await boss.patch('/api/admin/election').set(CSRF_HEADERS).send({ status: 'OPEN' });
    expect(reopened.status).toBe(200);
    expect(reopened.body.election.status).toBe('OPEN');
    expect(projectOf(reopened.body, 2).approvalCount).toBe(1);
    expect((await putApproval(employee, 3, true)).status).toBe(200);
  });
});
