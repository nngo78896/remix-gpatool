/**
 * @file src/components/account/AccountModal.tsx
 * @description Hộp thoại Tài khoản (Đăng nhập / Đăng ký) cho nút Tài khoản trên Header theo bản vẽ mẫu.
 * [FE-04] Purpose: Renders and handles the account and sign-in dialog.
 * Related: App.tsx opens the dialog; account state is managed by App.
*/

import React, { useEffect, useState } from 'react';
import { AtSign, CheckCircle2, Eye, EyeOff, LockKeyhole, Phone, User, X } from 'lucide-react';
import { CustomerProfile } from '../../types/store';

/**
 * [FE-04-S01] Purpose: Defines the props contract for account modal.
 * Related: App.tsx opens the dialog; account state is managed by App.
 * File: src/components/account/AccountModal.tsx.
 */
interface AccountModalProps {
  open: boolean;
  currentUser: CustomerProfile | null;
  onClose: () => void;
  onLogin: (user: CustomerProfile) => void;
  onLogout: () => void;
  resolveProfileByPhone?: (phone: string) => CustomerProfile | null;
}

function getRecoveryChannel(value: string): 'email' | 'phone' | null {
  const target = value.trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) return 'email';

  const digits = target.replace(/\D/g, '');
  if (/^[+\d\s()-]+$/.test(target) && digits.length >= 9 && digits.length <= 11) {
    return 'phone';
  }
  return null;
}

/**
 * [FE-04-S02] Purpose: Renders the account modal interface and connects its props to storefront behavior.
 * Related: App.tsx opens the dialog; account state is managed by App.
 * File: src/components/account/AccountModal.tsx.
 */
