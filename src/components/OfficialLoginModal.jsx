import React, { useState } from 'react';
import { X, Lock, ShieldCheck, KeyRound, Building2, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { api, setAuthSession } from '../api.js';

export default function OfficialLoginModal({
  open,
  productionLockout = false,
  ssoStatus = null,
  onClose,
  onAuthenticated,
}) {
  const [email, setEmail] = useState('pmu@sedibeng.gov.za');
  const [password, setPassword] = useState('Password123!');
  const [mfaCode, setMfaCode] = useState('');
  const [needMfa, setNeedMfa] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [ssoNotice, setSsoNotice] = useState('');

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSsoNotice('');
    try {
      const res = await api.login(email.trim(), password, mfaCode);
      if (res?.token && res?.user) {
        setAuthSession({ token: res.token, role: res.user.role });
        onAuthenticated?.(res.user);
        onClose?.();
      }
    } catch (err) {
      if (String(err.message || '').toLowerCase().includes('mfa')) {
        setNeedMfa(true);
      }
      setError(err.message || 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEntraSsoClick = () => {
    setError('');
    if (ssoStatus?.configured) {
      setSsoNotice(`Redirecting to Microsoft Entra ID Tenant (${ssoStatus.tenant})...`);
    } else {
      setSsoNotice(
        'Microsoft Entra ID / SITA gov.za OIDC is env-ready: set ENTRA_TENANT_ID, ENTRA_CLIENT_ID & ENTRA_CLIENT_SECRET in .env to enable live gov.za SSO redirect. Use your signed HS256 JWT credentials below for local authentication.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-[1200] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-[3px] border-2 border-[#003A70] shadow-2xl overflow-hidden">
        <div className="px-5 py-3.5 bg-[#003A70] text-white flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
            <Lock className="w-4 h-4 text-[#93C5FD]" />
            <span>Official gov.za Sign-In (MFMA Sec. 65 RBAC)</span>
          </div>
          {!productionLockout && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 bg-[#00284E] hover:bg-[#0066B3] text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="p-6 space-y-4 text-xs">
          <div className="flex items-center gap-3 pb-3 border-b border-[#DCE3EC]">
            <img src="/logo.svg" alt="Batho Pele InfraTrack" className="w-11 h-11 object-contain" />
            <div>
              <div className="font-gov-serif text-base font-black text-[#003A70]">
                Municipal &amp; SOE Official Access
              </div>
              <div className="text-[11px] text-[#525866]">
                Signed HS256 JWT Session • Segregation of Duties Enforced
              </div>
            </div>
          </div>

          {productionLockout && (
            <div className="p-2.5 bg-[#EDF4FA] border border-[#C8DDF0] text-[#003A70] font-semibold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 shrink-0 text-[#0066B3]" />
              <span>Production Lockout Mode active — demo role switching &amp; reset controls are disabled.</span>
            </div>
          )}

          {error && (
            <div className="p-3 bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] font-semibold flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {ssoNotice && (
            <div className="p-3 bg-[#EDF4FA] border border-[#C8DDF0] text-[#003A70] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{ssoNotice}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleEntraSsoClick}
            className="w-full py-2.5 px-4 bg-[#0F172A] hover:bg-[#1E293B] text-white font-bold rounded-[2px] flex items-center justify-center gap-2 cursor-pointer transition"
          >
            <Building2 className="w-4 h-4 text-[#60A5FA]" />
            Sign in with Microsoft Entra ID (gov.za SSO)
          </button>

          <div className="flex items-center gap-2 text-[10px] uppercase font-bold text-[#94A3B8]">
            <div className="h-px bg-[#DCE3EC] flex-1" />
            <span>Or Municipal Credentials (HS256 JWT)</span>
            <div className="h-px bg-[#DCE3EC] flex-1" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block font-bold text-[#334155] mb-1">Official Municipal Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="cfo@sedibeng.gov.za"
                className="w-full border border-[#CBD5E1] px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#0066B3]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#334155] mb-1">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-[#CBD5E1] px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#0066B3]"
              />
            </div>

            {needMfa && (
              <div>
                <label className="block font-bold text-[#003A70] mb-1">6-Digit MFA Verification Code</label>
                <input
                  type="text"
                  value={mfaCode}
                  onChange={(e) => setMfaCode(e.target.value)}
                  placeholder="Enter 6-digit MFA code"
                  className="w-full border-2 border-[#0066B3] px-3 py-2 text-xs font-mono"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 bg-[#003A70] hover:bg-[#0066B3] disabled:opacity-50 text-white font-extrabold rounded-[2px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="w-4 h-4" />
              {submitting ? 'Authenticating JWT…' : 'Authenticate & Issue Signed JWT Session'}
            </button>
          </form>

          {!productionLockout && (
            <div className="pt-2 border-t border-[#DCE3EC] space-y-1.5">
              <div className="text-[10px] font-bold uppercase text-[#64748B]">Pilot Official Accounts (Password123!)</div>
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: 'CFO', email: 'cfo@sedibeng.gov.za' },
                  { label: 'PMU Eng', email: 'pmu@sedibeng.gov.za' },
                  { label: 'Dispatcher', email: 'dispatch@sedibeng.gov.za' },
                  { label: 'Mayor', email: 'mayor@sedibeng.gov.za' },
                ].map((acct) => (
                  <button
                    key={acct.email}
                    type="button"
                    onClick={() => {
                      setEmail(acct.email);
                      setPassword('Password123!');
                    }}
                    className="px-2 py-1 bg-[#F5F7FA] hover:bg-[#EDF4FA] border border-[#DCE3EC] text-[#003A70] font-mono text-[10px] font-bold cursor-pointer"
                  >
                    {acct.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
