import { render2Frag } from '../../core/reactHelpers.tsx';
import type { Platform, Preferences } from '../../core/preferences.ts';
import { visible } from '../../core/site.ts';
import { FooterLinks, FOOTER_SELECTOR } from './links.tsx';
import { renderSettings } from './settings.tsx';
import { INFO_STYLE } from './style.ts';

declare const FICROL_PLUS_LOGO: string;

export class InfoMenu {
    private readonly style = document.createElement('style');
    private readonly panel: HTMLElement;
    private readonly links: FooterLinks;
    private readonly settings: HTMLElement;
    private readonly item: HTMLLIElement;
    private readonly button: HTMLButtonElement;
    private nav: HTMLElement | null = null;
    private readonly brand = document.createElement('span');
    private frame = 0;
    private readonly mutations = new MutationObserver(() => this.schedule());

    constructor(private readonly platform: Platform, private preferences: Preferences) {
        this.brand.className = 'ficrol-plus-header-brand';
        this.brand.append(render2Frag(
            <>
                <a className="ficrol-plus-brand-trigger" href="https://kittycrow.dev" target="_blank" rel="noopener noreferrer" aria-label={platform.name + ' v' + platform.version}>
                    <img src={FICROL_PLUS_LOGO} alt="FicRol Plus!" />
                </a>
                <span className="ficrol-plus-brand-popover">
                    <strong>{platform.name}</strong>
                    <span>v{platform.version}</span>
                    <a href="https://kittycrow.dev" target="_blank" rel="noopener noreferrer">kittycrow.dev</a>
                </span>
            </>
        ));
        this.style.textContent = INFO_STYLE;
        document.head.appendChild(this.style);
        const fragment = render2Frag(
            <>
                <div id="ficrol-footer-panel" role="region" aria-label="Información de FicRol" hidden>
                    <img className="ficrol-plus-brand" src={FICROL_PLUS_LOGO} alt="FicRol Plus" width={84} height={84} />
                    <div className="ficrol-plus-footer-links" />
                    <div className="ficrol-plus-settings-area" />
                    <div id="ficrol-native-credit">{platform.name} v{platform.version} · kitty crow · Cliente no oficial, sin afiliación con FicRol.</div>
                </div>
                <li className="ficrol-footer-nav-item">
                    <button type="button" aria-label="Información y enlaces de FicRol" aria-controls="ficrol-footer-panel" aria-expanded="false">
                        <span className="ficrol-info-icon" aria-hidden="true" />
                    </button>
                </li>
            </>
        );
        const panel = fragment.querySelector<HTMLElement>('#ficrol-footer-panel');
        const area = panel ? panel.querySelector<HTMLElement>('.ficrol-plus-footer-links') : null;
        const settings = panel ? panel.querySelector<HTMLElement>('.ficrol-plus-settings-area') : null;
        const item = fragment.querySelector('li');
        const button = item ? item.querySelector('button') : null;
        if (!panel || !area || !settings || !item || !button) throw new Error('FicRol Plus information controls could not be created');
        this.panel = panel;
        this.links = new FooterLinks(area);
        this.settings = settings;
        this.item = item;
        this.button = button;
        document.body.append(panel);
        this.button.addEventListener('click', this.toggle);
        document.addEventListener('click', this.outside, true);
        document.addEventListener('keydown', this.keydown);
        window.addEventListener('resize', this.schedule);
        window.addEventListener('scroll', this.bounds, { passive: true });
        if (window.visualViewport) window.visualViewport.addEventListener('resize', this.schedule);
        if (window.visualViewport) window.visualViewport.addEventListener('scroll', this.bounds);
        this.mutations.observe(document.body, { childList: true, subtree: true });
        this.reconcile();
    }

    setPreferences(preferences: Preferences): void {
        this.preferences = preferences;
        // Synchronise a second tab without discarding the focused checkbox.
        for (const input of this.settings.querySelectorAll('input')) {
            if (input.name === 'autoScroll' || input.name === 'showEncryptionNotice') {
                input.checked = preferences[input.name];
            }
        }
        this.schedule();
    }

    dispose(): void {
        this.mutations.disconnect();
        cancelAnimationFrame(this.frame);
        this.links.restore();
        if (this.nav) this.nav.classList.remove('ficrol-footer-nav');
        this.brand.remove();
        this.panel.remove();
        this.item.remove();
        this.button.remove();
        this.style.remove();
        document.removeEventListener('click', this.outside, true);
        document.removeEventListener('keydown', this.keydown);
        window.removeEventListener('resize', this.schedule);
        window.removeEventListener('scroll', this.bounds);
        if (window.visualViewport) window.visualViewport.removeEventListener('resize', this.schedule);
        if (window.visualViewport) window.visualViewport.removeEventListener('scroll', this.bounds);
    }

