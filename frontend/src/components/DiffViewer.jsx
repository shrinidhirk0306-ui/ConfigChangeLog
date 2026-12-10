import React from 'react';
import { ArrowRight, CornerDownRight } from 'lucide-react';

export const DiffViewer = ({ oldValue, proposedValue, compact = false }) => {
  const formatValue = (val) => {
    if (val === undefined || val === null) {
      return <span className="diff-null">null</span>;
    }
    if (typeof val === 'boolean') {
      return (
        <span className={`diff-boolean ${val ? 'bool-true' : 'bool-false'}`}>
          {val ? 'true' : 'false'}
        </span>
      );
    }
    if (typeof val === 'object') {
      return (
        <pre className="diff-json">
          {JSON.stringify(val, null, 2)}
        </pre>
      );
    }
    return <span className="diff-scalar">{String(val)}</span>;
  };

  if (compact) {
    return (
      <div className="diff-compact">
        <div className="diff-compact-box diff-old">
          <span className="diff-tag">OLD:</span>
          {formatValue(oldValue)}
        </div>
        <ArrowRight size={14} className="diff-arrow" />
        <div className="diff-compact-box diff-new">
          <span className="diff-tag">NEW:</span>
          {formatValue(proposedValue)}
        </div>
      </div>
    );
  }

  return (
    <div className="diff-container">
      <div className="diff-pane diff-pane-old">
        <div className="diff-header">
          <span className="diff-indicator-dot dot-old" />
          <span className="diff-label">Current / Old Value</span>
        </div>
        <div className="diff-body">{formatValue(oldValue)}</div>
      </div>

      <div className="diff-divider">
        <ArrowRight size={18} className="diff-desktop-arrow" />
        <CornerDownRight size={18} className="diff-mobile-arrow" />
      </div>

      <div className="diff-pane diff-pane-new">
        <div className="diff-header">
          <span className="diff-indicator-dot dot-new" />
          <span className="diff-label">Proposed New Value</span>
        </div>
        <div className="diff-body">{formatValue(proposedValue)}</div>
      </div>
    </div>
  );
};

export default DiffViewer;

