import { useTranslation } from 'react-i18next';

const documents = [
  { url: import.meta.env.VITE_PRIVACY_URL, label: 'pilot.privacy' },
  { url: import.meta.env.VITE_TERMS_URL, label: 'pilot.terms' },
];

export default function LegalLinks() {
  const { t } = useTranslation();

  return (
    <nav aria-label={t('pilot.legal')} className="flex flex-wrap gap-x-4 text-sm">
      {documents.map(({ url, label }) => url?.startsWith('https://') && (
        <a key={label} href={url} target="_blank" rel="noreferrer"
          className="inline-flex min-h-12 items-center text-[var(--text-secondary)] underline">
          {t(label)}
        </a>
      ))}
    </nav>
  );
}
