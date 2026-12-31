import { createElement as h } from 'react'
import { SunlitGarden } from './components/AtlasView'
import { DICTS, NS } from './i18n'
import { GardenMark } from './components/GardenView'
import { OverviewPage } from './components/OverviewPage'
import { ConfigCard } from './components/ConfigCard'
import { HiveNavIcon } from './components/HiveNavIcon'
import { rememberSidebarIcon, sidebarIconOf, sidebarPanelEnabled, type ConfigForms, type ConfigScope } from './panelConfig'
import styles from './styles.css'
import { bindSessionRemote } from './sessionRemote'
import { logCapabilities } from './capabilities'

export const name = 'dsh-hive-link'

// Only slots and locale are hard seams. Session history is an optional
// capability (0.2.0/0.2.1 expose `page`, 0.2.2+ expose `events`), so it is
// captured through a deferred inject rather than blocking plugin activation.
export const inject = ['slots', 'locale']

const TAB_ID = 'hive'
const SIDEBAR_ID = 'dsh-hive'
const SIDEBAR_KIND = 'dsh-hive'
const PANEL_ID = 'dsh-hive-link'
const CONFIG_NAMESPACES = ['dsh-hive-link', 'include:dsh-hive-link', 'hive-link'] as const

type ProjectionReader = (key: string) => unknown

interface ViewSlotProps {
  sessionId?: string
  useProjection?: ProjectionReader
}

interface ClientCtx {
  effect(effect: () => (() => void) | void, label?: string): unknown
  inject(deps: string[], callback: (ctx: ClientCtx & { slots: any; locale: any; sidebarRightTabs?: any }) => (() => void) | void): unknown
  locale: {
    register(ns: string, dicts: Record<string, Record<string, string>>): () => void
    bind(ns: string): (key: string, params?: Record<string, string | number>) => string
  }
  slots: {
    inject(key: string, callback: () => (() => void) | void): unknown
    register(options: Record<string, unknown>, view: (props: any) => unknown): () => void
  }
  get(name: string): unknown
}

function installStyles(ctx: ClientCtx): void {
  ctx.effect(() => {
    if (typeof document === 'undefined') return
    const existing = document.querySelector('style[data-dsh-hive-link]')
    if (existing !== null) existing.remove()
    const style = document.createElement('style')
    style.setAttribute('data-dsh-hive-link', '')
    style.textContent = styles
    document.head.appendChild(style)
    return () => { style.remove() }
  }, 'dsh-hive-link: styles')
}

function registerSidebar(ctx: ClientCtx): () => void {
  const fiber = ctx.inject(['sidebarRightTabs'], (raw) => {
    const tabs = raw.sidebarRightTabs
    const disposers: (() => void)[] = []
    const own = (result: unknown): void => {
      if (typeof result === 'function') disposers.push(result as () => void)
    }
    try {
      if (tabs === undefined || tabs === null || typeof tabs.register !== 'function') return
      const label = (): string => raw.locale.bind(NS)('tab.title')
      own(tabs.register({
        id: SIDEBAR_ID,
        kind: SIDEBAR_KIND,
        title: label,
        guide: [{
          id: SIDEBAR_ID,
          order: 32,
          title: label,
          description: () => raw.locale.bind(NS)('sidebar.guideDescription'),
          icon: GardenMark,
        }],
      }))
      own(raw.slots.inject('sidebar.right.pane.tab', () => raw.slots.register(
        { name: 'sidebar.right.pane.tab', key: SIDEBAR_ID, locale: NS },
        (props: ViewSlotProps) => h(SunlitGarden, { key: props.sessionId, ...props, client: ctx, sidebar: true }),
      )))
      own(raw.slots.inject('sidebar.right.pane.tab.title', () => raw.slots.register(
        { name: 'sidebar.right.pane.tab.title', key: SIDEBAR_ID },
        () => {
          const t = raw.locale.bind(NS)
          return h('span', { className: 'hv-tab-title' }, h(GardenMark), h('span', { className: 'hv-tab-title-label' }, t('tab.title')))
        },
      )))
    } catch {
      for (const dispose of disposers.splice(0)) {
        try {
          dispose()
        } catch {
          /* ignore partial teardown */
        }
      }
      return
    }
    return () => {
      for (const dispose of disposers.splice(0)) {
        try {
          dispose()
        } catch {
          /* ignore teardown failure */
        }
      }
    }
  })
  const handle = fiber as { dispose?: () => unknown } | undefined
  return () => { void handle?.dispose?.() }
}

