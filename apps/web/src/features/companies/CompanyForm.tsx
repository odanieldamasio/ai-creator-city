'use client';

import {
  BRAND_THEME_IDS,
  BUILDING_VARIANT_IDS,
  type CompanyCreateInput,
  FREQUENCY_PERIODS,
  PRIMARY_PLATFORMS,
} from '@ai-creator-city/contracts';
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { messages } from '@/i18n/messages';
import { errorMessage } from '@/lib/api/errors';
import {
  type CompanyFormErrors,
  type CompanyFormField,
  errorsFromServer,
  firstErrorField,
  readCompanyForm,
  validateCompanyForm,
} from './company-form-values';
import styles from './company-form.module.css';

const text = messages.companyForm;

export interface CompanyFormProps {
  /** Saves the values; a rejection with an `ApiError` is shown on the form. */
  readonly onSubmit: (body: CompanyCreateInput) => void;
  readonly pending: boolean;
  /** Error of the last save attempt, if it failed. */
  readonly error: unknown;
  readonly cancel?: ReactNode;
}

const fieldId = (field: CompanyFormField) => `company-${field}`;
const errorId = (field: CompanyFormField) => `company-${field}-error`;

/**
 * Create-company form (T070, FR-013, FR-014). Validated in the browser with the shared contract
 * schema before sending; server field errors are shown on the same inputs. Inputs are
 * uncontrolled, so what the owner typed stays after a failure.
 */
