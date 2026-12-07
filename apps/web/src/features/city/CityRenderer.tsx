'use client';

import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { messages } from '@/i18n/messages';
import styles from './city.module.css';
import type { BuildingViewModel, CityViewModel } from './view-model';

export interface CityRendererProps {
  readonly city: CityViewModel;
  /** Pointer click, Enter, or Space on a building. */
  readonly onSelectBuilding: (companyId: string) => void;
  /** Building that receives keyboard focus when the city appears (e.g. a new company). */
  readonly focusCompanyId?: string;
}

const SPRITE_PATH = (variantId: string) => `/sprites/buildings/${variantId}.png`;

/**
 * Pixel-art city as accessible DOM (research R4, contracts/city-view-model.md). Each building is a
 * button; the city is a single Tab stop and arrow keys move between buildings (roving tabindex).
 * The renderer only draws what the view model says and reports selections.
 */
export function CityRenderer({ city, onSelectBuilding, focusCompanyId }: CityRendererProps) {
  const { buildings, layout } = city;
  const focusIndex = buildings.findIndex((building) => building.companyId === focusCompanyId);
  const [activeIndex, setActiveIndex] = useState(Math.max(focusIndex, 0));
  const [failedSprites, setFailedSprites] = useState<ReadonlySet<string>>(new Set());
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const current = Math.min(activeIndex, Math.max(buildings.length - 1, 0));

  useEffect(() => {
    if (focusIndex >= 0) buttons.current[focusIndex]?.focus();
    // Only when the requested building changes, not on every re-render.
  }, [focusIndex]);

  function moveTo(index: number) {
    if (index < 0 || index >= buildings.length) return;
    setActiveIndex(index);
    buttons.current[index]?.focus();
  }

  function onKeyDown(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const target = nextIndex(buildings, index, event.key);
    if (target === undefined) return;
    event.preventDefault();
    moveTo(target);
  }

  return (
    <section className={styles.city} aria-label={messages.city.regionLabel}>
      <p className="visually-hidden" id="city-keyboard-hint">
        {messages.city.keyboardHint}
      </p>
      <ul
        className={styles.grid}
        style={{ ['--columns' as string]: layout.columns }}
        aria-describedby="city-keyboard-hint"
      >
        {buildings.map((building, index) => {
          const spriteFailed = failedSprites.has(building.variantId);
          return (
            <li
              key={building.companyId}
              style={{ gridColumn: building.plot.column + 1, gridRow: building.plot.row + 1 }}
            >
              <button
                ref={(element) => {
                  buttons.current[index] = element;
                }}
                type="button"
                aria-label={building.label}
                tabIndex={index === current ? 0 : -1}
                className={[
                  styles.building,
                  building.status === 'PAUSED' ? styles.paused : '',
                  spriteFailed ? styles.noSprite : '',
                ].join(' ')}
                onClick={() => {
                  onSelectBuilding(building.companyId);
                }}
                onFocus={() => {
                  setActiveIndex(index);
                }}
                onKeyDown={(event) => {
                  onKeyDown(event, index);
                }}
              >
                {spriteFailed ? null : (
                  // Pixel-art sprites are shown at integer scales with `pixelated` rendering;
                  // next/image optimization would resample and blur them.
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    className={styles.sprite}
                    src={SPRITE_PATH(building.variantId)}
                    alt=""
                    width={72}
                    height={96}
                    onError={() => {
                      setFailedSprites((failed) => new Set(failed).add(building.variantId));
                    }}
                  />
                )}
                <span className={styles.name} aria-hidden="true">
                  {building.name}
                </span>
                {building.status === 'PAUSED' ? (
                  <span className={styles.tag} aria-hidden="true">
                    {building.statusLabel}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/**
 * Where an arrow key goes from building `index` (buildings are in reading order). Left and Right
 * step through the list; Up and Down go to the nearest building in the closest row above or below.
 */
export function nextIndex(
  buildings: readonly BuildingViewModel[],
  index: number,
  key: string,
): number | undefined {
  const from = buildings[index];
  if (!from) return undefined;
  switch (key) {
    case 'ArrowRight':
      return index + 1 < buildings.length ? index + 1 : undefined;
    case 'ArrowLeft':
      return index > 0 ? index - 1 : undefined;
    case 'Home':
      return 0;
    case 'End':
      return buildings.length - 1;
    case 'ArrowUp':
    case 'ArrowDown': {
      const direction = key === 'ArrowDown' ? 1 : -1;
      let best: number | undefined;
      let bestScore = Number.POSITIVE_INFINITY;
      buildings.forEach((candidate, candidateIndex) => {
        const rowDistance = (candidate.plot.row - from.plot.row) * direction;
        if (rowDistance <= 0) return;
        const score = rowDistance * 1000 + Math.abs(candidate.plot.column - from.plot.column);
        if (score < bestScore) {
          bestScore = score;
          best = candidateIndex;
        }
      });
      return best;
    }
    default:
      return undefined;
  }
}
