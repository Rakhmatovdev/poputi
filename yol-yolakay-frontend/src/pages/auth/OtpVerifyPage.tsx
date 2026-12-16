import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { ArrowLeft, LockKeyhole } from 'lucide-react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { authApi } from '../../api/authApi';
import { useAuthStore } from '../../store/authStore';
import Button from '../../components/common/Button';

const OtpVerifyPage: React.FC = () => {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { setTokens, setUser } = useAuthStore();
  const [code, setCode] = useState(['', '', '', '']);
  const [timeLeft, setTimeLeft] = useState(120);
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  const phoneNumber = location.state?.phoneNumber || '';
  const [devOtp, setDevOtp] = useState<string | undefined>(location.state?.devOtp);

  useEffect(() => {
    if (!phoneNumber) navigate('/login');
  }, [phoneNumber, navigate]);

  useEffect(() => {
    const timer = window.setInterval(() => setTimeLeft((current) => Math.max(0, current - 1)), 1000);
    return () => window.clearInterval(timer);
  }, []);

  const verifyOtpMutation = useMutation({
    mutationFn: (otpCode: string) => authApi.verifyOTP(phoneNumber, otpCode),
    onSuccess: (data) => {
      setTokens(data.accessToken, data.refreshToken);
      setUser(data.user);

      if (!data.user.firstName || !data.user.lastName) navigate('/complete-profile');
      else if (data.user.role === 'admin' || data.user.role === 'moderator') navigate('/admin/dashboard');
      else if (data.user.role === 'driver') navigate('/driver');
      else navigate('/home');
    },
  });

  const resendOtpMutation = useMutation({
    mutationFn: () => authApi.sendOTP(phoneNumber),
    onSuccess: (data) => {
      setDevOtp(data?.otp);
      setTimeLeft(120);
      setCode(data?.otp && /^\d{4}$/.test(data.otp) ? data.otp.split('') : ['', '', '', '']);
      inputsRef.current[0]?.focus();
    },
  });

  useEffect(() => {
    if (devOtp && /^\d{4}$/.test(devOtp)) setCode(devOtp.split(''));
  }, [devOtp]);

  const submitWhenReady = (nextCode: string[]) => {
    const value = nextCode.join('');
    if (value.length === 4 && !verifyOtpMutation.isPending) verifyOtpMutation.mutate(value);
  };

  const handleChange = (index: number, value: string) => {
    if (/^\d{4}$/.test(value)) {
      const digits = value.split('');
      setCode(digits);
      submitWhenReady(digits);
      return;
    }
    if (!/^\d?$/.test(value)) return;
    const nextCode = [...code];
    nextCode[index] = value.slice(-1);
    setCode(nextCode);
    if (value && index < 3) inputsRef.current[index + 1]?.focus();
    submitWhenReady(nextCode);
  };

  const minutes = Math.floor(timeLeft / 60);
  const seconds = String(timeLeft % 60).padStart(2, '0');

  return (
    <div className="auth-shell auth-otp-shell">
      <section className="auth-context">
        <div className="auth-brand"><img src="/favicon.svg" width="42" height="42" alt="" /><strong>Yo'l-Yo'lakay</strong></div>
        <div className="auth-context-copy">
          <h1>{t('auth.hero.title')}</h1>
          <p>{t('auth.hero.copy')}</p>
        </div>
      </section>

      <main className="auth-panel-wrap">
        <section className="auth-panel auth-otp-panel">
          <button type="button" className="auth-back" onClick={() => navigate('/login')}><ArrowLeft size={15} /> {t('common.back')}</button>
          <header>
            <div>
              <small>{t('auth.otp.title')}</small>
              <h2>{phoneNumber}</h2>
            </div>
            <LockKeyhole size={20} className="text-[var(--accent)]" />
          </header>

          {devOtp && <div className="auth-demo-code">{t('auth.demo.code')} <strong>{devOtp}</strong></div>}

          <div className="auth-code-inputs">
            {code.map((digit, index) => (
              <input
                key={index}
                ref={(element) => { inputsRef.current[index] = element; }}
                value={digit}
                type="text"
                inputMode="numeric"
                aria-label={t('auth.otp.digit', { number: index + 1 })}
                autoComplete={index === 0 ? 'one-time-code' : 'off'}
                onFocus={(event) => event.target.select()}
                onChange={(event) => handleChange(index, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Backspace' && !code[index] && index > 0) inputsRef.current[index - 1]?.focus();
                }}
                disabled={verifyOtpMutation.isPending}
              />
            ))}
          </div>

          <div className="auth-resend">
            {timeLeft > 0 ? (
              <span>{t('auth.otp.resend')} · {minutes}:{seconds}</span>
            ) : (
              <button type="button" onClick={() => resendOtpMutation.mutate()} disabled={resendOtpMutation.isPending}>
                {t('auth.otp.resend')}
              </button>
            )}
          </div>

          <Button
            type="button"
            className="journey-primary"
            fullWidth
            loading={verifyOtpMutation.isPending}
            disabled={code.join('').length !== 4}
            onClick={() => verifyOtpMutation.mutate(code.join(''))}
          >
            {t('auth.otp.verify') || 'Tasdiqlash'}
          </Button>

          {resendOtpMutation.isError && <div role="alert" className="auth-alert">{t('errors.network')}</div>}
          {verifyOtpMutation.isError && <div className="auth-alert">{t('auth.otp.invalid')}</div>}
        </section>
      </main>
    </div>
  );
};

export default OtpVerifyPage;
