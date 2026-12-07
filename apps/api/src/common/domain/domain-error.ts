/**
 * What kind of failure a domain error is. The HTTP layer maps each kind to a problem response,
 * so domain code never depends on HTTP.
 */
export type DomainErrorKind = 'not-found' | 'conflict' | 'forbidden' | 'unauthorized';

/** Base class for expected business-rule failures. Messages are safe to show to the client. */
export abstract class DomainError extends Error {
  abstract readonly kind: DomainErrorKind;

  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}