export function CompanyForm({ onSubmit, pending, error, cancel }: CompanyFormProps) {
  const [clientErrors, setClientErrors] = useState<CompanyFormErrors>({});
  const [attempt, setAttempt] = useState(0);
  const formRef = useRef<HTMLFormElement>(null);
  const serverErrors = errorsFromServer(error);
  const errors = Object.keys(clientErrors).length > 0 ? clientErrors : serverErrors;
  const errorCount = Object.keys(errors).length;
  // A failure that belongs to no field (network, server error, expired session) is shown on top.
  const generalError = error && errorCount === 0 ? errorMessage(error) : null;

  // After each attempt that produced field errors, move focus to the first invalid input.
  const firstInvalid = firstErrorField(errors);
  useEffect(() => {
    if (attempt === 0 || !firstInvalid) return;
    formRef.current?.querySelector<HTMLElement>(`#${fieldId(firstInvalid)}`)?.focus();
  }, [attempt, firstInvalid]);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = readCompanyForm(new FormData(event.currentTarget));
    const found = validateCompanyForm(body);
    setClientErrors(found);
    setAttempt((count) => count + 1);
    if (Object.keys(found).length === 0) onSubmit(body);
  }

  function describedBy(field: CompanyFormField, hint?: string) {
    const ids = [hint, errors[field] ? errorId(field) : undefined].filter(Boolean);
    return ids.length > 0 ? ids.join(' ') : undefined;
  }

  function fieldError(field: CompanyFormField) {
    const kind = errors[field];
    if (!kind) return null;
    const message = kind === 'nameTaken' ? text.errors.nameTaken : text.errors[field];
    return (
      <p className={styles.fieldError} id={errorId(field)}>
        {message}
      </p>
    );
  }

  const inputProps = (field: CompanyFormField, hint?: string) => ({
    id: fieldId(field),
    name: field,
    'aria-invalid': errors[field] ? true : undefined,
    'aria-describedby': describedBy(field, hint),
  });

  return (
    <form ref={formRef} className={styles.form} onSubmit={submit} noValidate>
      {errorCount > 0 ? (
        <p className={styles.summary} role="alert">
          {text.summary(errorCount)}
        </p>
      ) : null}
      {generalError ? (
        <p className={styles.summary} role="alert">
          {generalError}
        </p>
      ) : null}

      <fieldset className={styles.section}>
        <legend>{text.sections.identity}</legend>
        <div className={styles.field}>
          <label htmlFor={fieldId('name')}>
            {text.name} <span className={styles.required}>{text.required}</span>
          </label>
          <input {...inputProps('name')} type="text" maxLength={120} required autoComplete="off" />
          {fieldError('name')}
        </div>
        <div className={styles.field}>
          <label htmlFor={fieldId('description')}>{text.description}</label>
          <textarea {...inputProps('description')} rows={3} />
          {fieldError('description')}
        </div>
      </fieldset>

      <fieldset className={styles.section}>
        <legend>{text.sections.brand}</legend>
        <div className={styles.field}>
          <label htmlFor={fieldId('brandDisplayName')}>{text.brandDisplayName}</label>
          <input {...inputProps('brandDisplayName')} type="text" autoComplete="off" />
          {fieldError('brandDisplayName')}
        </div>
        <div className={styles.field}>
          <label htmlFor={fieldId('brandTheme')}>{text.brandTheme}</label>
          <select {...inputProps('brandTheme')} defaultValue="default">
            {BRAND_THEME_IDS.map((id) => (
              <option key={id} value={id}>
                {messages.catalog.themes[id]}
              </option>
            ))}
          </select>
          {fieldError('brandTheme')}
        </div>
      </fieldset>

      <fieldset className={styles.section}>
        <legend>{text.sections.content}</legend>
        <div className={styles.field}>
          <label htmlFor={fieldId('contentNiche')}>{text.contentNiche}</label>
          <input {...inputProps('contentNiche')} type="text" autoComplete="off" />
          {fieldError('contentNiche')}
        </div>
        <div className={styles.field}>
          <label htmlFor={fieldId('targetAudience')}>{text.targetAudience}</label>
          <textarea {...inputProps('targetAudience')} rows={2} />
          {fieldError('targetAudience')}
        </div>
        <div className={styles.field}>
          <label htmlFor={fieldId('locale')}>{text.locale}</label>
          <input
            {...inputProps('locale', 'company-locale-hint')}
            type="text"
            defaultValue="pt-BR"
            autoComplete="off"
          />
          <p className={styles.hint} id="company-locale-hint">
            {text.localeHint}
          </p>
          {fieldError('locale')}
        </div>
        <div className={styles.field}>
          <label htmlFor={fieldId('primaryPlatform')}>{text.primaryPlatform}</label>
          <select {...inputProps('primaryPlatform', 'company-platform-hint')} defaultValue="">
            <option value="">{text.noPlatform}</option>
            {PRIMARY_PLATFORMS.map((platform) => (
              <option key={platform} value={platform}>
                {messages.catalog.platforms[platform]}
              </option>
            ))}
          </select>
          <p className={styles.hint} id="company-platform-hint">
            {text.primaryPlatformHint}
          </p>
          {fieldError('primaryPlatform')}
        </div>
        <div className={styles.field}>
          <label htmlFor={fieldId('contentFormats')}>{text.contentFormats}</label>
          <input
            {...inputProps('contentFormats', 'company-formats-hint')}
            type="text"
            autoComplete="off"
          />
          <p className={styles.hint} id="company-formats-hint">
            {text.contentFormatsHint}
          </p>
          {fieldError('contentFormats')}
        </div>
      </fieldset>

      <fieldset className={styles.section} aria-describedby="company-objectives-hint">
        <legend>{text.sections.objectives}</legend>
        <p className={styles.hint} id="company-objectives-hint">
          {text.objectivesHint}
        </p>
        <div className={styles.row}>
          <div className={styles.field}>
            <label htmlFor={fieldId('frequencyCount')}>{text.frequencyCount}</label>
            <input {...inputProps('frequencyCount')} type="number" min={1} max={100} step={1} />
            {fieldError('frequencyCount')}
          </div>
          <div className={styles.field}>
            <label htmlFor={fieldId('frequencyPeriod')}>{text.frequencyPeriod}</label>
            <select {...inputProps('frequencyPeriod')} defaultValue="">
              <option value="">{text.noPeriod}</option>
              {FREQUENCY_PERIODS.map((period) => (
                <option key={period} value={period}>
                  {messages.catalog.periods[period]}
                </option>
              ))}
            </select>
            {fieldError('frequencyPeriod')}
          </div>
        </div>
        <div className={styles.field}>
          <label htmlFor={fieldId('publicationNotes')}>{text.publicationNotes}</label>
          <textarea {...inputProps('publicationNotes')} rows={2} />
          {fieldError('publicationNotes')}
        </div>
      </fieldset>

      <fieldset className={styles.section}>
        <legend>{text.sections.city}</legend>
        <div className={styles.field}>
          <label htmlFor={fieldId('buildingVariant')}>{text.buildingVariant}</label>
          <select {...inputProps('buildingVariant')} defaultValue="">
            <option value="">{text.automaticVariant}</option>
            {BUILDING_VARIANT_IDS.map((id) => (
              <option key={id} value={id}>
                {messages.catalog.buildingVariants[id]}
              </option>
            ))}
          </select>
          {fieldError('buildingVariant')}
        </div>
        <fieldset
          className={styles.radios}
          aria-describedby={errors.initialStatus ? errorId('initialStatus') : undefined}
        >
          <legend>{text.initialStatus}</legend>
          {(['ACTIVE', 'PAUSED'] as const).map((status, index) => (
            <label key={status}>
              <input
                type="radio"
                name="initialStatus"
                value={status}
                defaultChecked={status === 'ACTIVE'}
                {...(index === 0 ? { id: fieldId('initialStatus') } : {})}
              />{' '}
              {messages.companies.status[status]}
            </label>
          ))}
          {fieldError('initialStatus')}
        </fieldset>
      </fieldset>

      <div className={styles.actions}>
        <button className={styles.submit} type="submit" disabled={pending}>
          {pending ? text.submitting : text.submit}
        </button>
        {cancel}
      </div>
    </form>
  );
}
