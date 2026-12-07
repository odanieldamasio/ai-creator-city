import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { messages } from '@/i18n/messages';
import { Empty, ErrorState, Loading, NotAvailableYet, Unavailable } from '.';

afterEach(() => {
  cleanup();
});

describe('screen states', () => {
  it('Loading is announced as a status', () => {
    render(<Loading />);
    expect(screen.getByRole('status').textContent).toBe(messages.states.loading);
  });

  it('Empty shows its title and optional action', () => {
    render(<Empty title="Nenhuma empresa" action={<button type="button">Criar empresa</button>} />);
    expect(screen.getByRole('heading', { name: 'Nenhuma empresa' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Criar empresa' })).toBeTruthy();
  });

  it('ErrorState is an alert whose retry button works with the keyboard', async () => {
    const onRetry = vi.fn();
    render(<ErrorState onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toBeTruthy();
    const retry = screen.getByRole('button', { name: messages.states.error.retry });
    retry.focus();
    await userEvent.keyboard('{Enter}');
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('ErrorState has no retry button without a handler', () => {
    render(<ErrorState />);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('Unavailable explains that the service is not responding', () => {
    render(<Unavailable />);
    expect(screen.getByRole('heading', { name: messages.states.unavailable.title })).toBeTruthy();
  });

  it('NotAvailableYet names the section', () => {
    render(<NotAvailableYet section="Agentes" />);
    expect(screen.getByText(messages.states.notAvailableYet.description('Agentes'))).toBeTruthy();
  });
});
