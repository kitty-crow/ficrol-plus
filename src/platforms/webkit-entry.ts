import { install } from '../core/install.ts';
import { webkitPlatform } from './webkit.ts';
import { isFicRol } from '../core/site.ts';

declare const FICROL_PLUS_VERSION: string;

if (isFicRol()) install(webkitPlatform(FICROL_PLUS_VERSION));
