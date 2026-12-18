import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, UserRoundPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const colleges = ['C. V. Raman Global University', 'KIIT University', 'IIT Bhubaneswar', 'Other'];

export function RegisterPage() {
  const navigate = useNavigate();
  const { register } = useAuth();
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '', college: colleges[0], campusLocation: 'Bhubaneswar, Odisha' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function update(field: keyof typeof form, value: string) { setForm((current) => ({ ...current, [field]: value })); }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError('');
    if (form.password !== form.confirmPassword) { setError('Passwords do not match.'); return; }
    if (form.password.length < 8) { setError('Use at least 8 characters for your password.'); return; }
    setBusy(true);
    try {
      await register({ fullName: form.fullName, email: form.email, password: form.password, college: form.college, campusLocation: form.campusLocation });
      navigate('/onboarding');
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not create your account.'); }
    finally { setBusy(false); }
  }

  return (
    <section className="auth-page page-container">
      <div className="auth-aside auth-aside-orange">
        <span className="badge badge-light">YOUR CAMPUS. YOUR CRAVINGS.</span>
        <h1>Good food tastes better when it's shared.</h1>
        <p>Join your campus food community. Discover favourites, find hidden gems and help local food spots get noticed.</p>
        <div className="auth-aside-note"><span>✳</span><div><strong>One campus, many cravings.</strong><small>Your food preferences make discovery smarter.</small></div></div>
      </div>
      <div className="auth-card-wrap">
        <div className="auth-card">
          <span className="auth-icon"><UserRoundPlus size={21} /></span>
          <span className="eyebrow">CREATE YOUR ACCOUNT</span>
          <h2>Join CampusLoop</h2>
          <p className="auth-subtitle">Set up your student account to get started.</p>
          {error && <div className="form-alert" role="alert">{error}</div>}
          <form className="form-stack" onSubmit={handleSubmit}>
            <label className="field-label">Full name<input required minLength={2} maxLength={80} autoComplete="name" placeholder="Your full name" value={form.fullName} onChange={(e) => update('fullName', e.target.value)} /></label>
            <label className="field-label">College / university<select value={form.college} onChange={(e) => update('college', e.target.value)}>{colleges.map((college) => <option key={college}>{college}</option>)}</select></label>
            <label className="field-label">Campus city / location<input required maxLength={120} placeholder="e.g. Bhubaneswar, Odisha" value={form.campusLocation} onChange={(e) => update('campusLocation', e.target.value)} /></label>
            <label className="field-label">College email<input required type="email" autoComplete="email" placeholder="you@college.edu" value={form.email} onChange={(e) => update('email', e.target.value)} /></label>
            <div className="form-two-col">
              <label className="field-label">Password<input required type="password" minLength={8} autoComplete="new-password" placeholder="Minimum 8 chars" value={form.password} onChange={(e) => update('password', e.target.value)} /></label>
              <label className="field-label">Confirm password<input required type="password" minLength={8} autoComplete="new-password" placeholder="Re-enter" value={form.confirmPassword} onChange={(e) => update('confirmPassword', e.target.value)} /></label>
            </div>
            <button className="button button-primary auth-submit" disabled={busy}>{busy ? 'Creating account…' : <>Create account <ArrowRight size={16} /></>}</button>
          </form>
          <p className="auth-switch">Already part of CampusLoop? <Link to="/login">Sign in</Link></p>
          <p className="auth-legal">By creating an account, you agree to use CampusLoop respectfully. Student verification is not yet enabled in this module.</p>
        </div>
      </div>
    </section>
  );
}
