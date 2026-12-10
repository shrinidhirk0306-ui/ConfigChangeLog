import React, { useState } from 'react';
import { X, AlertTriangle, CheckCircle, ShieldAlert } from 'lucide-react';

export const ConfirmModal = ({
  isOpen,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  confirmVariant = 'primary', // 'primary', 'success', 'danger'
  requireComment = false,
  commentLabel = 'Review Comment',
  commentPlaceholder = 'Add an optional reason or note...',
  onConfirm,
  onClose,
  loading = false,
}) => {
  const [comment, setComment] = useState('');
  const [prevOpen, setPrevOpen] = useState(isOpen);

  if (isOpen !== prevOpen) {
    setPrevOpen(isOpen);
    if (isOpen) {
      setComment('');
    }
  }

  if (!isOpen) return null;

  const handleConfirm = () => {
    onConfirm(comment);
  };

  const getVariantIcon = () => {
    if (confirmVariant === 'danger') {
      return <ShieldAlert size={22} className="modal-icon-danger" />;
    }
    if (confirmVariant === 'success') {
      return <CheckCircle size={22} className="modal-icon-success" />;
    }
    return <AlertTriangle size={22} className="modal-icon-primary" />;
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-dialog" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            {getVariantIcon()}
            <h3>{title}</h3>
          </div>
          <button className="modal-close-btn" onClick={onClose} disabled={loading}>
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {message && <p className="modal-message">{message}</p>}

          {(requireComment || commentPlaceholder) && (
            <div className="modal-field-group">
              <label htmlFor="modal-comment-input">
                {commentLabel} {requireComment && <span className="required-star">*</span>}
              </label>
              <textarea
                id="modal-comment-input"
                className="modal-textarea"
                rows={3}
                placeholder={commentPlaceholder}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                disabled={loading}
              />
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={loading}
          >
            {cancelText}
          </button>
          <button
            type="button"
            className={`btn btn-${confirmVariant}`}
            onClick={handleConfirm}
            disabled={loading || (requireComment && !comment.trim())}
          >
            {loading ? 'Processing...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmModal;

