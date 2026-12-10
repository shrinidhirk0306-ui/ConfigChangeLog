import React from 'react';
import { Inbox } from 'lucide-react';

export const EmptyState = ({
  icon: Icon = Inbox,
  title = 'No records found',
  description = 'There is currently no data matching your criteria.',
  action = null,
}) => {
  return (
    <div className="empty-state-box">
      <div className="empty-icon-wrap">
        <Icon size={36} />
      </div>
      <h4 className="empty-title">{title}</h4>
      <p className="empty-description">{description}</p>
      {action && <div className="empty-action-wrap">{action}</div>}
    </div>
  );
};

export default EmptyState;

