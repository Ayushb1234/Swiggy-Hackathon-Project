import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(''); setBusy(true);
    try {
      await login(email, password);
      const destination = (location.state as { from?: string } | null)?.from || '/dashboard';
      navigate(destination, { replace: true });
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not sign in.'); }
    finally { setBusy(false); }
  }

  return (
    <section className="auth-page auth-page-login page-container">
      <div className="auth-aside auth-aside-dark">
        <span className="badge badge-light">WELCOME BACK</span>
        <h1>Your next favourite meal is closer than you think.</h1>
        <p>Sign in to see your campus food pulse, saved preferences and discoveries.</p>
        <div className="auth-food-tiles"><span>🥘</span><span>🥟</span><span>🍜</span><span>🥞</span></div>
      </div>
      <div className="auth-card-wrap">
        <div className="auth-card auth-card-compact">
          <span className="auth-icon"><LogIn size={21} /></span>
          <span className="eyebrow">STUDENT SIGN IN</span>
          <h2>Welcome back</h2>
          <p className="auth-subtitle">Enter your account details to continue.</p>
          {error && <div className="form-alert" role="alert">{error}</div>}
          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="field-label">Email address<input required type="email" autoComplete="email" placeholder="you@college.edu" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="field-label">Password<input required type="password" autoComplete="current-password" placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} /></label>
            <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Signing in…' : <>Sign in <ArrowRight size={16} /></>}</button>
          </form>
          <p className="auth-switch">New to CampusLoop? <Link to="/register">Create an account</Link></p>
          <p className="auth-legal">Forgot your password? Password reset will be added with email verification in a later security pass.</p>
        </div>
      </div>
    </section>
  );
}
