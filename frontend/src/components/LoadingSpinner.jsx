import React from 'react';
import { Loader2 } from 'lucide-react';

export const LoadingSpinner = ({ text = 'Loading data...', fullHeight = false }) => {
  return (
    <div className={`loading-wrapper ${fullHeight ? 'full-height' : ''}`}>
      <Loader2 size={28} className="spinner-animation" />
      {text && <p className="loading-text">{text}</p>}
    </div>
  );
};

export default LoadingSpinner;

