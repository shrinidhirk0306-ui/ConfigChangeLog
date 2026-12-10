import React from 'react';
import { 
  Clock, 
  CheckCircle2, 
  XCircle, 
  ShieldCheck, 
  Edit3, 
  Eye, 
  FileCode2, 
  Hash, 
  ToggleLeft, 
  Type 
} from 'lucide-react';

export const StatusBadge = ({ status, size = 'sm' }) => {
  if (!status) return null;
  const s = status.toLowerCase();

  if (s === 'pending') {
    return (
      <span className={`badge badge-pending badge-${size}`}>
        <Clock size={12} />
        <span>Pending</span>
      </span>
    );
  }

  if (s === 'approved') {
    return (
      <span className={`badge badge-approved badge-${size}`}>
        <CheckCircle2 size={12} />
        <span>Approved</span>
      </span>
    );
  }

  if (s === 'rejected') {
    return (
      <span className={`badge badge-rejected badge-${size}`}>
        <XCircle size={12} />
        <span>Rejected</span>
      </span>
    );
  }

  return <span className={`badge badge-neutral badge-${size}`}>{status}</span>;
};

export const RoleBadge = ({ role }) => {
  if (!role) return null;
  const r = role.toLowerCase();

  if (r === 'admin') {
    return (
      <span className="badge badge-admin">
        <ShieldCheck size={12} />
        <span>Admin</span>
      </span>
    );
  }

  if (r === 'editor') {
    return (
      <span className="badge badge-editor">
        <Edit3 size={12} />
        <span>Editor</span>
      </span>
    );
  }

  return (
    <span className="badge badge-viewer">
      <Eye size={12} />
      <span>Viewer</span>
    </span>
  );
};

export const DataTypeBadge = ({ dataType }) => {
  if (!dataType) return null;

  const renderIcon = () => {
    switch (dataType) {
      case 'number':
        return <Hash size={11} />;
      case 'boolean':
        return <ToggleLeft size={11} />;
      case 'JSON':
        return <FileCode2 size={11} />;
      default:
        return <Type size={11} />;
    }
  };

  return (
    <span className="badge badge-datatype">
      {renderIcon()}
      <span>{dataType}</span>
    </span>
  );
};

export default StatusBadge;

