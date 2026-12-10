import React, { useState, useEffect, useCallback } from 'react';
import { 
  CheckCircle2, 
  XCircle, 
  Clock, 
  RefreshCw, 
  User, 
  Calendar, 
  ShieldCheck, 
  MessageSquare
} from 'lucide-react';
import changesService from '../services/changesService';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import DiffViewer from '../components/DiffViewer';
import ConfirmModal from '../components/ConfirmModal';
import { DataTypeBadge } from '../components/StatusBadge';

export const ApprovalPanel = () => {
  const { addToast } = useToast();

  const [pendingChanges, setPendingChanges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Modal action states
  const [selectedChange, setSelectedChange] = useState(null);
  const [modalAction, setModalAction] = useState(null); // 'approve' | 'reject'
  const [actionLoading, setActionLoading] = useState(false);

  const fetchPending = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      const res = await changesService.getChanges({ status: 'pending' });
      if (res.success && Array.isArray(res.data)) {
        setPendingChanges(res.data);
      }
    } catch (err) {
      addToast(err.message || 'Failed to load pending change queue', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [addToast]);

  useEffect(() => {
    let ignore = false;
    changesService.getChanges({ status: 'pending' })
      .then((res) => {
        if (!ignore && res.success && Array.isArray(res.data)) {
          setPendingChanges(res.data);
        }
      })
      .catch((err) => {
        if (!ignore) {
          addToast(err.message || 'Failed to load pending change queue', 'error');
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [addToast]);

  const openApproveModal = (change) => {
    setSelectedChange(change);
    setModalAction('approve');
  };

  const openRejectModal = (change) => {
    setSelectedChange(change);
    setModalAction('reject');
  };

  const handleModalConfirm = async (reviewComment) => {
    if (!selectedChange || !modalAction) return;

    try {
      setActionLoading(true);
      if (modalAction === 'approve') {
        const res = await changesService.approveChange(selectedChange._id, reviewComment);
        addToast(
          res.message || `Change request approved and applied to setting!`,
          'success'
        );
      } else {
        const res = await changesService.rejectChange(selectedChange._id, reviewComment);
        addToast(
          res.message || `Change request rejected. Active setting was not modified.`,
          'info'
        );
      }

      // Close modal and refresh pending queue
      setSelectedChange(null);
      setModalAction(null);
      fetchPending();
    } catch (err) {
      addToast(err.message || `Failed to ${modalAction} change request`, 'error');
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="approvals-page">
      {/* Page Header */}
      <div className="page-header-row">
        <div>
          <div className="admin-badge-row">
            <span className="admin-tag">
              <ShieldCheck size={13} />
              <span>Admin Authorized Module</span>
            </span>
          </div>
          <h3>Configuration Approval & Review Panel</h3>
          <p className="page-header-sub">
            Review proposed modifications, verify business justifications, and authorize production value updates
          </p>
        </div>

        <div className="page-actions-group">
          <button
            className="btn btn-secondary btn-icon-only"
            onClick={() => fetchPending(true)}
            disabled={refreshing}
            title="Refresh pending queue"
          >
            <RefreshCw size={16} className={refreshing ? 'spinner-animation' : ''} />
          </button>
        </div>
      </div>

      {/* Queue Banner Card */}
      <div className="approval-triage-banner">
        <div className="triage-info">
          <Clock size={20} className="text-amber" />
          <span>
            <strong>{pendingChanges.length}</strong> change request{pendingChanges.length === 1 ? '' : 's'} awaiting administrative review.
          </span>
        </div>
        <div className="triage-notice">
          Approved values immediately overwrite live configurations. Rejected requests preserve the setting unchanged.
        </div>
      </div>

      {/* Pending Items List */}
      {loading ? (
        <LoadingSpinner text="Fetching review queue..." fullHeight />
      ) : pendingChanges.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="All Caught Up!"
          description="There are currently zero pending change requests requiring review. You are completely up to date."
        />
      ) : (
        <div className="pending-queue-grid">
          {pendingChanges.map((change) => {
            const settingName = change.setting?.settingName || 'Unknown Setting';
            const settingKey = change.setting?.settingKey || 'KEY';
            const requesterName = change.requestedBy?.name || 'Unknown User';
            const requestedDate = new Date(change.requestedAt || change.createdAt).toLocaleString(undefined, {
              dateStyle: 'medium',
              timeStyle: 'short',
            });

            return (
              <div key={change._id} className="approval-triage-card">
                <div className="triage-card-header">
                  <div>
                    <span className="setting-key-tag font-mono">{settingKey}</span>
                    <h4 className="triage-setting-title">{settingName}</h4>
                  </div>
                  <DataTypeBadge dataType={change.setting?.dataType} />
                </div>

                {/* Diff Comparison */}
                <div className="triage-diff-wrap">
                  <DiffViewer
                    oldValue={change.oldValue}
                    proposedValue={change.proposedValue}
                    dataType={change.setting?.dataType}
                  />
                </div>

                {/* Justification Box */}
                <div className="triage-justification-card">
                  <div className="justification-meta">
                    <span className="meta-sub-item">
                      <User size={13} />
                      Proposed by: <strong>{requesterName}</strong>
                    </span>
                    <span className="meta-sub-item">
                      <Calendar size={13} />
                      Submitted: <strong>{requestedDate}</strong>
                    </span>
                  </div>

                  <div className="justification-body">
                    <MessageSquare size={14} className="text-muted" />
                    <p className="justification-quote">"{change.reason}"</p>
                  </div>
                </div>

                {/* Triage Action Bar */}
                <div className="triage-action-bar">
                  <button
                    className="btn btn-danger btn-sm"
                    onClick={() => openRejectModal(change)}
                  >
                    <XCircle size={15} />
                    <span>Reject Proposal</span>
                  </button>

                  <button
                    className="btn btn-success btn-sm"
                    onClick={() => openApproveModal(change)}
                  >
                    <CheckCircle2 size={15} />
                    <span>Approve & Apply</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Confirmation Modal for Approve or Reject */}
      <ConfirmModal
        isOpen={!!selectedChange && !!modalAction}
        title={
          modalAction === 'approve'
            ? `Approve Change: ${selectedChange?.setting?.settingKey}`
            : `Reject Change: ${selectedChange?.setting?.settingKey}`
        }
        message={
          modalAction === 'approve'
            ? `Are you sure you want to approve this change? The active setting "${selectedChange?.setting?.settingName}" will be immediately updated to the proposed value.`
            : `Are you sure you want to reject this change? The active setting will remain unchanged at its current value.`
        }
        confirmText={modalAction === 'approve' ? 'Confirm Approval' : 'Confirm Rejection'}
        confirmVariant={modalAction === 'approve' ? 'success' : 'danger'}
        commentLabel="Review Note / Comments"
        commentPlaceholder={
          modalAction === 'approve'
            ? 'e.g. Approved per Sprint 42 architecture sign-off...'
            : 'e.g. Rejected: Memory allocation limits exceed cluster capacity...'
        }
        onConfirm={handleModalConfirm}
        onClose={() => {
          setSelectedChange(null);
          setModalAction(null);
        }}
        loading={actionLoading}
      />
    </div>
  );
};

export default ApprovalPanel;

