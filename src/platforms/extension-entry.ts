import { install } from '../core/install.ts';
import { browserPlatform } from './browser.ts';
import { isFicRol } from '../core/site.ts';

declare const FICROL_PLUS_VERSION: string;

if (isFicRol()) install(browserPlatform(FICROL_PLUS_VERSION));
