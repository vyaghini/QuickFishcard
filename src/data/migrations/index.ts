import type { Migration } from '../migrate';
import { initial } from './001-initial';
import { wordKey } from './002-word-key';
import { learningSteps } from './003-learning-steps';

// Append new migrations here with the next version number. Never edit one that has shipped.
export const migrations: Migration[] = [initial, wordKey, learningSteps];
