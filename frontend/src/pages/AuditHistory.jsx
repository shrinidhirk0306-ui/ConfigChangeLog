import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  History, 
  Search, 
  CheckCircle2, 
  XCircle, 
  RefreshCw, 
  User, 
  ShieldCheck, 
  X 
} from 'lucide-react';
import historyService from '../services/historyService';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import StatusBadge, { DataTypeBadge } from '../components/StatusBadge';
import EmptyState from '../components/EmptyState';
import DiffViewer from '../components/DiffViewer';

export const AuditHistory = () => {
  const { addToast } = useToast();

  const [historyItems, setHistoryItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const fetchHistory = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      const res = await historyService.getHistory({
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: searchTerm,
      });
      if (res.success && Array.isArray(res.data)) {
        setHistoryItems(res.data);
      }
    } catch (err) {
      addToast(err.message || 'Failed to fetch audit history', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [statusFilter, searchTerm, addToast]);

  useEffect(() => {
    let ignore = false;
    historyService.getHistory({
      status: statusFilter !== 'all' ? statusFilter : undefined,
      search: searchTerm,
    })
      .then((res) => {
        if (!ignore && res.success && Array.isArray(res.data)) {
          setHistoryItems(res.data);
        }
      })
      .catch((err) => {
        if (!ignore) {
          addToast(err.message || 'Failed to fetch audit history', 'error');
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [statusFilter, searchTerm, addToast]);

  const filteredItems = useMemo(() => {
    if (!searchTerm.trim()) return historyItems;
    const term = searchTerm.toLowerCase();
    return historyItems.filter(
      (h) =>
        h.setting?.settingName?.toLowerCase().includes(term) ||
        h.setting?.settingKey?.toLowerCase().includes(term) ||
        h.reason?.toLowerCase().includes(term) ||
        h.reviewComment?.toLowerCase().includes(term) ||
        h.requestedBy?.name?.toLowerCase().includes(term) ||
        h.reviewedBy?.name?.toLowerCase().includes(term)
    );
  }, [historyItems, searchTerm]);

  return (
    <div className="history-page">
      {/* Header */}
      <div className="page-header-row">
        <div>
          <h3>Configuration Audit History</h3>
          <p className="page-header-sub">
            Immutable timeline of approved and rejected changes with before-and-after audit logs
          </p>
        </div>

        <div className="page-actions-group">
          <button
            className="btn btn-secondary btn-icon-only"
            onClick={() => fetchHistory(true)}
            disabled={refreshing}
            title="Refresh audit history"
          >
            <RefreshCw size={16} className={refreshing ? 'spinner-animation' : ''} />
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="filter-controls-card">
        <div className="filter-tabs-row">
          <button
            className={`filter-tab ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => setStatusFilter('all')}
          >
            All Finalized ({historyItems.length})
          </button>
          <button
            className={`filter-tab ${statusFilter === 'approved' ? 'active' : ''}`}
            onClick={() => setStatusFilter('approved')}
          >
            <CheckCircle2 size={14} className="tab-icon-emerald" />
            <span>Approved Only</span>
          </button>
          <button
            className={`filter-tab ${statusFilter === 'rejected' ? 'active' : ''}`}
            onClick={() => setStatusFilter('rejected')}
          >
            <XCircle size={14} className="tab-icon-rose" />
            <span>Rejected Only</span>
          </button>
        </div>

        <div className="search-input-wrap" style={{ marginTop: '12px' }}>
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="Search audit trail by key, reason, or reviewer..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button
              className="search-clear-btn"
              onClick={() => setSearchTerm('')}
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      {/* History List */}
      {loading ? (
        <LoadingSpinner text="Retrieving audit records..." fullHeight />
      ) : filteredItems.length === 0 ? (
        <EmptyState
          icon={History}
          title="No history records found"
          description={
            searchTerm
              ? `No records matching "${searchTerm}".`
              : 'There are currently no finalized (approved or rejected) changes on record.'
          }
        />
      ) : (
        <div className="history-timeline-list">
          {filteredItems.map((record) => {
            const settingName = record.setting?.settingName || 'Unknown Setting';
            const settingKey = record.setting?.settingKey || 'KEY';
            const requester = record.requestedBy?.name || 'Unknown User';
            const reviewer = record.reviewedBy?.name || 'Administrator';

            const requestedDate = new Date(record.requestedAt || record.createdAt).toLocaleString(undefined, {
              dateStyle: 'medium',
              timeStyle: 'short',
            });
            const reviewedDate = record.reviewedAt
              ? new Date(record.reviewedAt).toLocaleString(undefined, {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })
              : 'N/A';

            return (
              <div key={record._id} className="history-entry-card">
                <div className="history-card-header">
                  <div className="history-title-group">
                    <span className="setting-key-tag font-mono">{settingKey}</span>
                    <h4 className="history-setting-name">{settingName}</h4>
                  </div>
                  <div className="history-header-meta">
                    <StatusBadge status={record.status} size="md" />
                    <DataTypeBadge dataType={record.setting?.dataType} />
                  </div>
                </div>

                {/* Before-and-After Comparison */}
                <div className="history-diff-container">
                  <DiffViewer
                    oldValue={record.oldValue}
                    proposedValue={record.proposedValue}
                    dataType={record.setting?.dataType}
                  />
                </div>

                {/* Audit Context Bar */}
                <div className="history-audit-meta">
                  <div className="audit-col">
                    <span className="audit-label">PROPOSED BY</span>
                    <span className="audit-val">
                      <User size={13} />
                      {requester}
                    </span>
                    <span className="audit-sub-time">{requestedDate}</span>
                  </div>

                  <div className="audit-col">
                    <span className="audit-label">
                      {record.status === 'approved' ? 'APPROVED BY' : 'REJECTED BY'}
                    </span>
                    <span className="audit-val">
                      <ShieldCheck size={13} />
                      {reviewer}
                    </span>
                    <span className="audit-sub-time">{reviewedDate}</span>
                  </div>

                  <div className="audit-col-full">
                    <div className="audit-reason-block">
                      <div className="audit-label">STATED REASON:</div>
                      <p className="audit-reason-quote">"{record.reason}"</p>
                    </div>

                    {record.reviewComment && (
                      <div className="audit-reviewer-note">
                        <div className="audit-label">REVIEWER NOTE:</div>
                        <p className="audit-note-quote">"{record.reviewComment}"</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default AuditHistory;

