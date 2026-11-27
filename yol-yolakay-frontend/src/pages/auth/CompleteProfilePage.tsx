import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { useMutation } from '@tanstack/react-query';
import { authApi } from '../../api/authApi';
import { useAuthStore } from '../../store/authStore';
import Button from '../../components/common/Button';
import Input from '../../components/common/Input';

const profileSchema = z.object({
  firstName: z.string().min(2, { message: 'Kamida 2 ta belgi kiriting' }),
  lastName: z.string().min(2, { message: 'Kamida 2 ta belgi kiriting' }),
  birthMonth: z.string().optional(),
  passportSeries: z.string().optional(),
});

type ProfileFormData = z.infer<typeof profileSchema>;

const CompleteProfilePage: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { updateUser } = useAuthStore();

  const { register, handleSubmit, formState: { errors } } = useForm<ProfileFormData>({
    resolver: zodResolver(profileSchema),
  });

  const completeProfileMutation = useMutation({
    mutationFn: authApi.completeProfile,
    onSuccess: (data: any) => {
      // Update local storage / state
      updateUser(data);

      // Redirect based on role
      if (data.role === 'admin' || data.role === 'moderator') {
        navigate('/admin/dashboard');
      } else if (data.role === 'driver') {
        navigate('/driver');
      } else {
        navigate('/home');
      }
    },
  });

  const onSubmit = (data: ProfileFormData) => {
    completeProfileMutation.mutate(data);
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-screen px-4 gradient-hero">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5 }}
        className="w-full max-w-sm p-6 rounded-2xl glass-dark shadow-2xl"
      >
        <h2 className="text-xl font-bold text-white mb-2">
          {t('auth.profile.title')}
        </h2>
        <p className="text-xs text-[var(--text-secondary)] mb-6">
          Ilovadan foydalanish uchun profilingizni to'ldiring
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <Input
            label={t('auth.profile.firstName')}
            error={errors.firstName?.message}
            disabled={completeProfileMutation.isPending}
            {...register('firstName')}
          />

          <Input
            label={t('auth.profile.lastName')}
            error={errors.lastName?.message}
            disabled={completeProfileMutation.isPending}
            {...register('lastName')}
          />

          <Input
            type="month"
            label={t('auth.profile.birthMonth')}
            error={errors.birthMonth?.message}
            disabled={completeProfileMutation.isPending}
            {...register('birthMonth')}
          />

          <Input
            label={t('auth.profile.passport')}
            placeholder="AB1234567"
            error={errors.passportSeries?.message}
            disabled={completeProfileMutation.isPending}
            {...register('passportSeries')}
          />

          <Button
            type="submit"
            variant="primary"
            className="w-full py-3.5 rounded-xl font-semibold mt-2"
            loading={completeProfileMutation.isPending}
          >
            {t('auth.profile.save')}
          </Button>
        </form>
      </motion.div>
    </div>
  );
};

export default CompleteProfilePage;
