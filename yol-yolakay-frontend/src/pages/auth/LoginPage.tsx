import LegalLinks from '../../components/common/LegalLinks';
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Car, Phone, ShieldCheck, User } from 'lucide-react';
import { authApi } from '../../api/authApi';
import Button from '../../components/common/Button';
import LanguageSwitcher from '../../components/common/LanguageSwitcher';

const loginSchema = z.object({
  phoneNumber: z.string().regex(/^\d{9}$/, { message: 'auth.login.invalid' }),
});

type LoginFormData = z.infer<typeof loginSchema>;

const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { register, handleSubmit, setValue, formState: { errors } } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phoneNumber: '' },
  });

  const sendOtpMutation = useMutation({
    mutationFn: authApi.sendOTP,
    onSuccess: (data, phoneNumber) => {
      navigate('/verify-otp', { state: { phoneNumber, devOtp: data?.otp } });
    },
  });

  const demoAccounts = [
    { label: 'auth.demo.passenger', phone: '+998901234567', icon: User, description: 'home.createRide' },
    { label: 'auth.demo.driver', phone: '+998912345678', icon: Car, description: 'auth.demo.publish' },
    { label: 'auth.demo.admin', phone: '+998933333333', icon: ShieldCheck, description: 'admin.dashboard.title' },
  ];

  const submitPhone = (phoneNumber: string) => sendOtpMutation.mutate(phoneNumber);

  return (
    <div className="auth-shell">
      <section className="auth-context">
        <div className="auth-brand"><img src="/favicon.svg" width="42" height="42" alt="" /><strong>Yo'l-Yo'lakay</strong></div>
        <div className="auth-context-copy">
          <h1>{t('auth.hero.title')}</h1>
          <p>{t('auth.hero.copy')}</p>
        </div>
      </section>

      <main className="auth-panel-wrap">
        <section className="auth-panel">
          <header>
            <div>
              <h2>{t('auth.login.title')}</h2>
              <p>{t('journey.loginHelp')}</p>
            </div>
            <LanguageSwitcher compact />
          </header>

          <form onSubmit={handleSubmit((data) => submitPhone('+998' + data.phoneNumber))} className="auth-form">
            <label>
              <span><Phone size={14} /> {t('auth.login.phone') || 'Telefon raqam'}</span>
              <div className="auth-phone-field">
                <strong>+998</strong>
                <input
                  type="tel"
                  inputMode="numeric"
                  placeholder="90 123 45 67"
                  autoComplete="tel-national"
                  aria-invalid={Boolean(errors.phoneNumber)}
                  aria-describedby={errors.phoneNumber ? 'phone-error' : undefined}
                  disabled={sendOtpMutation.isPending}
                  {...register('phoneNumber', {
                    setValueAs: (value: string) => value.replace(/\D/g, '').replace(/^998(?=\d{9}$)/, ''),
                  })}
                />
              </div>
            </label>
            {errors.phoneNumber && <p id="phone-error" role="alert" className="auth-error">{t('auth.login.invalid')}</p>}

            <Button type="submit" className="journey-primary" fullWidth loading={sendOtpMutation.isPending} rightIcon={<ArrowRight size={16} />}>
              {t('auth.login.sendOtp') || 'SMS kod olish'}
            </Button>
          </form>

          {sendOtpMutation.isError && (
            <div role="alert" className="auth-alert">{(sendOtpMutation.error as any)?.response?.data?.message || t('errors.network')}</div>
          )}

          <LegalLinks />
          {import.meta.env.VITE_ENABLE_DEMO === 'true' && <div className="auth-demo">
            <div className="auth-divider"><span>{t('auth.demo.title')}</span></div>
            <div className="auth-demo-grid">
              {demoAccounts.map((account) => {
                const Icon = account.icon;
                return (
                  <button
                    key={account.phone}
                    type="button"
                    onClick={() => {
                      setValue('phoneNumber', account.phone.replace('+998', ''));
                      submitPhone(account.phone);
                    }}
                    disabled={sendOtpMutation.isPending}
                  >
                    <Icon size={17} />
                    <span><strong>{t(account.label)}</strong><small>{t(account.description)}</small></span>
                    <ArrowRight size={14} />
                  </button>
                );
              })}
            </div>
          </div>}
        </section>
      </main>
    </div>
  );
};

export default LoginPage;
