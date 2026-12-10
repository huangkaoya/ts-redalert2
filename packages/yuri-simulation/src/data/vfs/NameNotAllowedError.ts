import { IOError } from './IOError';

export class NameNotAllowedError extends IOError {
  override name = 'NameNotAllowedError';
}
