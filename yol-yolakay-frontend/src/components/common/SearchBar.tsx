import React, { useState } from 'react';
import { Search, X } from 'lucide-react';
import { useDebounce } from '../../hooks/useDebounce';
import { clsx } from 'clsx';

interface SearchBarProps {
  placeholder?: string;
  onChange: (value: string) => void;
  delay?: number;
  className?: string;
  defaultValue?: string;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  placeholder = 'Qidirish...',
  onChange,
  delay = 300,
  className,
  defaultValue = '',
}) => {
  const [value, setValue] = useState(defaultValue);
  const debouncedValue = useDebounce(value, delay);

  React.useEffect(() => {
    onChange(debouncedValue);
  }, [debouncedValue, onChange]);

  return (
    <div className={clsx('relative flex items-center', className)}>
      <Search
        size={18}
        className="absolute left-4 text-[var(--text-secondary)] pointer-events-none z-10"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        className="input-base pl-11 pr-10"
      />
      {value && (
        <button
          onClick={() => setValue('')}
          className="absolute right-3 p-1 rounded-lg text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--border)] transition-colors"
        >
          <X size={15} />
        </button>
      )}
    </div>
  );
};

export default SearchBar;
