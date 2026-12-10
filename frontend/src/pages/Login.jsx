import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Sliders, Lock, Mail, ArrowRight, ShieldCheck, Edit3, Eye } from 'lucide-react';

export const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const { login } = useAuth();
  const { addToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const from = location.state?.from?.pathname || '/dashboard';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!email || !password) {
      setErrorMsg('Please enter both email address and password.');
      return;
    }

    try {
      setLoading(true);
      const res = await login(email, password);
      addToast(`Welcome back, ${res.data?.name || 'User'}!`, 'success');
      navigate(from, { replace: true });
    } catch (err) {
      setErrorMsg(err.message || 'Login failed. Please verify credentials.');
    } finally {
      setLoading(false);
    }
  };

  // Quick fill demo credential helper
  const handleQuickFill = (demoEmail) => {
    setEmail(demoEmail);
    setPassword('password123');
    setErrorMsg('');
  };

  return (
    <div className="auth-page-container">
      <div className="auth-card">
        <div className="auth-header">
          <div className="auth-brand-icon">
            <Sliders size={26} />
          </div>
          <h2>Sign in to ConfigChange</h2>
          <p className="auth-subtitle">Controlled application settings register & audit log</p>
        </div>

        {errorMsg && (
          <div className="alert-banner alert-error" role="alert">
            <span>{errorMsg}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="auth-form">
          <div className="form-group">
            <label htmlFor="login-email">Email Address</label>
            <div className="input-with-icon">
              <Mail size={16} className="input-icon" />
              <input
                id="login-email"
                type="email"
                required
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Password</label>
            <div className="input-with-icon">
              <Lock size={16} className="input-icon" />
              <input
                id="login-password"
                type="password"
                required
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
              />
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading ? 'Authenticating...' : 'Sign In'}
            {!loading && <ArrowRight size={16} />}
          </button>
        </form>

        {/* Demo Credentials Helper Box */}
        <div className="demo-credentials-box">
          <div className="demo-label">Quick Demo Access (Seeded Accounts):</div>
          <div className="demo-buttons-grid">
            <button
              type="button"
              className="btn-demo-badge demo-admin"
              onClick={() => handleQuickFill('admin@configchange.com')}
              title="Sign in as Admin (Full Control)"
            >
              <ShieldCheck size={13} />
              <span>Admin</span>
            </button>
            <button
              type="button"
              className="btn-demo-badge demo-editor"
              onClick={() => handleQuickFill('editor@configchange.com')}
              title="Sign in as Editor (Propose Changes)"
            >
              <Edit3 size={13} />
              <span>Editor</span>
            </button>
            <button
              type="button"
              className="btn-demo-badge demo-viewer"
              onClick={() => handleQuickFill('viewer@configchange.com')}
              title="Sign in as Viewer (Read-Only)"
            >
              <Eye size={13} />
              <span>Viewer</span>
            </button>
          </div>
        </div>

        <div className="auth-footer">
          Don't have an account?{' '}
          <Link to="/register" className="auth-link">
            Create account
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Login;

