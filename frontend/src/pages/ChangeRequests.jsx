import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { 
  GitPullRequest, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  RefreshCw, 
  Sliders, 
  User, 
  Calendar, 
  MessageSquare, 
  ArrowRight 
} from 'lucide-react';
import changesService from '../services/changesService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge, { DataTypeBadge } from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import DiffViewer from '../components/DiffViewer';

export const ChangeRequests = () => {
  const { isAdmin, canPropose } = useAuth();
  const { addToast } = useToast();

  const [changes, setChanges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');

  const fetchChanges = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      const res = await changesService.getChanges({
        status: statusFilter !== 'all' ? statusFilter : undefined,
      });
      if (res.success && Array.isArray(res.data)) {
        setChanges(res.data);
      }
    } catch (err) {
      addToast(err.message || 'Failed to fetch change requests', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter, addToast]);

  useEffect(() => {
    let ignore = false;
    changesService.getChanges({
      status: statusFilter !== 'all' ? statusFilter : undefined,
    })
      .then((res) => {
        if (!ignore && res.success && Array.isArray(res.data)) {
          setChanges(res.data);
        }
      })
      .catch((err) => {
        if (!ignore) {
          addToast(err.message || 'Failed to fetch change requests', 'error');
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [statusFilter, addToast]);

  return (
    <div className="changes-page">
      {/* Page Header */}
      <div className="page-header-row">
        <div>
          <h3>Configuration Change Proposals</h3>
          <p className="page-header-sub">
            Review submitted changes, compare proposed values, and track approval status
          </p>
        </div>

        <div className="page-actions-group">
          {canPropose && (
            <Link to="/settings" className="btn btn-primary">
              <Sliders size={16} />
              <span>Propose from Settings</span>
            </Link>
          )}
          <button
            className="btn btn-secondary btn-icon-only"
            onClick={() => fetchChanges(true)}
            disabled={refreshing}
            title="Refresh changes list"
          >
            <RefreshCw size={16} className={refreshing ? 'spinner-animation' : ''} />
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="filter-controls-card">
        <div className="filter-tabs-row">
          <button
            className={`filter-tab ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            All Requests ({changes.length})
          </button>
          <button
            className={`filter-tab ${statusFilter === 'pending' ? 'active' : ''}`}
            onClick={() => setStatusFilter('pending')}
          >
            <Clock size={14} className="tab-icon-amber" />
            <span>Pending</span>
          </button>
          <button
            className={`filter-tab ${statusFilter === 'approved' ? 'active' : ''}`}
            onClick={() => setStatusFilter('approved')}
          >
            <CheckCircle2 size={14} className="tab-icon-emerald" />
            <span>Approved</span>
          </button>
          <button
            className={`filter-tab ${statusFilter === 'rejected' ? 'active' : ''}`}
            onClick={() => setStatusFilter('rejected')}
          >
            <XCircle size={14} className="tab-icon-rose" />
            <span>Rejected</span>
          </button>
        </div>
      </div>

      {/* Changes List */}
      {loading ? (
        <LoadingSpinner text="Loading change requests..." fullHeight />
      ) : changes.length === 0 ? (
        <EmptyState
          icon={GitPullRequest}
          title={`No ${statusFilter !== 'all' ? statusFilter : ''} change proposals found`}
          description={
            statusFilter === 'pending'
              ? 'There are no change requests waiting for approval.'
              : 'Submit a new change proposal from the Settings Register to see it tracked here.'
          }
          action={
            canPropose ? (
              <Link to="/settings" className="btn btn-primary btn-sm">
                <Sliders size={14} />
                <span>Go to Settings Register</span>
              </Link>
            ) : null
          }
        />
      ) : (
        <div className="changes-list-grid">
          {changes.map((item) => {
            const settingName = item.setting?.settingName || 'Unknown Setting';
            const settingKey = item.setting?.settingKey || 'KEY';
            const requesterName = item.requestedBy?.name || 'Unknown User';
            const reviewerName = item.reviewedBy?.name;
            const requestedDate = new Date(item.requestedAt || item.createdAt).toLocaleString(undefined, {
              dateStyle: 'medium',
              timeStyle: 'short',
            });
            const reviewedDate = item.reviewedAt
              ? new Date(item.reviewedAt).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })
              : null;

            return (
              <div key={item._id} className="proposal-detail-card">
                <div className="proposal-card-header">
                  <div className="proposal-key-block">
                    <span className="setting-key-tag font-mono">{settingKey}</span>
                    <h4 className="proposal-setting-title">{settingName}</h4>
                  </div>
                  <div className="proposal-header-status">
                    <StatusBadge status={item.status} size="md" />
                    {item.setting?.dataType && (
                      <DataTypeBadge dataType={item.setting.dataType} />
                    )}
                  </div>
                </div>

                {/* Before-and-After Value Comparison */}
                <div className="proposal-diff-section">
                  <DiffViewer
                    oldValue={item.oldValue}
                    proposedValue={item.proposedValue}
                    dataType={item.setting?.dataType}
                  />
                </div>

                {/* Justification & Context */}
                <div className="proposal-meta-box">
                  <div className="proposal-meta-row">
                    <div className="meta-item">
                      <User size={14} />
                      <span>
                        Requested by <strong>{requesterName}</strong>
                      </span>
                    </div>
                    <div className="meta-item">
                      <Calendar size={14} />
                      <span>{requestedDate}</span>
                    </div>
                  </div>

                  <div className="proposal-reason-box">
                    <div className="reason-header">
                      <MessageSquare size={13} />
                      <span>Stated Justification:</span>
                    </div>
                    <p className="reason-content">"{item.reason}"</p>
                  </div>

                  {/* Reviewer notes if finalized */}
                  {item.status !== 'pending' && (
                    <div className={`proposal-review-box review-box-${item.status}`}>
                      <div className="review-meta">
                        {item.status === 'approved' ? (
                          <CheckCircle2 size={14} className="text-emerald" />
                        ) : (
                          <XCircle size={14} className="text-rose" />
                        )}
                        <span>
                          {item.status === 'approved' ? 'Approved' : 'Rejected'} by{' '}
                          <strong>{reviewerName || 'Admin'}</strong> {reviewedDate && `on ${reviewedDate}`}
                        </span>
                      </div>
                      {item.reviewComment && (
                        <p className="review-comment-text">Note: "{item.reviewComment}"</p>
                      )}
                    </div>
                  )}

                  {/* Quick link for Admin if request is pending */}
                  {isAdmin && item.status === 'pending' && (
                    <div className="proposal-card-actions">
                      <Link to="/approvals" className="btn btn-outline-primary btn-sm">
                        <span>Take action in Approval Panel</span>
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ChangeRequests;