function openSession(ctx: ClientCtx, sessionId: string): void {
  try {
    const workspace = ctx.get('uiWorkspace') as { openSession?: (target: string) => void } | undefined
    workspace?.openSession?.(sessionId)
  } catch {
    // Navigation is optional; the overview remains readable without it.
  }
}

function backToConversation(ctx: ClientCtx): void {
  try {
    const layout = ctx.get('layout') as { selectPanel?: (id: string | null) => void } | undefined
    layout?.selectPanel?.(null)
  } catch {
    // The sidebar entries remain available when a host has no layout service.
  }
}

/**
 * The global "蜂群" entry that opens the cross-session overview. The `main`
 * page is always available; the left nav row is gated by the native
 * Config.sidebarPanel switch (on by default), read live through configForms.
 */
function registerGlobalOverview(ctx: ClientCtx): () => void {
  const disposers: (() => void)[] = []
  const own = (result: unknown): void => {
    if (typeof result === 'function') disposers.push(result as () => void)
  }

  try {
    own(ctx.slots.inject('main', () => ctx.slots.register({
      name: 'main',
      key: PANEL_ID,
      locale: NS,
      inject: () => ({
        t: ctx.locale.bind(NS),
        openSession: (sessionId: string) => openSession(ctx, sessionId),
        backToConversation: () => backToConversation(ctx),
      }),
    }, OverviewPage)))
  } catch (error) {
    console.warn('dsh-hive-link: global overview page failed to register', error)
  }

  let scope: ConfigScope | undefined
  let offScope: (() => void) | undefined
  let rowDisposer: (() => void) | undefined
  let rowVisible: boolean | null = null

  const wanted = (): boolean => {
    const value = scope?.getSnapshot?.()?.value
    rememberSidebarIcon(sidebarIconOf(value))
    return sidebarPanelEnabled(value)
  }
  const syncRow = (): void => {
    const next = wanted()
    if (next === rowVisible) return
    rowVisible = next
    try {
      rowDisposer?.()
    } catch {
      /* ignore partial teardown */
    }
    rowDisposer = undefined
    if (!next) return
    try {
      const registered = ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
        name: 'sidebar.panellist',
        id: PANEL_ID,
        order: 21,
        label: () => ctx.locale.bind(NS)('overview.nav'),
        locale: NS,
      }, HiveNavIcon))
      if (typeof registered === 'function') rowDisposer = registered as () => void
    } catch (error) {
      console.warn('dsh-hive-link: sidebar overview entry failed to register', error)
    }
  }
  const bindScope = (next: ConfigScope | undefined): void => {
    try {
      offScope?.()
    } catch {
      /* ignore scope teardown */
    }
    offScope = undefined
    scope = next
    if (scope !== undefined && typeof scope.subscribe === 'function') {
      const off = scope.subscribe(syncRow)
      if (typeof off === 'function') offScope = off
    }
    syncRow()
  }

  const forms = ctx.get('configForms') as ConfigForms | undefined
  if (forms !== undefined && typeof forms.whileServed === 'function') {
    try {
      own(forms.whileServed(CONFIG_NAMESPACES, (served) => {
        const name = CONFIG_NAMESPACES.find(candidate => served.has(candidate))
          ?? [...served].find(candidate => /hive/i.test(candidate))
        bindScope(name === undefined ? undefined : forms.get?.(name))
        return () => { bindScope(undefined) }
      }))
    } catch (error) {
      console.warn('dsh-hive-link: config form subscription failed', error)
    }
  } else {
    const name = CONFIG_NAMESPACES.find(candidate => forms?.get?.(candidate) !== undefined)
    bindScope(name === undefined ? undefined : forms?.get?.(name))
  }
  syncRow()

  return () => {
    try {
      offScope?.()
    } catch {
      /* ignore scope teardown */
    }
    try {
      rowDisposer?.()
    } catch {
      /* ignore row teardown */
    }
    for (const dispose of disposers.splice(0)) {
      try {
        dispose()
      } catch {
        /* ignore teardown failure */
      }
    }
  }
}

