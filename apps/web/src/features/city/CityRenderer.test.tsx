import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CityRenderer, nextIndex } from './CityRenderer';
import { type CityViewModel, toCityViewModel } from './view-model';

afterEach(() => {
  cleanup();
});

function cityWith(plots: readonly [string, 'ACTIVE' | 'PAUSED', number][]): CityViewModel {
  return toCityViewModel({
    status: 'success',
    data: {
      layout: { version: 1, columns: 4 },
      buildings: plots.map(([name, status, plotIndex]) => ({
        companyId: name.toLowerCase(),
        name,
        status,
        plotIndex,
        variantId: 'default',
      })),
      overview: {
        companies: { active: 0, paused: 0, archived: 0 },
        production: { status: 'unavailable' },
      },
    },
  });
}

const city = cityWith([
  ['Alfa', 'ACTIVE', 0],
  ['Beta', 'PAUSED', 1],
  ['Gama', 'ACTIVE', 5],
  ['Delta', 'ACTIVE', 9],
]);

describe('CityRenderer', () => {
  it('renders one labeled button per building, saying "Pausada" in the name', () => {
    render(<CityRenderer city={city} onSelectBuilding={vi.fn()} />);
    expect(
      screen.getAllByRole('button').map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Alfa, Ativa', 'Beta, Pausada', 'Gama, Ativa', 'Delta, Ativa']);
    expect(screen.getByText('Pausada')).toBeTruthy();
  });

  it('focuses the requested building and makes it the Tab stop', () => {
    render(<CityRenderer city={city} onSelectBuilding={vi.fn()} focusCompanyId="gama" />);
    const gama = screen.getByRole('button', { name: 'Gama, Ativa' });
    expect(document.activeElement).toBe(gama);
    expect(gama.tabIndex).toBe(0);
  });

  it('is a single Tab stop', () => {
    render(<CityRenderer city={city} onSelectBuilding={vi.fn()} />);
    const tabbable = screen.getAllByRole('button').filter((button) => button.tabIndex === 0);
    expect(tabbable).toHaveLength(1);
  });

  it('moves focus with the arrow keys and selects with Enter', async () => {
    const onSelect = vi.fn();
    render(<CityRenderer city={city} onSelectBuilding={onSelect} />);
    const user = userEvent.setup();
    await user.tab();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Alfa, Ativa');
    await user.keyboard('{ArrowRight}');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Beta, Pausada');
    await user.keyboard('{ArrowDown}');
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Gama, Ativa');
    await user.keyboard('{Enter}');
    expect(onSelect).toHaveBeenCalledWith('gama');
  });

  it('selects with a pointer click', async () => {
    const onSelect = vi.fn();
    render(<CityRenderer city={city} onSelectBuilding={onSelect} />);
    await userEvent.click(screen.getByRole('button', { name: 'Delta, Ativa' }));
    expect(onSelect).toHaveBeenCalledWith('delta');
  });

  it('keeps a labeled button when the sprite fails to load', () => {
    const { container } = render(<CityRenderer city={city} onSelectBuilding={vi.fn()} />);
    const sprite = container.querySelector('img');
    if (!sprite) throw new Error('expected a sprite');
    fireEvent.error(sprite);
    expect(container.querySelectorAll('img')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Alfa, Ativa' }).textContent).toContain('Alfa');
  });
});

describe('nextIndex', () => {
  const { buildings } = city; // plots: Alfa (0,0) Beta (1,0) Gama (1,1) Delta (1,2)

  it('goes to the nearest building in the next row, skipping empty rows', () => {
    expect(nextIndex(buildings, 0, 'ArrowDown')).toBe(2);
    expect(nextIndex(buildings, 2, 'ArrowDown')).toBe(3);
    expect(nextIndex(buildings, 3, 'ArrowUp')).toBe(2);
    expect(nextIndex(buildings, 3, 'ArrowDown')).toBeUndefined();
  });

  it('stops at both ends and jumps with Home and End', () => {
    expect(nextIndex(buildings, 0, 'ArrowLeft')).toBeUndefined();
    expect(nextIndex(buildings, 3, 'ArrowRight')).toBeUndefined();
    expect(nextIndex(buildings, 2, 'Home')).toBe(0);
    expect(nextIndex(buildings, 0, 'End')).toBe(3);
  });
});