export const AccountModal: React.FC<AccountModalProps> = ({
  open,
  currentUser,
  onClose,
  onLogin,
  onLogout,
  resolveProfileByPhone,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [recoveryTarget, setRecoveryTarget] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otp, setOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[0-9+\s]{9,14}$/.test(phone.trim())) {
      setError('Vui lòng nhập số điện thoại hợp lệ (9–11 chữ số).');
      setNotice('');
      return;
    }
    if (mode === 'register' && name.trim().length < 2) {
      setError('Vui lòng nhập họ tên của bạn.');
      setNotice('');
      return;
    }
    if (mode === 'register' && confirmPassword !== password) {
      setError('Mật khẩu xác nhận không khớp.');
      setNotice('');
      return;
    }
    if (password.trim().length < 4) {
      setError('Mật khẩu cần tối thiểu 4 ký tự.');
      setNotice('');
      return;
    }

    setError('');
    setNotice('');
    if (mode === 'register') {
      onLogin({
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim() || undefined,
      });
    } else {
      const existingProfile = resolveProfileByPhone?.(phone.trim());
      onLogin(
        existingProfile ?? {
          name: `Khách hàng (${phone.trim()})`,
          phone: phone.trim(),
        }
      );
    }
    onClose();
  };

  // Keep unsupported account flows explicit until their services are integrated.
  const showUnavailableNotice = (provider: string) => {
    setError('');
    setNotice(`${provider} chưa được tích hợp. Vui lòng liên hệ cửa hàng để được hỗ trợ.`);
  };

  const handleSendOtp = () => {
    const channel = getRecoveryChannel(recoveryTarget);
    if (!channel) {
      setError('Vui lòng nhập email hoặc số điện thoại hợp lệ đã đăng ký.');
      setNotice('');
      return;
    }
    showUnavailableNotice(channel === 'email' ? 'Gửi mã OTP qua email' : 'Gửi mã OTP qua SMS');
  };

  const handleConfirmOtp = (event: React.FormEvent) => {
    event.preventDefault();
    const channel = getRecoveryChannel(recoveryTarget);
    if (!channel) {
      setError('Vui lòng nhập email hoặc số điện thoại hợp lệ đã đăng ký.');
      setNotice('');
      return;
    }
    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Vui lòng nhập mã OTP gồm 6 chữ số.');
      setNotice('');
      return;
    }
    showUnavailableNotice(channel === 'email' ? 'Xác minh OTP email' : 'Xác minh OTP SMS');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#09080F]/90 p-3 backdrop-blur-sm sm:p-6"
      onClick={onClose}
    >
      <div
        className="relative my-auto w-full max-w-[440px] overflow-hidden rounded-[22px] border border-white/10 bg-[#24232E] text-white shadow-[0_28px_90px_rgba(0,0,0,0.6)] sm:rounded-[26px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              'radial-gradient(circle at 8% 0%, rgba(220,38,38,0.16), transparent 38%), radial-gradient(circle at 100% 100%, rgba(59,130,246,0.12), transparent 38%)',
          }}
        />
        <button
          type="button"
          onClick={onClose}
          aria-label="Đóng hộp thoại tài khoản"
          className="absolute right-3 top-3 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/10 text-white/65 transition-colors hover:bg-white/10 hover:text-white sm:right-4 sm:top-4 sm:h-9 sm:w-9"
        >
          <X className="h-4 w-4 sm:h-5 sm:w-5" />
        </button>

        <div className="relative max-h-[calc(100dvh-20px)] overflow-y-auto px-4 py-6 sm:px-8 sm:py-9">
          <h2
            id="account-modal-title"
            className="mb-4 pr-7 text-center text-2xl font-extrabold tracking-tight text-[#FFE0E3] sm:mb-6 sm:pr-8 sm:text-[30px]"
          >
            {currentUser
              ? 'Tài khoản GPA Tools'
              : mode === 'login'
                ? 'Đăng nhập'
                : mode === 'register'
                  ? 'Tạo tài khoản'
                  : 'Quên mật khẩu'}
          </h2>

          {/* Account summary and sign-out actions for an authenticated storefront user. */}
          {currentUser ? (
            <div className="space-y-5">
              <div className="flex items-center gap-3 rounded-xl border border-emerald-400/25 bg-emerald-400/10 p-4">
                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-300" aria-hidden="true" />
                <div>
                  <div className="text-sm font-bold text-white">{currentUser.name}</div>
                  <div className="font-mono text-xs text-white/60">{currentUser.phone}</div>
                  {currentUser.email && (
                    <div className="mt-1 text-xs text-white/60">{currentUser.email}</div>
                  )}
                </div>
              </div>
              <p className="text-sm leading-relaxed text-white/65">
                Bạn đang đăng nhập để tích lũy điểm bảo hành điện tử và theo dõi đơn hàng tại GPA
                (Gia Phúc Ân) Tools.
              </p>
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="min-h-[48px] w-full rounded-xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
              >
                Đăng xuất
              </button>
            </div>
          ) : mode === 'forgot' ? (
            <div className="space-y-5">
              <p className="-mt-2 text-center text-sm text-white/75">
                Nhập email hoặc số điện thoại đã đăng ký để nhận mã khôi phục
              </p>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-400/30 bg-red-500/10 p-3 text-xs font-medium text-red-200"
                >
                  {error}
                </div>
              )}
              {notice && (
                <div
                  role="status"
                  className="rounded-lg border border-blue-300/20 bg-blue-400/10 p-3 text-xs font-medium text-blue-100"
                >
                  {notice}
                </div>
              )}

              <form onSubmit={handleConfirmOtp} className="space-y-4 sm:space-y-5">
                <div>
                  <label htmlFor="acc-reset-target" className="mb-1.5 block text-xs font-semibold text-white/90 sm:mb-2 sm:text-sm">
                    Email hoặc số điện thoại đã đăng ký
                  </label>
                  <div className="flex h-[44px] items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.035] px-3 transition-colors focus-within:border-[#F87171] focus-within:ring-2 focus-within:ring-[#DC2626]/20 sm:h-[50px] sm:gap-3 sm:px-3.5">
                    {getRecoveryChannel(recoveryTarget) === 'email' ? (
                      <AtSign className="h-4 w-4 shrink-0 text-white/45" aria-hidden="true" />
                    ) : (
                      <Phone className="h-4 w-4 shrink-0 text-white/45" aria-hidden="true" />
                    )}
                    <input
                      id="acc-reset-target"
                      type="text"
                      autoComplete="on"
                      value={recoveryTarget}
                      onChange={(event) => {
                        setRecoveryTarget(event.target.value);
                        setError('');
                        setNotice('');
                      }}
                      placeholder="Nhập email hoặc số điện thoại của bạn"
                      className="h-full min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
                    />
                  </div>
                </div>

                <div>
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 sm:gap-2.5">
                    <div className="flex h-[44px] items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.035] px-3 transition-colors focus-within:border-[#F87171] focus-within:ring-2 focus-within:ring-[#DC2626]/20 sm:h-[50px] sm:gap-3 sm:px-3.5">
                      <LockKeyhole className="h-4 w-4 shrink-0 text-white/45" aria-hidden="true" />
                      <input
                        id="acc-reset-otp"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={otp}
                        onChange={(event) => {
                          setOtp(event.target.value.replace(/\D/g, '').slice(0, 6));
                          setError('');
                          setNotice('');
                        }}
                        placeholder="Mã OTP (6 số)"
                        aria-label="Mã OTP gồm 6 chữ số"
                        className="h-full min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleSendOtp}
                      className="min-w-[74px] rounded-xl border border-[#F43F5E] bg-[#F43F5E]/10 px-3 text-xs font-semibold text-[#FF697A] transition-colors hover:bg-[#F43F5E]/20 sm:min-w-[82px] sm:px-4 sm:text-sm"
                    >
                      Gửi mã
                    </button>
                  </div>
                  <p className="mt-2 text-xs text-white/50">
                    {getRecoveryChannel(recoveryTarget) === 'email'
                      ? 'Mã OTP sẽ được gửi qua email.'
                      : getRecoveryChannel(recoveryTarget) === 'phone'
                        ? 'Mã OTP sẽ được gửi qua số điện thoại.'
                        : 'Nhập email hoặc số điện thoại để nhận mã OTP.'}
                  </p>
                </div>

                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-xl bg-gradient-to-r from-[#FF4248]/70 to-[#D90000]/70 px-5 py-2.5 text-sm font-bold text-white transition-[filter,transform] hover:brightness-110 active:scale-[0.99] sm:min-h-[50px] sm:py-3"
                >
                  Xác nhận
                </button>
              </form>

              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                  setNotice('');
                }}
                className="block w-full text-center text-sm font-medium text-blue-300 transition-colors hover:text-blue-200"
              >
                Quay lại đăng nhập
              </button>
            </div>
          ) : (
            <>
              {/* Validation errors and unavailable account-service notices. */}
              {error && (
                <div
                  role="alert"
                  className="mb-4 rounded-lg border border-red-400/30 bg-red-500/10 p-3 text-xs font-medium text-red-200"
                >
                  {error}
                </div>
              )}
              {notice && (
                <div
                  role="status"
                  className="mb-4 rounded-lg border border-blue-300/20 bg-blue-400/10 p-3 text-xs font-medium text-blue-100"
                >
                  {notice}
                </div>
              )}

              {/* Phone, registration details, credentials, and optional invoice email. */}
              <form onSubmit={handleSubmit} className="space-y-3.5 sm:space-y-5">
                <div>
                  <label htmlFor="acc-phone" className="mb-1.5 block text-xs font-semibold text-white/90 sm:mb-2 sm:text-sm">
                    Số điện thoại{mode === 'register' && <span className="ml-1 text-red-300">*</span>}
                  </label>
                  <div className="flex h-[44px] items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.035] px-3 transition-colors focus-within:border-[#F87171] focus-within:ring-2 focus-within:ring-[#DC2626]/20 sm:h-[50px] sm:gap-3 sm:px-3.5">
                    <Phone className="h-4 w-4 shrink-0 text-white/45" aria-hidden="true" />
                    <input
                      id="acc-phone"
                      type="tel"
                      autoComplete="tel"
                      required
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        setError('');
                        setNotice('');
                      }}
                      placeholder="Nhập số điện thoại của bạn"
                      className="h-full min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
                    />
                  </div>
                </div>

                {mode === 'register' && (
                  <>
                    <div>
                      <label htmlFor="acc-name" className="mb-1.5 block text-xs font-semibold text-white/90 sm:mb-2 sm:text-sm">
                        Họ và tên<span className="ml-1 text-red-300">*</span>
                      </label>
                      <div className="flex h-[44px] items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.035] px-3 transition-colors focus-within:border-[#F87171] focus-within:ring-2 focus-within:ring-[#DC2626]/20 sm:h-[50px] sm:gap-3 sm:px-3.5">
                        <User className="h-4 w-4 shrink-0 text-white/45" aria-hidden="true" />
                        <input
                          id="acc-name"
                          type="text"
                          autoComplete="name"
                          required
                          value={name}
                          onChange={(e) => {
                            setName(e.target.value);
                            setError('');
                            setNotice('');
                          }}
                          placeholder="Nhập họ và tên của bạn"
                          className="h-full min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
                        />
                      </div>
                    </div>

                  </>
                )}

                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-3 sm:mb-2">
                    <label htmlFor="acc-pass" className="block text-xs font-semibold text-white/90 sm:text-sm">
                      Mật khẩu{mode === 'register' && <span className="ml-1 text-red-300">*</span>}
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('forgot');
                          setOtp('');
                          setRecoveryTarget(phone.trim());
                          setError('');
                          setNotice('');
                        }}
                        className="text-xs font-medium text-blue-300 transition-colors hover:text-blue-200"
                      >
                        Quên mật khẩu?
                      </button>
                    )}
                  </div>
                  <div className="flex h-[44px] items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.035] px-3 transition-colors focus-within:border-[#F87171] focus-within:ring-2 focus-within:ring-[#DC2626]/20 sm:h-[50px] sm:gap-3 sm:px-3.5">
                    <LockKeyhole className="h-4 w-4 shrink-0 text-white/45" aria-hidden="true" />
                    <input
                      id="acc-pass"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      required
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value);
                        setError('');
                        setNotice('');
                      }}
                      placeholder="Nhập mật khẩu của bạn"
                      className="h-full min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((visible) => !visible)}
                      aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      aria-pressed={showPassword}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white/55 transition-colors hover:bg-white/10 hover:text-white"
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>
                </div>

                {mode === 'register' && (
                  <>
                    <div>
                      <label htmlFor="acc-confirm-pass" className="mb-1.5 block text-xs font-semibold text-white/90 sm:mb-2 sm:text-sm">
                        Xác nhận mật khẩu<span className="ml-1 text-red-300">*</span>
                      </label>
                      <div className="flex h-[44px] items-center gap-2.5 rounded-xl border border-white/15 bg-white/[0.035] px-3 transition-colors focus-within:border-[#F87171] focus-within:ring-2 focus-within:ring-[#DC2626]/20 sm:h-[50px] sm:gap-3 sm:px-3.5">
                        <LockKeyhole className="h-4 w-4 shrink-0 text-white/45" aria-hidden="true" />
                        <input
                          id="acc-confirm-pass"
                          type={showConfirmPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          value={confirmPassword}
                          onChange={(e) => {
                            setConfirmPassword(e.target.value);
                            setError('');
                            setNotice('');
                          }}
                          placeholder="Nhập lại mật khẩu"
                          className="h-full min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-white/40"
                        />
                        <button
                          type="button"
                          onClick={() => setShowConfirmPassword((visible) => !visible)}
                          aria-label={showConfirmPassword ? 'Ẩn mật khẩu xác nhận' : 'Hiện mật khẩu xác nhận'}
                          aria-pressed={showConfirmPassword}
                          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-white/55 transition-colors hover:bg-white/10 hover:text-white"
                        >
                          {showConfirmPassword ? (
                            <EyeOff className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            <Eye className="h-4 w-4" aria-hidden="true" />
                          )}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label htmlFor="acc-email" className="mb-1.5 block text-xs font-semibold text-white/90 sm:mb-2 sm:text-sm">
                        Email <span className="text-xs font-normal text-white/50">(Tùy chọn)</span>
                      </label>
                      <input
                        id="acc-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          setError('');
                          setNotice('');
                        }}
                        placeholder="Không bắt buộc"
                        className="h-[44px] w-full rounded-xl border border-white/15 bg-white/[0.035] px-3.5 text-sm text-white outline-none placeholder:text-white/40 transition-colors focus:border-[#F87171] focus:ring-2 focus:ring-[#DC2626]/20 sm:h-[50px]"
                      />
                      <p className="mt-1.5 text-xs text-white/50">
                        Hóa đơn VAT sẽ được gửi qua email này.
                      </p>
                    </div>
                  </>
                )}

                <button
                  type="submit"
                  className="min-h-[44px] w-full rounded-xl bg-gradient-to-r from-[#FF4248] to-[#D90000] px-5 py-2.5 text-sm font-bold text-white shadow-[0_10px_26px_rgba(220,38,38,0.24)] transition-[filter,transform] hover:brightness-110 active:scale-[0.99] sm:min-h-[50px] sm:py-3"
                >
                  {mode === 'login' ? 'Đăng nhập' : 'Đăng ký'}
                </button>
              </form>

              {/* Social sign-in actions remain explicit until OAuth providers are configured. */}
              <div className="my-4 flex items-center gap-3 sm:my-6 sm:gap-4">
                <span className="h-px flex-1 bg-white/10" />
                <span className="text-xs text-white/70">
                  {mode === 'login' ? 'Hoặc đăng nhập bằng' : 'Hoặc đăng ký với'}
                </span>
                <span className="h-px flex-1 bg-white/10" />
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                <button
                  type="button"
                  onClick={() =>
                    showUnavailableNotice(`${mode === 'login' ? 'Đăng nhập' : 'Đăng ký'} Google`)
                  }
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-3 text-xs font-semibold text-white transition-colors hover:bg-white/10 sm:min-h-[50px] sm:text-sm"
                >
                  <span className="text-base font-extrabold text-[#4285F4] sm:text-lg" aria-hidden="true">G</span>
                  Google
                </button>
                <button
                  type="button"
                  onClick={() =>
                    showUnavailableNotice(`${mode === 'login' ? 'Đăng nhập' : 'Đăng ký'} Zalo`)
                  }
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-3 text-xs font-semibold text-white transition-colors hover:bg-white/10 sm:min-h-[50px] sm:text-sm"
                >
                  <span className="rounded-md bg-[#0068FF] px-1.5 py-0.5 text-[10px] font-extrabold text-white sm:text-[11px]" aria-hidden="true">
                    Zalo
                  </span>
                  Zalo
                </button>
              </div>

              {/* Switch between login and registration without removing the current account flow. */}
              <p className="mt-4 text-center text-xs text-white/70 sm:mt-6 sm:text-sm">
                {mode === 'login' ? 'Bạn chưa có tài khoản?' : 'Bạn đã có tài khoản?'}{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode(mode === 'login' ? 'register' : 'login');
                    setError('');
                    setNotice('');
                  }}
                  className="font-semibold text-[#FF666B] transition-colors hover:text-[#FF8B8F]"
                >
                  {mode === 'login' ? 'Đăng ký ngay' : 'Đăng nhập'}
                </button>
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
