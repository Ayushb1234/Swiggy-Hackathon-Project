import { useEffect, useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { Check, Save, UserRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function ProfilePage() {
  const { user, updateProfile } = useAuth();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [college, setCollege] = useState(user?.college ?? '');
  const [campusLocation, setCampusLocation] = useState(user?.campusLocation ?? '');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user) return;
    setFullName(user.fullName); setCollege(user.college); setCampusLocation(user.campusLocation);
  }, [user]);

  if (!user) return <Navigate to="/login" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setMessage(''); setError(''); setBusy(true);
    try { await updateProfile({ fullName, college, campusLocation }); setMessage('Profile updated successfully.'); }
    catch (err) { setError(err instanceof Error ? err.message : 'Could not update profile.'); }
    finally { setBusy(false); }
  }

  return (
    <section className="profile-page page-container">
      <div className="profile-heading"><span className="eyebrow">YOUR CAMPUSLOOP ACCOUNT</span><h1>Profile & settings</h1><p>Manage your account information and review your food preferences.</p></div>
      <div className="profile-layout">
        <aside className="profile-summary"><span className="profile-large-avatar">{user.fullName.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</span><h2>{user.fullName}</h2><p>{user.email}</p><span className="badge badge-green"><Check size={12} /> Account active</span><div className="profile-summary-divider"/><div><small>COLLEGE</small><strong>{user.college}</strong></div><div><small>CAMPUS</small><strong>{user.campusLocation}</strong></div><div><small>STUDENT VERIFICATION</small><strong>{user.studentVerified ? 'Verified' : 'Not verified yet'}</strong></div></aside>
        <div className="profile-form-card"><div className="profile-form-title"><span className="auth-icon"><UserRound size={19} /></span><div><h2>Personal information</h2><p>Update how your details appear across CampusLoop.</p></div></div>
          {message && <div className="form-success" role="status">{message}</div>}{error && <div className="form-alert" role="alert">{error}</div>}
          <form className="form-stack" onSubmit={handleSubmit}><label className="field-label">Full name<input required minLength={2} maxLength={80} value={fullName} onChange={(e) => setFullName(e.target.value)} /></label><label className="field-label">Email address<input value={user.email} disabled /></label><label className="field-label">College / university<input required maxLength={120} value={college} onChange={(e) => setCollege(e.target.value)} /></label><label className="field-label">Campus city / location<input required maxLength={120} value={campusLocation} onChange={(e) => setCampusLocation(e.target.value)} /></label><div className="profile-actions"><button className="button button-primary" disabled={busy}>{busy ? 'Saving…' : <><Save size={15} /> Save changes</>}</button><button type="button" className="button button-outline" onClick={() => navigate('/dashboard')}>Back to dashboard</button></div></form>
          <div className="profile-preferences"><div><strong>Your food preferences</strong><span>Set during onboarding</span></div><p>{user.preferences.foodType} · ₹{user.preferences.budgetPerMeal} per meal</p><p>{user.preferences.cuisines.length ? user.preferences.cuisines.join(', ') : 'No cuisines selected yet.'}</p><span className="profile-note">Preference editing will get a dedicated screen in a later iteration. You can currently review your saved choices here.</span></div>
        </div>
      </div>
    </section>
  );
}
