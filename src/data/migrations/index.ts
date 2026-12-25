import type { Migration } from '../migrate';
import { initial } from './001-initial';

// Append new migrations here with the next version number. Never edit one that has shipped.
export const migrations: Migration[] = [initial];
