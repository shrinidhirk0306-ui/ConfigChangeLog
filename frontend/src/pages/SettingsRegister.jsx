import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Search, 
  PlusCircle, 
  Filter, 
  Edit, 
  RefreshCw, 
  X, 
  Sliders 
} from 'lucide-react';
import settingsService from '../services/settingsService';
import changesService from '../services/changesService';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import LoadingSpinner from '../components/LoadingSpinner';
import EmptyState from '../components/EmptyState';
import { DataTypeBadge } from '../components/StatusBadge';

export const SettingsRegister = () => {
  const { canPropose, canCreateSetting } = useAuth();
  const { addToast } = useToast();

  const [settings, setSettings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showProposeModal, setShowProposeModal] = useState(false);
  const [selectedSettingForProposal, setSelectedSettingForProposal] = useState(null);

  // Form states for Create Setting (Admin only)
  const [createForm, setCreateForm] = useState({
    settingName: '',
    settingKey: '',
    description: '',
    category: 'General',
    dataType: 'string',
    currentValue: '',
  });
  const [createSubmitting, setCreateSubmitting] = useState(false);
  const [createError, setCreateError] = useState('');

  // Form states for Propose Change (Admin and Editor)
  const [proposalForm, setProposalForm] = useState({
    proposedValue: '',
    reason: '',
  });
  const [proposalSubmitting, setProposalSubmitting] = useState(false);
  const [proposalError, setProposalError] = useState('');

  // Fetch settings from API
  const fetchSettings = useCallback(async (isManual = false) => {
    try {
      if (isManual) setRefreshing(true);
      const res = await settingsService.getSettings({
        category: selectedCategory,
        search: searchTerm,
      });
      if (res.success && Array.isArray(res.data)) {
        setSettings(res.data);
      }
    } catch (err) {
      addToast(err.message || 'Failed to retrieve settings', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedCategory, searchTerm, addToast]);

  useEffect(() => {
    let ignore = false;
    settingsService.getSettings({
      category: selectedCategory,
      search: searchTerm,
    })
      .then((res) => {
        if (!ignore && res.success && Array.isArray(res.data)) {
          setSettings(res.data);
        }
      })
      .catch((err) => {
        if (!ignore) {
          addToast(err.message || 'Failed to retrieve settings', 'error');
        }
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [selectedCategory, searchTerm, addToast]);

  // Extract unique categories for filter tabs
  const categoriesList = useMemo(() => {
    const set = new Set();
    settings.forEach((s) => {
      if (s.category) set.add(s.category);
    });
    return ['all', ...Array.from(set)];
  }, [settings]);

  // Debounced/Client search filtering
  const filteredSettings = useMemo(() => {
    if (!searchTerm.trim()) return settings;
    const term = searchTerm.toLowerCase();
    return settings.filter(
      (s) =>
        s.settingName?.toLowerCase().includes(term) ||
        s.settingKey?.toLowerCase().includes(term) ||
        s.description?.toLowerCase().includes(term)
    );
  }, [settings, searchTerm]);

  // Handle Create Setting Submission (Admin only)
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    setCreateError('');

    if (!createForm.settingName.trim() || !createForm.settingKey.trim()) {
      setCreateError('Setting name and setting key are required.');
      return;
    }

    let parsedValue = createForm.currentValue;
    if (createForm.dataType === 'number') {
      parsedValue = Number(createForm.currentValue);
      if (isNaN(parsedValue)) {
        setCreateError('Please enter a valid numeric value.');
        return;
      }
    } else if (createForm.dataType === 'boolean') {
      parsedValue = createForm.currentValue === 'true' || createForm.currentValue === true;
    } else if (createForm.dataType === 'JSON') {
      try {
        parsedValue = typeof createForm.currentValue === 'string'
          ? JSON.parse(createForm.currentValue)
          : createForm.currentValue;
      } catch (jsonErr) {
        setCreateError('Invalid JSON format: ' + jsonErr.message);
        return;
      }
    }

    try {
      setCreateSubmitting(true);
      const payload = {
        settingName: createForm.settingName.trim(),
        settingKey: createForm.settingKey.trim().toUpperCase(),
        description: createForm.description.trim(),
        category: createForm.category.trim() || 'General',
        dataType: createForm.dataType,
        currentValue: parsedValue,
      };

      const res = await settingsService.createSetting(payload);
      addToast(res.message || 'Setting registered successfully!', 'success');
      setShowCreateModal(false);
      setCreateForm({
        settingName: '',
        settingKey: '',
        description: '',
        category: 'General',
        dataType: 'string',
        currentValue: '',
      });
      fetchSettings();
    } catch (err) {
      setCreateError(err.message || 'Failed to create setting.');
    } finally {
      setCreateSubmitting(false);
    }
  };

  // Open Propose Change Modal
  const openProposeModal = (setting) => {
    setSelectedSettingForProposal(setting);
    let initialVal = setting.currentValue;
    if (setting.dataType === 'JSON') {
      initialVal = JSON.stringify(setting.currentValue, null, 2);
    } else if (setting.dataType === 'boolean') {
      initialVal = String(setting.currentValue);
    }
    setProposalForm({
      proposedValue: initialVal,
      reason: '',
    });
    setProposalError('');
    setShowProposeModal(true);
  };

  // Handle Propose Change Submission
  const handleProposalSubmit = async (e) => {
    e.preventDefault();
    setProposalError('');

    if (!proposalForm.reason || proposalForm.reason.trim().length < 5) {
      setProposalError('A mandatory reason of at least 5 characters is required.');
      return;
    }

    let parsedVal = proposalForm.proposedValue;
    if (selectedSettingForProposal.dataType === 'number') {
      parsedVal = Number(proposalForm.proposedValue);
      if (isNaN(parsedVal)) {
        setProposalError('Proposed value must be a valid number.');
        return;
      }
    } else if (selectedSettingForProposal.dataType === 'boolean') {
      parsedVal = proposalForm.proposedValue === 'true' || proposalForm.proposedValue === true;
    } else if (selectedSettingForProposal.dataType === 'JSON') {
      try {
        parsedVal = JSON.parse(proposalForm.proposedValue);
      } catch (jsonErr) {
        setProposalError('Invalid JSON syntax: ' + jsonErr.message);
        return;
      }
    }

    try {
      setProposalSubmitting(true);
      const res = await changesService.createChange({
        setting: selectedSettingForProposal._id,
        proposedValue: parsedVal,
        reason: proposalForm.reason.trim(),
      });

      addToast(res.message || 'Change request submitted for review!', 'success');
      setShowProposeModal(false);
      setSelectedSettingForProposal(null);
    } catch (err) {
      setProposalError(err.message || 'Failed to submit change proposal.');
    } finally {
      setProposalSubmitting(false);
    }
  };

  return (
    <div className="settings-page">
      {/* Top Controls Bar */}
      <div className="page-header-row">
        <div>
          <h3>Application Settings Register</h3>
          <p className="page-header-sub">
            Centralized registry of application configurations, defaults, and feature flags
          </p>
        </div>

        <div className="page-actions-group">
          {/* Create button strictly rendered for Admin */}
          {canCreateSetting && (
            <button
              className="btn btn-primary"
              onClick={() => {
                setCreateError('');
                setShowCreateModal(true);
              }}
            >
              <PlusCircle size={16} />
              <span>Register Setting</span>
            </button>
          )}

          <button
            className="btn btn-secondary btn-icon-only"
            onClick={() => fetchSettings(true)}
            disabled={refreshing}
            title="Refresh settings list"
          >
            <RefreshCw size={16} className={refreshing ? 'spinner-animation' : ''} />
          </button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="filter-controls-card">
        <div className="search-input-wrap">
          <Search size={16} className="search-icon" />
          <input
            type="text"
            placeholder="Search by setting name, key, or description..."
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

        <div className="category-pills-row">
          <span className="pills-label">
            <Filter size={13} />
            <span>Category:</span>
          </span>
          {categoriesList.map((cat) => (
            <button
              key={cat}
              className={`category-pill ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat === 'all' ? 'All Settings' : cat}
            </button>
          ))}
        </div>
      </div>

      {/* Settings Table Card */}
      {loading ? (
        <LoadingSpinner text="Fetching settings register..." fullHeight />
      ) : filteredSettings.length === 0 ? (
        <EmptyState
          icon={Sliders}
          title="No settings found"
          description={
            searchTerm
              ? `No configurations matched your search "${searchTerm}".`
              : 'The settings register is currently empty.'
          }
          action={
            canCreateSetting ? (
              <button className="btn btn-primary btn-sm" onClick={() => setShowCreateModal(true)}>
                <PlusCircle size={14} />
                <span>Register First Setting</span>
              </button>
            ) : null
          }
        />
      ) : (
        <div className="table-responsive-card">
          <table className="saas-table">
            <thead>
              <tr>
                <th>Setting Name & Key</th>
                <th>Category</th>
                <th>Data Type</th>
                <th>Current Active Value</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredSettings.map((s) => (
                <tr key={s._id}>
                  <td>
                    <div className="setting-title-cell">
                      <span className="setting-name-bold">{s.settingName}</span>
                      <span className="setting-key-code font-mono">{s.settingKey}</span>
                      {s.description && (
                        <span className="setting-desc-sub">{s.description}</span>
                      )}
                    </div>
                  </td>
                  <td>
                    <span className="category-tag">{s.category || 'General'}</span>
                  </td>
                  <td>
                    <DataTypeBadge dataType={s.dataType} />
                  </td>
                  <td>
                    <div className="current-value-preview">
                      {typeof s.currentValue === 'boolean' ? (
                        <span className={`diff-boolean ${s.currentValue ? 'bool-true' : 'bool-false'}`}>
                          {s.currentValue ? 'true' : 'false'}
                        </span>
                      ) : typeof s.currentValue === 'object' ? (
                        <pre className="json-preview-inline">
                          {JSON.stringify(s.currentValue)}
                        </pre>
                      ) : (
                        <span className="scalar-value">{String(s.currentValue)}</span>
                      )}
                    </div>
                  </td>
                  <td className="text-right">
                    {canPropose ? (
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => openProposeModal(s)}
                        title="Propose a change to this setting"
                      >
                        <Edit size={14} />
                        <span>Propose Change</span>
                      </button>
                    ) : (
                      <span className="read-only-tag" title="Viewers have read-only access">
                        Read-Only
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: Register New Setting (Admin Only)                        */}
      {/* ============================================================== */}
      {showCreateModal && canCreateSetting && (
        <div className="modal-backdrop" onClick={() => setShowCreateModal(false)}>
          <div className="modal-dialog modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <PlusCircle size={22} className="modal-icon-primary" />
                <h3>Register New Application Setting</h3>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setShowCreateModal(false)}
                disabled={createSubmitting}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit}>
              <div className="modal-body">
                {createError && (
                  <div className="alert-banner alert-error" role="alert">
                    <span>{createError}</span>
                  </div>
                )}

                <div className="form-grid-2">
                  <div className="form-group">
                    <label htmlFor="create-name">
                      Setting Display Name <span className="required-star">*</span>
                    </label>
                    <input
                      id="create-name"
                      type="text"
                      required
                      placeholder="e.g. Session Timeout Minutes"
                      value={createForm.settingName}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, settingName: e.target.value })
                      }
                      disabled={createSubmitting}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="create-key">
                      Setting Key (UPPERCASE) <span className="required-star">*</span>
                    </label>
                    <input
                      id="create-key"
                      type="text"
                      required
                      placeholder="e.g. SESSION_TIMEOUT_MINS"
                      className="font-mono"
                      value={createForm.settingKey}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          settingKey: e.target.value.toUpperCase().replace(/\s+/g, '_'),
                        })
                      }
                      disabled={createSubmitting}
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="form-group">
                    <label htmlFor="create-cat">Category</label>
                    <input
                      id="create-cat"
                      type="text"
                      placeholder="e.g. Security, Database, UI"
                      value={createForm.category}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, category: e.target.value })
                      }
                      disabled={createSubmitting}
                    />
                  </div>

                  <div className="form-group">
                    <label htmlFor="create-datatype">Data Type</label>
                    <select
                      id="create-datatype"
                      value={createForm.dataType}
                      onChange={(e) => {
                        const newType = e.target.value;
                        let defaultVal = '';
                        if (newType === 'boolean') defaultVal = 'false';
                        if (newType === 'number') defaultVal = '0';
                        if (newType === 'JSON') defaultVal = '{\n  "key": "value"\n}';
                        setCreateForm({
                          ...createForm,
                          dataType: newType,
                          currentValue: defaultVal,
                        });
                      }}
                      disabled={createSubmitting}
                    >
                      <option value="string">string</option>
                      <option value="number">number</option>
                      <option value="boolean">boolean</option>
                      <option value="JSON">JSON</option>
                    </select>
                  </div>
                </div>

                <div className="form-group">
                  <label htmlFor="create-desc">Description</label>
                  <input
                    id="create-desc"
                    type="text"
                    placeholder="Briefly describe what this configuration controls"
                    value={createForm.description}
                    onChange={(e) =>
                      setCreateForm({ ...createForm, description: e.target.value })
                    }
                    disabled={createSubmitting}
                  />
                </div>

                {/* Type-Aware Value Input */}
                <div className="form-group">
                  <label htmlFor="create-val">
                    Initial Current Value <span className="required-star">*</span>
                  </label>

                  {createForm.dataType === 'boolean' ? (
                    <select
                      id="create-val"
                      value={String(createForm.currentValue)}
                      onChange={(e) =>
                        setCreateForm({
                          ...createForm,
                          currentValue: e.target.value === 'true',
                        })
                      }
                      disabled={createSubmitting}
                    >
                      <option value="false">false</option>
                      <option value="true">true</option>
                    </select>
                  ) : createForm.dataType === 'number' ? (
                    <input
                      id="create-val"
                      type="number"
                      required
                      step="any"
                      placeholder="0"
                      value={createForm.currentValue}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, currentValue: e.target.value })
                      }
                      disabled={createSubmitting}
                    />
                  ) : createForm.dataType === 'JSON' ? (
                    <textarea
                      id="create-val"
                      rows={5}
                      className="font-mono"
                      placeholder='{\n  "example": true\n}'
                      value={createForm.currentValue}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, currentValue: e.target.value })
                      }
                      disabled={createSubmitting}
                    />
                  ) : (
                    <input
                      id="create-val"
                      type="text"
                      required
                      placeholder="Configuration string value"
                      value={createForm.currentValue}
                      onChange={(e) =>
                        setCreateForm({ ...createForm, currentValue: e.target.value })
                      }
                      disabled={createSubmitting}
                    />
                  )}
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowCreateModal(false)}
                  disabled={createSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={createSubmitting}
                >
                  {createSubmitting ? 'Registering...' : 'Register Setting'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: Propose Change (Admin and Editor)                       */}
      {/* ============================================================== */}
      {showProposeModal && selectedSettingForProposal && (
        <div className="modal-backdrop" onClick={() => setShowProposeModal(false)}>
          <div className="modal-dialog modal-lg" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <Edit size={22} className="modal-icon-primary" />
                <h3>Propose Change: {selectedSettingForProposal.settingName}</h3>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setShowProposeModal(false)}
                disabled={proposalSubmitting}
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleProposalSubmit}>
              <div className="modal-body">
                {proposalError && (
                  <div className="alert-banner alert-error" role="alert">
                    <span>{proposalError}</span>
                  </div>
                )}

                <div className="proposal-setting-summary">
                  <div className="summary-field">
                    <span className="summary-label">Key:</span>
                    <span className="summary-code font-mono">
                      {selectedSettingForProposal.settingKey}
                    </span>
                  </div>
                  <div className="summary-field">
                    <span className="summary-label">Type:</span>
                    <DataTypeBadge dataType={selectedSettingForProposal.dataType} />
                  </div>
                </div>

                {/* Current Value Display */}
                <div className="form-group">
                  <label>Current Active Value (Frozen as Snapshot)</label>
                  <div className="frozen-value-box">
                    {typeof selectedSettingForProposal.currentValue === 'object' ? (
                      <pre className="font-mono">
                        {JSON.stringify(selectedSettingForProposal.currentValue, null, 2)}
                      </pre>
                    ) : (
                      <span className="font-mono">
                        {String(selectedSettingForProposal.currentValue)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Proposed Value Input */}
                <div className="form-group">
                  <label htmlFor="prop-val">
                    Proposed New Value <span className="required-star">*</span>
                  </label>

                  {selectedSettingForProposal.dataType === 'boolean' ? (
                    <select
                      id="prop-val"
                      value={String(proposalForm.proposedValue)}
                      onChange={(e) =>
                        setProposalForm({
                          ...proposalForm,
                          proposedValue: e.target.value === 'true',
                        })
                      }
                      disabled={proposalSubmitting}
                    >
                      <option value="false">false</option>
                      <option value="true">true</option>
                    </select>
                  ) : selectedSettingForProposal.dataType === 'number' ? (
                    <input
                      id="prop-val"
                      type="number"
                      required
                      step="any"
                      value={proposalForm.proposedValue}
                      onChange={(e) =>
                        setProposalForm({
                          ...proposalForm,
                          proposedValue: e.target.value,
                        })
                      }
                      disabled={proposalSubmitting}
                    />
                  ) : selectedSettingForProposal.dataType === 'JSON' ? (
                    <textarea
                      id="prop-val"
                      rows={5}
                      className="font-mono"
                      value={proposalForm.proposedValue}
                      onChange={(e) =>
                        setProposalForm({
                          ...proposalForm,
                          proposedValue: e.target.value,
                        })
                      }
                      disabled={proposalSubmitting}
                    />
                  ) : (
                    <input
                      id="prop-val"
                      type="text"
                      required
                      value={proposalForm.proposedValue}
                      onChange={(e) =>
                        setProposalForm({
                          ...proposalForm,
                          proposedValue: e.target.value,
                        })
                      }
                      disabled={proposalSubmitting}
                    />
                  )}
                </div>

                {/* Mandatory Reason */}
                <div className="form-group">
                  <label htmlFor="prop-reason">
                    Mandatory Reason / Justification <span className="required-star">* (min 5 chars)</span>
                  </label>
                  <textarea
                    id="prop-reason"
                    rows={3}
                    required
                    placeholder="Describe why this change is necessary and the expected impact..."
                    value={proposalForm.reason}
                    onChange={(e) =>
                      setProposalForm({
                        ...proposalForm,
                        reason: e.target.value,
                      })
                    }
                    disabled={proposalSubmitting}
                  />
                  <small className="field-hint">
                    A thorough reason ensures rapid review and preserves compliance history.
                  </small>
                </div>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowProposeModal(false)}
                  disabled={proposalSubmitting}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={proposalSubmitting}
                >
                  {proposalSubmitting ? 'Submitting...' : 'Submit Change Proposal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SettingsRegister;

