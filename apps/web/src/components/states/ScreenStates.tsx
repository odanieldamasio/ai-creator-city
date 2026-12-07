import type { ReactNode } from 'react';
import { messages } from '@/i18n/messages';
import styles from './states.module.css';

/**
 * The states every screen defines besides its content (spec FR-036): loading, empty, error,
 * unavailable, and "not available yet" for sections outside this feature (FR-029). All text
 * comes from the pt-BR messages module unless the screen passes its own.
 */

export interface LoadingProps {
  /** What is loading, for screen readers and sighted users alike. */
  readonly label?: string;
}

/** Announced politely to screen readers while data loads. */
export function Loading({ label = messages.states.loading }: LoadingProps) {
  return (
    <div className={styles.state} role="status" aria-live="polite">
      <p className={`${styles.description} ${styles.spinner}`}>{label}</p>
    </div>
  );
}

export interface EmptyProps {
  readonly title?: string;
  readonly description?: string;
  /** For example a "create the first company" button. */
  readonly action?: ReactNode;
}

export function Empty({ title = messages.states.empty, description, action }: EmptyProps) {
  return (
    <section className={styles.state}>
      <h2 className={styles.title}>{title}</h2>
      {description ? <p className={styles.description}>{description}</p> : null}
      {action}
    </section>
  );
}

export interface ErrorStateProps {
  readonly title?: string;
  readonly description?: string;
  /** Shows a retry button when given. */
  readonly onRetry?: () => void;
}

/** Announced immediately to screen readers. */
export function ErrorState({
  title = messages.states.error.title,
  description = messages.states.error.description,
  onRetry,
}: ErrorStateProps) {
  return (
    <section className={styles.state} role="alert">
      <h2 className={styles.title}>{title}</h2>
      <p className={styles.description}>{description}</p>
      {onRetry ? (
        <button type="button" className={styles.action} onClick={onRetry}>
          {messages.states.error.retry}
        </button>
      ) : null}
    </section>
  );
}

export interface UnavailableProps {
  readonly onRetry?: () => void;
}

/** The server cannot be reached or is not ready. */
export function Unavailable({ onRetry }: UnavailableProps) {
  return (
    <ErrorState
      title={messages.states.unavailable.title}
      description={messages.states.unavailable.description}
      {...(onRetry ? { onRetry } : {})}
    />
  );
}

export interface NotAvailableYetProps {
  /** Name of the section, as shown in the navigation. */
  readonly section: string;
}

/** A section planned for a later feature (FR-029). */
export function NotAvailableYet({ section }: NotAvailableYetProps) {
  return (
    <section className={styles.state}>
      <h2 className={styles.title}>{messages.states.notAvailableYet.title}</h2>
      <p className={styles.description}>{messages.states.notAvailableYet.description(section)}</p>
    </section>
  );
}