    private close(restoreFocus = false): void {
        if (this.panel.hidden) return;
        this.panel.hidden = true;
        this.button.setAttribute('aria-expanded', 'false');
        if (restoreFocus) this.button.focus();
    }

    private readonly toggle = (): void => {
        if (!this.panel.hidden) {
            this.close();
            return;
        }
        this.links.showCached();
        this.settings.replaceChildren(renderSettings(this.platform, this.preferences, prefs => this.platform.savePreferences(prefs)));
        this.theme();
        this.panel.hidden = false;
        this.bounds();
        this.button.setAttribute('aria-expanded', 'true');
    };

    private readonly outside = (event: MouseEvent): void => {
        const target = event.target;
        if (!(target instanceof Element) || this.panel.hidden) return;
        if ((!this.panel.contains(target) && !this.button.contains(target)) ||
            target.closest('a[href]') || target.closest('#ficrol-native-settings')) this.close();
    };

    private readonly keydown = (event: KeyboardEvent): void => {
        if (event.key === 'Escape' && !this.panel.hidden) {
            event.preventDefault();
            this.close(true);
        }
    };

    private theme(): void {
        const source = (this.nav ? this.nav.querySelector('.dropdown-menu') : null) ??
            this.panel.querySelector(FOOTER_SELECTOR) ?? document.querySelector(FOOTER_SELECTOR);
        if (!source) return;
        const css = getComputedStyle(source);
        const background = css.backgroundColor;
        if (background !== 'transparent' && background !== 'rgba(0, 0, 0, 0)') {
            this.panel.style.setProperty('--ficrol-info-bg', background);
            this.button.style.setProperty('--ficrol-info-bg', background);
        } else {
            this.panel.style.removeProperty('--ficrol-info-bg');
            this.button.style.removeProperty('--ficrol-info-bg');
        }
        this.panel.style.setProperty('--ficrol-info-fg', css.color);
        this.panel.style.setProperty('--ficrol-info-border', css.borderTopColor);
        const link = source.querySelector('.links a');
        if (link) {
            this.panel.style.removeProperty('--ficrol-info-link');
            this.panel.style.setProperty('--ficrol-info-link', getComputedStyle(link).color);
        }
    }

    private readonly bounds = (): void => {
        if (this.panel.hidden) return;
        const viewport = window.visualViewport;
        const top = viewport ? viewport.offsetTop : 0;
        const bottom = top + (viewport ? viewport.height : innerHeight);
        const bar = this.nav ? this.nav.getBoundingClientRect() : null;
        const control = this.button.getBoundingClientRect();
        const anchor = bar && bar.top > top && bar.top < bottom && bar.bottom >= bottom - 24 ? bar.top : control.top;
        const above = anchor - top >= 140;
        const edge = above ? anchor - 8 : Math.min(bottom, control.bottom + 8);
        this.panel.style.top = above ? 'auto' : edge + 'px';
        this.panel.style.bottom = above ? Math.max(0, innerHeight - edge) + 'px' : 'auto';
        this.panel.style.maxHeight = Math.max(0, above ? edge - top - 8 : bottom - edge - 8) + 'px';
    };

    private readonly schedule = (): void => {
        if (!this.frame) this.frame = requestAnimationFrame(() => this.reconcile());
    };

    private relocate(next: HTMLElement | null): void {
        this.close();
        if (this.nav) this.nav.classList.remove('ficrol-footer-nav');
        this.nav = next;
        if (next) {
            this.button.removeAttribute('id');
            this.item.appendChild(this.button);
            next.classList.add('ficrol-footer-nav');
            next.prepend(this.item);
            return;
        }
        this.item.remove();
        this.button.id = 'ficrol-footer-fallback';
        document.body.appendChild(this.button);
    }

    private reconcile(): void {
        this.frame = 0;
        const logo = Array.from(document.querySelectorAll<HTMLElement>('.logo-wrapper > a.logo')).find(visible) ?? null;
        if (logo && logo.previousElementSibling !== this.brand) logo.before(this.brand);
        if (!logo) this.brand.remove();
        const nativeBrand = logo ? logo.querySelector<HTMLImageElement>('img:not(.ficrol-plus-header-brand)') : null;
        const height = nativeBrand ? nativeBrand.getBoundingClientRect().height : 0;
        if (height > 0) this.brand.style.setProperty('--ficrol-brand-height', Math.max(48, Math.ceil(height * 1.3)) + 'px');
        const compact = this.platform.openNativeSettings ? this.preferences.compactFooter : matchMedia('(max-width: 767px)').matches;
        const moved = this.links.reconcile(compact);
        const next = Array.from(document.querySelectorAll<HTMLElement>('.navbar-wrapper > ul')).find(visible) ?? null;
        if (next !== this.nav || (next && (this.item.parentNode !== next || next.firstElementChild !== this.item)) ||
            (!next && this.button.parentNode !== document.body)) this.relocate(next);
        if (moved && !this.panel.hidden) this.links.showCached();
        this.bounds();
    }
}
