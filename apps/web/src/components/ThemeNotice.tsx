import type { ReactNode } from 'react';
import {
  IconAlertCircle,
  IconAlertTriangle,
  IconInfoCircle,
  IconTickCircle,
} from '@douyinfe/semi-icons';
import { cn } from '@/utils/cn';
import './ThemeNotice.scss';

export type ThemeNoticeTone = 'info' | 'success' | 'warning' | 'danger';

const icons = {
  info: IconInfoCircle,
  success: IconTickCircle,
  warning: IconAlertTriangle,
  danger: IconAlertCircle,
};

export function ThemeNotice({
  tone = 'info',
  title,
  children,
  className,
  action,
}: {
  tone?: ThemeNoticeTone;
  title?: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
}) {
  const Icon = icons[tone];
  return (
    <div className={cn('theme-notice', `theme-notice--${tone}`, className)} role="status">
      <span className="theme-notice__icon">
        <Icon />
      </span>
      <div className="theme-notice__body">
        {title ? <strong>{title}</strong> : null}
        <span>{children}</span>
      </div>
      {action ? <div className="theme-notice__action">{action}</div> : null}
    </div>
  );
}
