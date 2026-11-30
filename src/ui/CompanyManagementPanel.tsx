import { WorkflowPanel } from './WorkflowPanel';
import { CorporatePanel } from './CorporatePanel';
import { BusinessPanel } from './BusinessPanel';
import React, { useMemo, useState } from 'react';
import { X, Users, Wallet, FolderKanban, CheckSquare, Plus, LayoutDashboard, TrendingUp, AlertTriangle, Target, Activity } from 'lucide-react';
import { useGameStore } from '../store/useGameStore';
import { DEPARTMENT_META } from '../agents/roster';
import type { DepartmentId } from '../agents/types';
import type { LedgerEntry, ManagedTask } from '../types/company';

type ManagementTab = 'ceo' | 'hr' | 'finance' | 'projects' | 'tasks' | 'business' | 'corporate' | 'workflow';

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`;
}

export const CompanyManagementPanel: React.FC = () => {
  const open = useGameStore((s) => s.managementPanelOpen);
  const setOpen = useGameStore((s) => s.setManagementPanelOpen);
  const company = useGameStore((s) => s.company);
  const companyVersion = useGameStore((s) => s.companyVersion);
  const notifyCompanyChange = useGameStore((s) => s.notifyCompanyChange);
  const agents = useGameStore((s) => s.agents);
  const focusOnAgent = useGameStore((s) => s.focusOnAgent);

  const [tab, setTab] = useState<ManagementTab>('ceo');
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Finance form state
  const [ledgerKind, setLedgerKind] = useState<LedgerEntry['kind']>('capital');
  const [ledgerAmount, setLedgerAmount] = useState('');
  const [ledgerDesc, setLedgerDesc] = useState('');
  const [ledgerProjectId, setLedgerProjectId] = useState<string>('');

  // Project form state
  const [newProjName, setNewProjName] = useState('');
  const [newProjDept, setNewProjDept] = useState<DepartmentId>('engineering');

  // Task form state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDept, setNewTaskDept] = useState<DepartmentId>('engineering');
  const [newTaskProjectId, setNewTaskProjectId] = useState<string>('');
  const [newTaskAssignee, setNewTaskAssignee] = useState<string>('');
  const [newTaskPriority, setNewTaskPriority] = useState<ManagedTask['priority']>('medium');
  const [taskStatusFilter, setTaskStatusFilter] = useState<string>('all');

  const snapshot = useMemo(() => {
    void companyVersion;
    return open ? company.snapshot() : null;
  }, [company, companyVersion, open]);

  const financeSummary = useMemo(() => {
    void companyVersion;
    return open ? company.finance.summary() : null;
  }, [company, companyVersion, open]);

  const projectKpis = useMemo(() => {
    const nowIso = new Date().toISOString();
    return snapshot?.projects.map((project) => ({
      project,
      kpi: company.projectKpi(project.id, nowIso),
    })) ?? [];
  }, [company, snapshot]);

  const agentById = useMemo(() => new Map(agents.map((a) => [a.id, a])), [agents]);

  if (!snapshot || !financeSummary) return null;

  const selectedLedgerProject = snapshot.projects.find((p) => p.id === ledgerProjectId)?.id ?? '';
  const selectedTaskProject = snapshot.projects.find((p) => p.id === newTaskProjectId)?.id
    ?? snapshot.projects[0]?.id ?? '';
  const taskAssignees = snapshot.employees.filter((employee) =>
    employee.department === newTaskDept && employee.availability === 'active',
  );
  const selectedTaskAssignee = taskAssignees.find(({ id }) => id === newTaskAssignee)?.id ?? '';
  const employeeById = new Map(snapshot.employees.map((employee) => [employee.id, employee]));

  const showError = (err: unknown) => {
    setFeedback({ kind: 'err', text: err instanceof Error ? err.message : String(err) });
  };
  const showOk = (text: string) => setFeedback({ kind: 'ok', text });

  const handleToggleAvailability = (empId: string, current: 'active' | 'on-leave', dept: DepartmentId) => {
    try {
      const next = current === 'active' ? 'on-leave' : 'active';
      company.changeEmployee(empId, dept, next);
      notifyCompanyChange();
      showOk(`Đã cập nhật trạng thái ${empId} sang ${next === 'active' ? 'Đang hoạt động' : 'Nghỉ phép'}.`);
    } catch (err) {
      showError(err);
    }
  };

  const handleRecordLedger = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const amount = Number(ledgerAmount);
      if (!Number.isInteger(amount) || amount <= 0) {
        throw new Error('Số tiền VNĐ phải là số nguyên dương.');
      }
      if (!ledgerDesc.trim()) {
        throw new Error('Vui lòng nhập nội dung giao dịch.');
      }
      company.finance.record({
        id: `led-${Date.now()}`,
        kind: ledgerKind,
        amountVnd: amount,
        description: ledgerDesc.trim(),
        simDay: useGameStore.getState().day,
        recordedAt: new Date().toISOString(),
        projectId: selectedLedgerProject || null,
      });
      notifyCompanyChange();
      setLedgerAmount('');
      setLedgerDesc('');
      showOk('Đã ghi nhận giao dịch vào sổ cái tài chính.');
    } catch (err) {
      showError(err);
    }
  };

  const handleCreateProject = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!newProjName.trim()) throw new Error('Vui lòng nhập tên dự án.');
      const slug = `proj-${Date.now().toString(36)}`;
      company.projects.create({
        id: slug,
        name: newProjName.trim(),
        department: newProjDept,
      });
      notifyCompanyChange();
      setNewProjName('');
      showOk(`Đã tạo dự án "${newProjName.trim()}" (${slug}).`);
    } catch (err) {
      showError(err);
    }
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const projectId = selectedTaskProject;
      if (!projectId) throw new Error('Chưa có dự án nào để gán nhiệm vụ.');
      if (!newTaskTitle.trim()) throw new Error('Vui lòng nhập tiêu đề nhiệm vụ.');
      company.tasks.create({
        id: `task-${Date.now().toString(36)}`,
        title: newTaskTitle.trim(),
        department: newTaskDept,
        assignedAgentId: selectedTaskAssignee || null,
        priority: newTaskPriority,
        projectId,
        dueAt: null,
      });
      notifyCompanyChange();
      setNewTaskTitle('');
      showOk('Đã tạo nhiệm vụ mới trong hệ thống Backend.');
    } catch (err) {
      showError(err);
    }
  };

  const handleTaskStatus = (taskId: string, status: ManagedTask['status']) => {
    try {
      company.tasks.transition(taskId, status);
      notifyCompanyChange();
      showOk(`Đã chuyển trạng thái nhiệm vụ ${taskId} sang ${status}.`);
    } catch (err) {
      showError(err);
    }
  };

  const handleTaskReassign = (taskId: string, agentId: string) => {
    try {
      company.tasks.assign(taskId, agentId || null);
      notifyCompanyChange();
      showOk(`Đã cập nhật người phụ trách nhiệm vụ ${taskId}.`);
    } catch (err) {
      showError(err);
    }
  };

  const filteredTasks = snapshot.tasks.filter((t) =>
    taskStatusFilter === 'all' ? true : t.status === taskStatusFilter
  );

  return (
    <div className="mgmt-overlay" data-testid="company-management-panel">
      <div className="mgmt-modal">
        <div className="mgmt-header">
          <div>
            <div className="mgmt-title">TRUNG TÂM QUẢN TRỊ CÔNG TY (DỮ LIỆU BACKEND TRỰC TIẾP)</div>
            <div className="mgmt-sub">
              {snapshot.employees.length} nhân sự • {snapshot.projects.length} dự án •{' '}
              {snapshot.tasks.length} nhiệm vụ • Quỹ: {formatVnd(financeSummary.balanceVnd)}
            </div>
          </div>
          <button
            className="panel-close"
            onClick={() => setOpen(false)}
            data-testid="close-company-mgmt-btn"
            aria-label="Đóng quản trị"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mgmt-tabs">
          <button
            className={`mgmt-tab ${tab === 'ceo' ? 'active' : ''}`}
            onClick={() => {
              setTab('ceo');
              setFeedback(null);
            }}
            data-testid="mgmt-tab-ceo"
          >
            <LayoutDashboard size={14} /> Bảng điều khiển CEO
          </button>
          <button className="mgmt-tab" onClick={()=>{setTab('workflow');setFeedback(null);}}>Quy trình ({company.workflow.unread})</button>
          <button className="mgmt-tab" onClick={()=>{setTab('corporate');setFeedback(null);}}>Điều hành CEO</button>
          <button className="mgmt-tab" onClick={() => { setTab('business'); setFeedback(null); }}>Kinh doanh</button>
          <button
            className={`mgmt-tab ${tab === 'hr' ? 'active' : ''}`}
            onClick={() => {
              setTab('hr');
              setFeedback(null);
            }}
            data-testid="mgmt-tab-hr"
          >
            <Users size={14} /> Nhân sự ({snapshot.employees.length})
          </button>
          <button
            className={`mgmt-tab ${tab === 'finance' ? 'active' : ''}`}
            onClick={() => {
              setTab('finance');
              setFeedback(null);
            }}
            data-testid="mgmt-tab-finance"
          >
            <Wallet size={14} /> Tài chính ({snapshot.ledger.length})
          </button>
          <button
            className={`mgmt-tab ${tab === 'projects' ? 'active' : ''}`}
            onClick={() => {
              setTab('projects');
              setFeedback(null);
            }}
            data-testid="mgmt-tab-projects"
          >
            <FolderKanban size={14} /> Dự án ({snapshot.projects.length})
          </button>
          <button
            className={`mgmt-tab ${tab === 'tasks' ? 'active' : ''}`}
            onClick={() => {
              setTab('tasks');
              setFeedback(null);
            }}
            data-testid="mgmt-tab-tasks"
          >
            <CheckSquare size={14} /> Nhiệm vụ ({snapshot.tasks.length})
          </button>
        </div>

        {feedback && (
          <div className={`mgmt-feedback ${feedback.kind === 'err' ? 'err' : 'ok'}`}>
            {feedback.text}
          </div>
        )}

        <div className="mgmt-body">
          {/* TAB 0: CEO DASHBOARD */}
          {tab === 'ceo' && (
            <div className="mgmt-section" data-testid="mgmt-content-ceo">
              <div className="mgmt-kpi-grid ceo-kpi-grid">
                {/* Financial KPIs */}
                <div className="mgmt-kpi-card ceo-card finance">
                  <div className="ceo-card-icon"><TrendingUp size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Số dư quỹ</span>
                    <strong className="ceo-card-value accent">{formatVnd(financeSummary.balanceVnd)}</strong>
                  </div>
                </div>
                <div className="mgmt-kpi-card ceo-card finance">
                  <div className="ceo-card-icon"><Target size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Doanh thu tháng này</span>
                    <strong className="ceo-card-value">{formatVnd(financeSummary.revenueVnd)}</strong>
                  </div>
                </div>
                <div className="mgmt-kpi-card ceo-card finance">
                  <div className="ceo-card-icon"><AlertTriangle size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Chi phí tháng này</span>
                    <strong className="ceo-card-value warn">{formatVnd(financeSummary.expensesVnd)}</strong>
                  </div>
                </div>
                <div className="mgmt-kpi-card ceo-card finance">
                  <div className="ceo-card-icon"><Activity size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Lợi nhuận ròng</span>
                    <strong className="ceo-card-value profit">
                      {formatVnd(financeSummary.revenueVnd - financeSummary.expensesVnd)}
                    </strong>
                  </div>
                </div>

                {/* HR KPIs */}
                <div className="mgmt-kpi-card ceo-card hr">
                  <div className="ceo-card-icon"><Users size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Tổng nhân sự</span>
                    <strong className="ceo-card-value">{snapshot.employees.length}</strong>
                  </div>
                </div>
                <div className="mgmt-kpi-card ceo-card hr">
                  <div className="ceo-card-icon"><Activity size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Đang hoạt động</span>
                    <strong className="ceo-card-value active">
                      {snapshot.employees.filter((e) => e.availability === 'active').length}
                    </strong>
                  </div>
                </div>
                <div className="mgmt-kpi-card ceo-card hr">
                  <div className="ceo-card-icon"><Target size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Đang làm việc 3D</span>
                    <strong className="ceo-card-value working">
                      {agents.filter((a) => a.state === 'Working').length}
                    </strong>
                  </div>
                </div>
                <div className="mgmt-kpi-card ceo-card hr">
                  <div className="ceo-card-icon"><AlertTriangle size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Nghỉ phép</span>
                    <strong className="ceo-card-value warn">
                      {snapshot.employees.filter((e) => e.availability === 'on-leave').length}
                    </strong>
                  </div>
                </div>

                {/* Project KPIs */}
                <div className="mgmt-kpi-card ceo-card projects">
                  <div className="ceo-card-icon"><FolderKanban size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Tổng dự án</span>
                    <strong className="ceo-card-value">{snapshot.projects.length}</strong>
                  </div>
                </div>
                <div className="mgmt-kpi-card ceo-card projects">
                  <div className="ceo-card-icon"><TrendingUp size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Tiến độ TB</span>
                    <strong className="ceo-card-value">
                      {projectKpis.length > 0
                        ? Math.round(projectKpis.reduce((acc, p) => acc + p.kpi.progressPercent, 0) / projectKpis.length)
                        : 0}%
                    </strong>
                  </div>
                </div>
                <div className="mgmt-kpi-card ceo-card projects">
                  <div className="ceo-card-icon"><AlertTriangle size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Dự án bị chặn</span>
                    <strong className="ceo-card-value warn">
                      {projectKpis.filter((p) => p.kpi.blocked > 0).length}
                    </strong>
                  </div>
                </div>
                <div className="mgmt-kpi-card ceo-card projects">
                  <div className="ceo-card-icon"><Target size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Dự án quá hạn</span>
                    <strong className="ceo-card-value warn">
                      {projectKpis.filter((p) => p.kpi.overdue > 0).length}
                    </strong>
                  </div>
                </div>

                {/* Task KPIs */}
                <div className="mgmt-kpi-card ceo-card tasks">
                  <div className="ceo-card-icon"><CheckSquare size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Tổng nhiệm vụ</span>
                    <strong className="ceo-card-value">{snapshot.tasks.length}</strong>
                  </div>
                </div>
                <div className="mgmt-kpi-card ceo-card tasks">
                  <div className="ceo-card-icon"><Activity size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Đang thực hiện</span>
                    <strong className="ceo-card-value working">
                      {snapshot.tasks.filter((t) => t.status === 'in_progress').length}
                    </strong>
                  </div>
                </div>
                <div className="mgmt-kpi-card ceo-card tasks">
                  <div className="ceo-card-icon"><AlertTriangle size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Bị chặn/Chờ</span>
                    <strong className="ceo-card-value warn">
                      {snapshot.tasks.filter((t) => t.status === 'blocked' || t.status === 'queued').length}
                    </strong>
                  </div>
                </div>
                <div className="mgmt-kpi-card ceo-card tasks">
                  <div className="ceo-card-icon"><TrendingUp size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Hoàn thành</span>
                    <strong className="ceo-card-value active">
                      {snapshot.tasks.filter((t) => t.status === 'completed').length}
                    </strong>
                  </div>
                </div>

                {/* Workflow/Notifications KPIs */}
                <div className="mgmt-kpi-card ceo-card workflow">
                  <div className="ceo-card-icon"><AlertTriangle size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Thông báo CEO chưa đọc</span>
                    <strong className="ceo-card-value warn">{company.workflow.unread}</strong>
                  </div>
                </div>
                <div className="mgmt-kpi-card ceo-card workflow">
                  <div className="ceo-card-icon"><Target size={20} /></div>
                  <div className="ceo-card-content">
                    <span className="ceo-card-label">Quy trình đang chạy</span>
                    <strong className="ceo-card-value working">
                      {company.workflow.snapshot().plans.filter((p) => p.status !== 'delivered').length}
                    </strong>
                  </div>
                </div>
              </div>

              {/* Department Performance Summary */}
              <div className="ceo-section">
                <h3>Hiệu suất theo phòng ban</h3>
                <table className="mgmt-table">
                  <thead>
                    <tr>
                      <th>Phòng ban</th>
                      <th>Nhân sự</th>
                      <th>Đang làm 3D</th>
                      <th>Nhiệm vụ giao</th>
                      <th>Đang làm</th>
                      <th>Hoàn thành</th>
                      <th>Tiến độ TB</th>
                    </tr>
                  </thead>
                  <tbody>
                    {snapshot.departments.map((dept) => {
                      const deptEmployees = snapshot.employees.filter((e) => e.department === dept.id);
                      const deptActive = deptEmployees.filter((e) => e.availability === 'active').length;
                      const deptWorking3D = agents.filter((a) => a.department === dept.id && a.state === 'Working').length;
                      const deptTasks = snapshot.tasks.filter((t) => t.department === dept.id);
                      const deptAssigned = deptTasks.length;
                      const deptInProgress = deptTasks.filter((t) => t.status === 'in_progress').length;
                      const deptCompleted = deptTasks.filter((t) => t.status === 'completed').length;
                      const deptAvgProgress = deptTasks.length > 0
                        ? Math.round(deptTasks.reduce((acc, t) => acc + t.progress, 0) / deptTasks.length)
                        : 0;
                      return (
                        <tr key={dept.id}>
                          <td>{DEPARTMENT_META[dept.id]?.label ?? dept.id}</td>
                          <td>{deptActive}/{deptEmployees.length}</td>
                          <td>{deptWorking3D}</td>
                          <td>{deptAssigned}</td>
                          <td>{deptInProgress}</td>
                          <td>{deptCompleted}</td>
                          <td>
                            <div className="metric-track">
                              <div
                                className="metric-fill"
                                style={{ width: `${deptAvgProgress}%`, background: deptAvgProgress >= 70 ? '#22c55e' : deptAvgProgress >= 40 ? '#f59e0b' : '#ef4444' }}
                              />
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Top Projects Overview */}
              <div className="ceo-section">
                <h3>Top 5 Dự án ưu tiên</h3>
                <div className="mgmt-project-list">
                  {projectKpis
                    .sort((a, b) => b.kpi.progressPercent - a.kpi.progressPercent)
                    .slice(0, 5)
                    .map(({ project, kpi }) => (
                      <div key={project.id} className="mgmt-project-card ceo-project-card">
                        <div className="mgmt-project-head">
                          <div>
                            <strong>{project.name}</strong>
                            <span className="mgmt-cell-sub">
                              {' '}
                              • {project.id} • {DEPARTMENT_META[project.department]?.label}
                            </span>
                          </div>
                          <span className="badge">{kpi.progressPercent}%</span>
                        </div>
                        <div className="metric-track">
                          <div
                            className="metric-fill"
                            style={{
                              width: `${kpi.progressPercent}%`,
                              background: kpi.progressPercent >= 70 ? '#22c55e' : kpi.progressPercent >= 40 ? '#f59e0b' : '#ef4444',
                            }}
                          />
                        </div>
                        <div className="mgmt-project-meta">
                          <span>Tổng: {kpi.total}</span>
                          <span>Hoàn thành: {kpi.completed} ({kpi.completionPercent}%)</span>
                          <span>Bị chặn: {kpi.blocked}</span>
                          <span>Quá hạn: {kpi.overdue}</span>
                        </div>
                      </div>
                    ))}
                </div>
              </div>

              {/* Urgent Items */}
              <div className="ceo-section">
                <h3>Cần chú ý ngay</h3>
                <div className="ceo-alerts">
                  {/* Blocked tasks */}
                  {(() => {
                    const blockedTasks = snapshot.tasks.filter((t) => t.status === 'blocked');
                    if (blockedTasks.length > 0) {
                      return (
                        <div className="ceo-alert warn">
                          <AlertTriangle size={16} />
                          <span>{blockedTasks.length} nhiệm vụ bị chặn — cần giải quyết phụ thuộc</span>
                        </div>
                      );
                    }
                    return null;
                  })()}
                  {/* Overdue projects */}
                  {(() => {
                    const overdueProjects = projectKpis.filter((p) => p.kpi.overdue > 0);
                    if (overdueProjects.length > 0) {
                      return (
                        <div className="ceo-alert warn">
                          <AlertTriangle size={16} />
                          <span>{overdueProjects.length} dự án có nhiệm vụ quá hạn</span>
                        </div>
                      );
                    }
                    return null;
                  })()}
                  {/* Unread CEO notifications */}
                  {(() => {
                    if (company.workflow.unread > 0) {
                      return (
                        <div className="ceo-alert urgent">
                          <AlertTriangle size={16} />
                          <span>{company.workflow.unread} thông báo CEO chưa đọc — xem thẻ Quy trình</span>
                        </div>
                      );
                    }
                    return null;
                  })()}
                  {/* Employees on leave */}
                  {(() => {
                    const onLeave = snapshot.employees.filter((e) => e.availability === 'on-leave');
                    if (onLeave.length > 0) {
                      return (
                        <div className="ceo-alert info">
                          <Users size={16} />
                          <span>{onLeave.length} nhân sự đang nghỉ phép</span>
                        </div>
                      );
                    }
                    return null;
                  })()}
                  {/* Low balance */}
                  {(() => {
                    if (financeSummary.balanceVnd < 100000000) {
                      return (
                        <div className="ceo-alert urgent">
                          <TrendingUp size={16} />
                          <span>Quỹ công ty thấp (&lt; 100M VNĐ) – cần huy động vốn</span>
                        </div>
                      );
                    }
                    return null;
                  })()}
                  {(() => {
                    const allAlerts = [
                      snapshot.tasks.filter((t) => t.status === 'blocked').length,
                      projectKpis.filter((p) => p.kpi.overdue > 0).length,
                      company.workflow.unread,
                      snapshot.employees.filter((e) => e.availability === 'on-leave').length,
                      financeSummary.balanceVnd < 100000000 ? 1 : 0,
                    ].filter((x) => x > 0).length;
                    if (allAlerts === 0) {
                      return (
                        <div className="ceo-alert ok">
                          <Activity size={16} />
                          <span>Tất cả hệ thống hoạt động bình thường — không có cảnh báo</span>
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>
              </div>
            </div>
          )}

          {tab === 'workflow' && <WorkflowPanel company={company} changed={notifyCompanyChange} />}
          {tab === 'corporate' && <CorporatePanel company={company} changed={notifyCompanyChange} />}
          {tab === 'business' && <BusinessPanel company={company} changed={notifyCompanyChange} />}
          {/* TAB 1: NHÂN SỰ (HR) */}
          {tab === 'hr' && (
            <div className="mgmt-section" data-testid="mgmt-content-hr">
              <div className="mgmt-kpi-grid">
                <div className="mgmt-kpi-card">
                  <span>Tổng nhân sự</span>
                  <strong>{snapshot.employees.length}</strong>
                </div>
                <div className="mgmt-kpi-card">
                  <span>Đang hoạt động</span>
                  <strong>
                    {snapshot.employees.filter((e) => e.availability === 'active').length}
                  </strong>
                </div>
                <div className="mgmt-kpi-card">
                  <span>Phòng ban</span>
                  <strong>{snapshot.departments.length}</strong>
                </div>
                <div className="mgmt-kpi-card">
                  <span>Đang làm việc 3D</span>
                  <strong>{agents.filter((a) => a.state === 'Working').length}</strong>
                </div>
              </div>

              <table className="mgmt-table">
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Họ tên & Vai trò</th>
                    <th>Phòng ban</th>
                    <th>Trạng thái 3D</th>
                    <th>Nhiệm vụ</th>
                    <th>Tình trạng HR</th>
                  </tr>
                </thead>
                <tbody>
                  {snapshot.employees.map((emp) => {
                    const live = agentById.get(emp.id);
                    const empTasks = snapshot.tasks.filter((t) => t.assignedAgentId === emp.id);
                    return (
                      <tr key={emp.id}>
                        <td>{emp.id}</td>
                        <td>
                          <button
                            className="mgmt-link-btn"
                            onClick={() => {
                              focusOnAgent(emp.id);
                              setOpen(false);
                            }}
                          >
                            {emp.name}
                          </button>
                          <div className="mgmt-cell-sub">{emp.role}</div>
                        </td>
                        <td>{DEPARTMENT_META[emp.department]?.label ?? emp.department}</td>
                        <td>{live?.state ?? '—'}</td>
                        <td>
                          {empTasks.length} ({live?.taskProgress ?? 0}%)
                        </td>
                        <td>
                          <button
                            className={`hud-chip ${emp.availability === 'active' ? 'active' : ''}`}
                            onClick={() =>
                              handleToggleAvailability(emp.id, emp.availability, emp.department)
                            }
                          >
                            {emp.availability === 'active' ? 'Active' : 'On-leave'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* TAB 2: TÀI CHÍNH (FINANCE) */}
          {tab === 'finance' && (
            <div className="mgmt-section" data-testid="mgmt-content-finance">
              <div className="mgmt-kpi-grid">
                <div className="mgmt-kpi-card">
                  <span>Vốn góp (Capital)</span>
                  <strong>{formatVnd(financeSummary.capitalVnd)}</strong>
                </div>
                <div className="mgmt-kpi-card">
                  <span>Doanh thu (Revenue)</span>
                  <strong>{formatVnd(financeSummary.revenueVnd)}</strong>
                </div>
                <div className="mgmt-kpi-card">
                  <span>Chi phí (Expenses)</span>
                  <strong>{formatVnd(financeSummary.expensesVnd)}</strong>
                </div>
                <div className="mgmt-kpi-card">
                  <span>Số dư quỹ (Balance)</span>
                  <strong className="accent">{formatVnd(financeSummary.balanceVnd)}</strong>
                </div>
              </div>

              <form className="mgmt-form" onSubmit={handleRecordLedger}>
                <select
                  aria-label="Loại giao dịch"
                  value={ledgerKind}
                  onChange={(e) => setLedgerKind(e.target.value as LedgerEntry['kind'])}
                  data-testid="ledger-kind-select"
                >
                  <option value="capital">Vốn góp (Capital)</option>
                  <option value="revenue">Doanh thu (Revenue)</option>
                  <option value="expense">Chi phí (Expense)</option>
                </select>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={ledgerAmount}
                  onChange={(e) => setLedgerAmount(e.target.value)}
                  placeholder="Số tiền VNĐ (vd: 50000000)"
                  data-testid="ledger-amount-input"
                />
                <input
                  value={ledgerDesc}
                  onChange={(e) => setLedgerDesc(e.target.value)}
                  placeholder="Nội dung giao dịch..."
                  data-testid="ledger-desc-input"
                />
                <select
                  value={selectedLedgerProject}
                  onChange={(e) => setLedgerProjectId(e.target.value)}
                >
                  <option value="">Chung công ty</option>
                  {snapshot.projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <button className="hud-btn btn-accent" type="submit" data-testid="ledger-submit-btn">
                  <Plus size={13} /> Ghi sổ cái
                </button>
              </form>

              {snapshot.ledger.length === 0 ? (
                <div className="mgmt-empty">
                  Chưa có bút toán nào trong sổ cái Backend (số dư thực tế: 0 ₫). Hãy ghi nhận vốn góp hoặc doanh thu thực tế ở trên.
                </div>
              ) : (
                <table className="mgmt-table">
                  <thead>
                    <tr>
                      <th>Loại</th>
                      <th>Nội dung</th>
                      <th>Dự án</th>
                      <th>Số tiền (VNĐ)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {[...snapshot.ledger].reverse().map((entry) => (
                      <tr key={entry.id}>
                        <td>{entry.kind}</td>
                        <td>{entry.description}</td>
                        <td>{entry.projectId ?? 'Công ty'}</td>
                        <td>{formatVnd(entry.amountVnd)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* TAB 3: DỰ ÁN (PROJECTS) */}
          {tab === 'projects' && (
            <div className="mgmt-section" data-testid="mgmt-content-projects">
              <form className="mgmt-form" onSubmit={handleCreateProject}>
                <input
                  value={newProjName}
                  onChange={(e) => setNewProjName(e.target.value)}
                  placeholder="Tên dự án mới..."
                  data-testid="project-name-input"
                />
                <select
                  value={newProjDept}
                  onChange={(e) => setNewProjDept(e.target.value as DepartmentId)}
                >
                  {snapshot.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <button className="hud-btn btn-accent" type="submit" data-testid="project-submit-btn">
                  <Plus size={13} /> Tạo dự án
                </button>
              </form>

              <div className="mgmt-project-list">
                {projectKpis.map(({ project, kpi }) => (
                  <div key={project.id} className="mgmt-project-card">
                    <div className="mgmt-project-head">
                      <div>
                        <strong>{project.name}</strong>
                        <span className="mgmt-cell-sub">
                          {' '}
                          • {project.id} • {DEPARTMENT_META[project.department]?.label}
                        </span>
                      </div>
                      <span className="badge">{kpi.progressPercent}% tiến độ</span>
                    </div>
                    <div className="metric-track">
                      <div
                        className="metric-fill"
                        style={{ width: `${kpi.progressPercent}%`, background: '#38bdf8' }}
                      />
                    </div>
                    <div className="mgmt-project-meta">
                      <span>Tổng: {kpi.total}</span>
                      <span>Hoàn thành: {kpi.completed} ({kpi.completionPercent}%)</span>
                      <span>Bị chặn: {kpi.blocked}</span>
                      <span>Quá hạn: {kpi.overdue}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 4: NHIỆM VỤ (TASKS) */}
          {tab === 'tasks' && (
            <div className="mgmt-section" data-testid="mgmt-content-tasks">
              <form className="mgmt-form" onSubmit={handleCreateTask}>
                <input
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  placeholder="Tiêu đề nhiệm vụ mới..."
                  data-testid="task-title-input"
                />
                <select
                  value={newTaskDept}
                  onChange={(e) => {
                    setNewTaskDept(e.target.value as DepartmentId);
                    setNewTaskAssignee('');
                  }}
                >
                  {snapshot.departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Dự án của nhiệm vụ"
                  value={selectedTaskProject}
                  onChange={(e) => setNewTaskProjectId(e.target.value)}
                >
                  {snapshot.projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Người phụ trách nhiệm vụ mới"
                  value={selectedTaskAssignee}
                  onChange={(e) => setNewTaskAssignee(e.target.value)}
                >
                  <option value="">Chưa giao</option>
                  {taskAssignees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                </select>
                <select
                  value={newTaskPriority}
                  onChange={(e) => setNewTaskPriority(e.target.value as ManagedTask['priority'])}
                >
                  <option value="low">Thấp</option>
                  <option value="medium">Trung bình</option>
                  <option value="high">Cao</option>
                </select>
                <button className="hud-btn btn-accent" type="submit" data-testid="task-submit-btn">
                  <Plus size={13} /> Tạo nhiệm vụ
                </button>
              </form>

              <div className="dept-filters">
                {['all', 'queued', 'in_progress', 'blocked', 'completed'].map((st) => (
                  <button
                    key={st}
                    className={`dept-chip ${taskStatusFilter === st ? 'active' : ''}`}
                    onClick={() => setTaskStatusFilter(st)}
                  >
                    {st === 'all' ? `Tất cả (${snapshot.tasks.length})` : st}
                  </button>
                ))}
              </div>

              <table className="mgmt-table">
                <thead>
                  <tr>
                    <th>Nhiệm vụ</th>
                    <th>Phòng ban</th>
                    <th>Phụ trách</th>
                    <th>Tiến độ</th>
                    <th>Trạng thái</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredTasks.map((task) => {
                    const eligibleEmployees = snapshot.employees.filter(
                      (e) => e.department === task.department && e.availability === 'active'
                    );
                    return (
                      <tr key={task.id}>
                        <td>
                          <div>{task.title}</div>
                          <div className="mgmt-cell-sub">
                            {task.id} • {task.priority} • {task.projectId}
                          </div>
                        </td>
                        <td>{DEPARTMENT_META[task.department]?.label}</td>
                        <td>
                          {task.status === 'completed' ? (
                            task.assignedAgentId && employeeById.get(task.assignedAgentId)?.name
                          ) : (
                            <select
                              aria-label={`Người phụ trách: ${task.title}`}
                              className="mgmt-inline-select"
                              value={task.assignedAgentId ?? ''}
                              onChange={(e) => handleTaskReassign(task.id, e.target.value)}
                            >
                              <option value="">Chưa giao</option>
                              {eligibleEmployees.map((e) => (
                                <option key={e.id} value={e.id}>
                                  {e.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </td>
                        <td>{Math.round(task.progress)}%</td>
                        <td>
                          <div className="mgmt-status-actions">
                            <span className="agent-state-pill">{task.status}</span>
                            {task.status === 'queued' && (
                              <button
                                className="hud-chip"
                                onClick={() => handleTaskStatus(task.id, 'in_progress')}
                              >
                                Start
                              </button>
                            )}
                            {task.status === 'in_progress' && (
                              <>
                                <button
                                  className="hud-chip"
                                  onClick={() => handleTaskStatus(task.id, 'blocked')}
                                >
                                  Block
                                </button>
                                <button
                                  className="hud-chip active"
                                  onClick={() => handleTaskStatus(task.id, 'completed')}
                                >
                                  Done
                                </button>
                              </>
                            )}
                            {task.status === 'blocked' && (
                              <button
                                className="hud-chip"
                                onClick={() => handleTaskStatus(task.id, 'in_progress')}
                              >
                                Resume
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