/**
 * Put Hive's native Config fields on the DSH Settings page and on the Plugins
 * page. DSH's Settings navigation is driven by `settings.section`; from 0.4.0
 * the Plugins page can claim that entry for the bundle row instead of showing
 * it on the bundle's Settings tab, so the card is also registered as the
 * bundle form. Everything is registered only while DSH serves the bundle's
 * config form.
 */
function registerConfigCard(ctx: ClientCtx): () => void {
  const forms = ctx.get('configForms') as ConfigForms | undefined
  if (forms === undefined || typeof forms.whileServed !== 'function' || typeof forms.get !== 'function') return () => {}
  const disposers: (() => void)[] = []
  try {
    const off = forms.whileServed(CONFIG_NAMESPACES, (served) => {
      const name = CONFIG_NAMESPACES.find(candidate => served.has(candidate))
        ?? [...served].find(candidate => /hive/i.test(candidate))
      const scope = name === undefined ? undefined : forms.get?.(name)
      if (scope === undefined) return
      const own: (() => void)[] = []
      const add = (result: unknown): void => {
        if (typeof result === 'function') own.push(result as () => void)
      }
      try {
        add(ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: 'dsh-hive-link',
          order: 40,
          label: () => ctx.locale.bind(NS)('config.section'),
          locale: NS,
          inject: () => ({ t: ctx.locale.bind(NS), scope }),
        }, ConfigCard)))
        add(ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon',
          id: 'dsh-hive-link',
          locale: NS,
        }, HiveNavIcon)))
        // DSH 0.4.0 claims a `settings.section` entry for the bundle row whose
        // module matches the registering package, so the Plugins page no longer
        // embeds the card in the bundle's Settings tab. Register the same card as
        // the bundle form as well; older hosts ignore the undeclared slot.
        add(ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
          name: 'plugins.bundle.config',
          key: 'dsh-hive-link',
          locale: NS,
          inject: () => ({ t: ctx.locale.bind(NS), scope }),
        }, ConfigCard)))
      } catch (error) {
        console.warn('dsh-hive-link: settings config section failed to register', error)
      }
      return () => {
        for (const dispose of own.splice(0)) {
          try {
            dispose()
          } catch {
            /* ignore settings section teardown */
          }
        }
      }
    })
    if (typeof off === 'function') disposers.push(off)
  } catch (error) {
    console.warn('dsh-hive-link: config card binding failed', error)
  }
  return () => {
    for (const dispose of disposers.splice(0)) {
      try {
        dispose()
      } catch {
        /* ignore teardown failure */
      }
    }
  }
}

export function apply(ctx: ClientCtx): void {
  installStyles(ctx)
  ctx.effect(() => ctx.locale.register(NS, DICTS), 'dsh-hive-link: dictionaries')
  bindSessionRemote(ctx)
  // `?hive-debug` prints the capability inventory once; production stays quiet.
  logCapabilities(ctx)

  const label = (): string => ctx.locale.bind(NS)('tab.title')
  ctx.slots.inject('conversation.view', () => ctx.slots.register(
    { name: 'conversation.view', id: TAB_ID, order: 40, locale: NS, label },
    (props: ViewSlotProps) => h(SunlitGarden, { key: props.sessionId, ...props, client: ctx }),
  ))

  ctx.effect(() => registerSidebar(ctx), 'dsh-hive-link: sidebar tab')
  ctx.effect(() => registerGlobalOverview(ctx), 'dsh-hive-link: global overview')
  ctx.effect(() => registerConfigCard(ctx), 'dsh-hive-link: native config card')
}
