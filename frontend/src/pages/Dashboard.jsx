import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  Sliders, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  RefreshCw, 
  PlusCircle, 
  GitPullRequest, 
  ArrowRight,
  Activity
} from 'lucide-react';
import dashboardService from '../services/dashboardService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import DiffViewer from '../components/DiffViewer';

export const Dashboard = () => {
  const { user, isAdmin, canPropose, canCreateSetting } = useAuth();
  const { addToast } = useToast();

  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let ignore = false;
    dashboardService.getStats()
      .then((res) => {
        if (!ignore && res.success && res.data) {
          setStats(res.data);
        }
      })
      .catch((err) => {
        if (!ignore) {
          addToast(err.message || 'Failed to load dashboard statistics', 'error');
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [addToast]);

  const handleManualRefresh = async () => {
    try {
      setRefreshing(true);
      const res = await dashboardService.getStats();
      if (res.success && res.data) {
        setStats(res.data);
      }
    } catch (err) {
      addToast(err.message || 'Failed to load dashboard statistics', 'error');
    } finally {
      setRefreshing(false);
    }
  };

  if (loading) {
    return <LoadingSpinner text="Loading dashboard statistics..." fullHeight />;
  }

  const {
    totalSettings = 0,
    totalCategories = 0,
    requests = { pending: 0, approved: 0, rejected: 0, total: 0 },
    recentChanges = [],
  } = stats || {};

  return (
    <div className="dashboard-page">
      {/* Welcome Banner */}
      <div className="dashboard-banner">
        <div className="banner-content">
          <div className="banner-badge">
            <Activity size={13} />
            <span>Environment Control Active</span>
          </div>
          <h2>Welcome, {user?.name || 'Team Member'}</h2>
          <p>
            {isAdmin && 'You have full administrative privileges to register settings, propose changes, and execute approvals.'}
            {user?.role === 'editor' && 'You have Editor access to view the settings register, propose configuration changes, and track approvals.'}
            {user?.role === 'viewer' && 'You have Viewer access with read-only visibility into the settings register, change proposals, and audit history.'}
          </p>
        </div>

        <div className="banner-actions">
          {canPropose && (
            <Link to="/changes" className="btn btn-light-accent">
              <GitPullRequest size={16} />
              <span>Propose Change</span>
            </Link>
          )}
          {canCreateSetting && (
            <Link to="/settings" className="btn btn-white">
              <PlusCircle size={16} />
              <span>Register Setting</span>
            </Link>
          )}
          <button
            className="btn btn-glass-icon"
            onClick={handleManualRefresh}
            disabled={refreshing}
            title="Refresh statistics"
          >
            <RefreshCw size={16} className={refreshing ? 'spinner-animation' : ''} />
          </button>
        </div>
      </div>

      {/* Metrics Stat Cards Grid */}
      <div className="stats-cards-grid">
        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">Registered Settings</span>
            <div className="metric-icon-wrap icon-blue">
              <Sliders size={20} />
            </div>
          </div>
          <div className="metric-number">{totalSettings}</div>
          <div className="metric-meta">
            Across <strong>{totalCategories}</strong> distinct categories
          </div>
          <Link to="/settings" className="metric-link">
            <span>View settings register</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">Pending Proposals</span>
            <div className="metric-icon-wrap icon-amber">
              <Clock size={20} />
            </div>
          </div>
          <div className="metric-number">{requests.pending}</div>
          <div className="metric-meta">
            Awaiting administrator review
          </div>
          <Link to={isAdmin ? '/approvals' : '/changes'} className="metric-link">
            <span>{isAdmin ? 'Review in approval panel' : 'View pending queue'}</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">Approved Changes</span>
            <div className="metric-icon-wrap icon-emerald">
              <CheckCircle2 size={20} />
            </div>
          </div>
          <div className="metric-number">{requests.approved}</div>
          <div className="metric-meta">
            Successfully applied to production
          </div>
          <Link to="/history?status=approved" className="metric-link">
            <span>View approved records</span>
            <ArrowRight size={13} />
          </Link>
        </div>

        <div className="metric-card">
          <div className="metric-header">
            <span className="metric-title">Rejected Proposals</span>
            <div className="metric-icon-wrap icon-rose">
              <XCircle size={20} />
            </div>
          </div>
          <div className="metric-number">{requests.rejected}</div>
          <div className="metric-meta">
            Dismissed without modifying settings
          </div>
          <Link to="/history?status=rejected" className="metric-link">
            <span>View rejected history</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>

      {/* Recent Activity Section */}
      <div className="dashboard-section">
        <div className="section-header">
          <div>
            <h3>Recent Configuration Activity</h3>
            <p className="section-subtitle">Real-time log of proposed, approved, and rejected configuration changes</p>
          </div>
          <Link to="/history" className="btn btn-secondary btn-sm">
            <span>Full Audit Trail</span>
            <ArrowRight size={14} />
          </Link>
        </div>

        {recentChanges.length === 0 ? (
          <EmptyState
            title="No activity recorded yet"
            description="When team members propose or review settings changes, they will appear here in chronological order."
          />
        ) : (
          <div className="recent-activity-list">
            {recentChanges.map((change) => {
              const settingName = change.setting?.settingName || 'Unknown Setting';
              const settingKey = change.setting?.settingKey || 'KEY';
              const requesterName = change.requestedBy?.name || 'Unknown User';
              const formattedDate = new Date(change.requestedAt || change.createdAt).toLocaleString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
              });

              return (
                <div key={change._id} className="activity-card">
                  <div className="activity-card-header">
                    <div className="activity-setting-info">
                      <span className="setting-key-tag font-mono">{settingKey}</span>
                      <h4 className="setting-display-name">{settingName}</h4>
                    </div>
                    <div className="activity-header-meta">
                      <StatusBadge status={change.status} />
                      <span className="activity-timestamp">{formattedDate}</span>
                    </div>
                  </div>

                  <div className="activity-diff-preview">
                    <DiffViewer
                      oldValue={change.oldValue}
                      proposedValue={change.proposedValue}
                      dataType={change.setting?.dataType}
                      compact
                    />
                  </div>

                  <div className="activity-footer">
                    <div className="activity-reason">
                      <span className="reason-label">Reason:</span>
                      <span className="reason-text">"{change.reason}"</span>
                    </div>
                    <div className="activity-requester">
                      Proposed by <strong>{requesterName}</strong>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;

