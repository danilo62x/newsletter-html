/* ===== Layout do Boletim (três shells) + biblioteca de componentes =====
   Shell PUBLIC (navbar + rodapé) para a newsletter pública, shell APP (sidebar
   + topbar) para as páginas app-*.html e shell BLANK (autenticação / 404).
   A escolha vem de <body data-shell>. Expõe os helpers UI.* e liga os handlers
   de tema, idioma e menus. Espelha os layouts e os componentes nl do React. */
(function (global) {
  const SHELL = (document.body.getAttribute('data-shell') || 'public').toLowerCase();

  function t(key, opts) {
    return global.I18n ? global.I18n.t(key, opts) : key;
  }
  function tArr(key) {
    return global.I18n ? global.I18n.tArr(key) : [];
  }
  function lang() {
    return global.I18n ? global.I18n.getLang() : 'pt-BR';
  }
  const F = global.Format;
  const fmt = (v) => F.formatCurrency(v, lang());
  const fmtCompact = (v) => F.formatCompact(v, lang());
  const fmtNumber = (v) => F.formatNumber(v, lang());
  const fmtDate = (v) => F.formatDate(v, lang());
  const fmtDateTime = (v) => F.formatDateTime(v, lang());
  const fmtTime = (v) => F.formatTime(v, lang());
  const fmtRate = (v, digits) => Query.formatRate(v, lang(), digits);

  const LANGS = global.I18n ? global.I18n.LANGUAGES : [{ code: 'pt-BR', flag: '🇧🇷', label: 'Português' }];

  /** Escapa um valor usado dentro de um atributo ou de um nó de texto. */
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Devolve o foco a um campo depois de repintar. `setSelectionRange` só existe
   * em alguns tipos de input (email/number não aceitam), daí a checagem.
   */
  function refocus(el) {
    if (!el) return;
    el.focus();
    const type = (el.type || '').toLowerCase();
    if (el.tagName === 'TEXTAREA' || ['text', 'search', 'url', 'tel', 'password'].indexOf(type) !== -1) {
      try {
        el.setSelectionRange(el.value.length, el.value.length);
      } catch (_) {}
    }
  }

  /** Rota do React -> página .html correspondente (os parâmetros viram query). */
  function toHref(path) {
    if (!path || path.charAt(0) !== '/') return path;
    if (path === '/') return 'index.html';
    if (path === '/edicoes') return 'edicoes.html';
    if (path.indexOf('/edicao/') === 0) return 'edicao.html?slug=' + encodeURIComponent(path.slice(8));
    if (path === '/assinar') return 'assinar.html';
    if (path === '/sobre') return 'sobre.html';
    if (path === '/login') return 'login.html';
    if (path === '/registro') return 'registro.html';
    if (path === '/app') return 'app.html';
    if (path === '/app/campanhas') return 'app-campanhas.html';
    if (path.indexOf('/app/campanhas/') === 0) {
      const id = path.slice(15);
      return 'app-editor.html' + (id && id !== 'nova' ? '?id=' + encodeURIComponent(id) : '');
    }
    if (path === '/app/assinantes') return 'app-assinantes.html';
    if (path === '/app/segmentos') return 'app-segmentos.html';
    if (path === '/app/automacoes') return 'app-automacoes.html';
    if (path === '/app/relatorios') return 'app-relatorios.html';
    if (path === '/app/configuracoes') return 'app-configuracoes.html';
    return path;
  }

  // Carrega os scripts compartilhados uma única vez (pwa).
  (function loadScriptsOnce() {
    ['assets/js/pwa.js'].forEach((src) => {
      if (!document.querySelector('script[src="' + src + '"]')) {
        const sc = document.createElement('script');
        sc.src = src;
        document.head.appendChild(sc);
      }
    });
  })();

  // ============================================================
  // Helpers de renderização compartilhados
  // ============================================================
  function langMenu() {
    return LANGS.map(
      (l) =>
        '<button type="button" class="flex w-full items-center gap-2 px-4 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 ' +
        (l.code === lang() ? 'font-medium text-brand-600' : 'text-body') +
        '" data-action="set-lang" data-lang="' + l.code + '"><span>' + l.flag + '</span> ' + l.label +
        (l.code === lang() ? icon('check', { size: 14, className: 'ml-auto' }) : '') +
        '</button>'
    ).join('');
  }

  function langDropdown(id) {
    const current = LANGS.find((l) => l.code === lang()) || LANGS[0];
    return (
      '<div class="relative" id="' + id + '"><button type="button" data-action="toggle-lang" data-menu="#' + id +
      '-menu" aria-label="Language" title="' + esc(current.label) +
      '" class="flex h-10 w-10 items-center justify-center rounded-full border border-themed text-base hover:bg-gray-50 dark:hover:bg-gray-800">' +
      current.flag +
      '</button><div id="' + id + '-menu" class="surface-card absolute right-0 mt-3 w-44 rounded-xl border py-1 shadow-theme-lg hidden z-50">' +
      langMenu() +
      '</div></div>'
    );
  }

  // ---- Avatar — porta o React Avatar ----
  const AVATAR_SIZE = {
    xs: 'h-7 w-7 text-[10px]',
    sm: 'h-9 w-9 text-xs',
    md: 'h-11 w-11 text-sm',
    lg: 'h-14 w-14 text-base',
    xl: 'h-16 w-16 text-lg',
  };
  function initials(name) {
    if (!name) return '?';
    return name.trim().split(/\s+/).slice(0, 2).map((p) => (p[0] || '').toUpperCase()).join('');
  }
  // avatar(nameOrOpts, size) — opts: { src, name, size }
  function avatar(a, size) {
    let src, name;
    if (a && typeof a === 'object') {
      src = a.src;
      name = a.name;
      size = a.size || size;
    } else {
      name = a;
    }
    const dims = AVATAR_SIZE[size] || AVATAR_SIZE.md;
    if (src)
      return '<img src="' + esc(src) + '" alt="' + esc(name || '') + '" loading="lazy" class="shrink-0 rounded-full object-cover ' + dims + '"/>';
    return (
      '<span class="flex shrink-0 items-center justify-center rounded-full bg-brand-500 font-bold text-white ' + dims + '">' +
      esc(initials(name)) + '</span>'
    );
  }

  // ---- Badge — porta o React Badge ----
  const BADGE_SOFT = {
    brand: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400',
    success: 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500',
    warning: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500',
    error: 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500',
    gray: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  };
  const BADGE_SOLID = {
    brand: 'bg-brand-500 text-white',
    success: 'bg-success-500 text-white',
    warning: 'bg-warning-500 text-white',
    error: 'bg-error-500 text-white',
    gray: 'bg-gray-500 text-white',
  };
  const BADGE_DOT = {
    brand: 'bg-brand-500',
    success: 'bg-success-500',
    warning: 'bg-warning-500',
    error: 'bg-error-500',
    gray: 'bg-gray-400',
  };
  // badge(label, color, opts) — opts: { variant:'soft'|'solid', dot:bool, icon:name }
  function badge(label, color, opts) {
    color = color || 'brand';
    opts = opts || {};
    const solid = opts.variant === 'solid';
    const styles = solid ? BADGE_SOLID[color] || BADGE_SOLID.brand : BADGE_SOFT[color] || BADGE_SOFT.brand;
    const dot = opts.dot
      ? '<span class="h-1.5 w-1.5 rounded-full ' + (solid ? 'bg-white' : BADGE_DOT[color] || BADGE_DOT.gray) + '"></span>'
      : '';
    const ic = opts.icon ? icon(opts.icon, { size: 12, strokeWidth: 2.2 }) : '';
    return '<span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ' + styles + '">' + dot + ic + label + '</span>';
  }

  // ---- StatusPill — porta o React StatusPill ----
  const CAMPAIGN_COLOR = { rascunho: 'gray', agendada: 'warning', enviada: 'success' };
  const CAMPAIGN_ICON = { rascunho: 'edit', agendada: 'clock', enviada: 'check-circle' };

  /**
   * Estado da campanha. "Atrasada" não é um status gravado: é derivado de uma
   * campanha ainda agendada com data no passado.
   */
  function campaignPill(campaign) {
    if (Query.isLate(campaign)) {
      return badge(t('campaignStatuses.atrasada'), 'error', { icon: 'alert-triangle' });
    }
    return badge(t('campaignStatuses.' + campaign.status), CAMPAIGN_COLOR[campaign.status], {
      icon: CAMPAIGN_ICON[campaign.status],
    });
  }

  const SUB_COLOR = { ativo: 'success', cancelado: 'gray', rejeitado: 'error' };
  function subStatusPill(status) {
    return badge(t('subStatuses.' + status), SUB_COLOR[status], { dot: true });
  }

  const PLAN_COLOR = { gratis: 'gray', mensal: 'brand', anual: 'warning' };
  function planPill(plan) {
    return badge(t('plans.' + plan + '.name'), PLAN_COLOR[plan], plan === 'gratis' ? {} : { icon: 'crown' });
  }

  const SOURCE_ICON = { site: 'globe', importado: 'upload', indicacao: 'share', evento: 'calendar' };
  function sourcePill(source) {
    return (
      '<span class="inline-flex items-center gap-1.5 text-xs text-muted">' +
      icon(SOURCE_ICON[source], { size: 13, className: 'text-gray-400' }) +
      t('sources.' + source) +
      '</span>'
    );
  }

  // ---- RateCell — porta o React RateCell ----
  const RATE_BAR = {
    brand: 'bg-brand-500',
    success: 'bg-success-500',
    warning: 'bg-warning-500',
    error: 'bg-error-500',
  };
  /**
   * Uma taxa derivada. Nunca recebe porcentagem pronta: recebe o número
   * calculado em query.js (ou `null`) e decide como mostrar — rascunho vira "—".
   */
  function rateCell(value, opts) {
    opts = opts || {};
    const empty = value === null || value === undefined;
    const max = opts.max || 1;
    const tone = opts.tone || 'brand';
    return (
      '<div class="min-w-0"><div class="flex items-baseline gap-1.5">' +
      '<span class="text-sm font-semibold ' + (empty ? 'text-muted' : 'text-heading') + '">' + fmtRate(value) + '</span>' +
      (opts.label ? '<span class="truncate text-xs text-muted">' + esc(opts.label) + '</span>' : '') +
      '</div>' +
      (opts.bar
        ? '<div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">' +
          '<div class="h-full rounded-full ' + (empty ? 'bg-gray-300 dark:bg-gray-700' : RATE_BAR[tone]) +
          '" style="width:' + Math.min(100, ((value || 0) / max) * 100) + '%"></div></div>'
        : '') +
      (empty ? '<span class="sr-only">' + t('metrics.notSentYet') + '</span>' : '') +
      '</div>'
    );
  }

  // ---- KpiCard — porta o React KpiCard ----
  const KPI_BG = {
    brand: 'bg-brand-50 dark:bg-brand-500/15',
    success: 'bg-success-50 dark:bg-success-500/15',
    warning: 'bg-warning-50 dark:bg-warning-500/15',
    error: 'bg-error-50 dark:bg-error-500/15',
    info: 'bg-blue-light-50 dark:bg-blue-light-500/15',
  };
  const KPI_COLOR = {
    brand: 'text-brand-500',
    success: 'text-success-600',
    warning: 'text-warning-600',
    error: 'text-error-500',
    info: 'text-blue-light-500',
  };
  // kpiCard(o) — o: { title, value, icon, accent, hint, trend, trendValue }
  function kpiCard(o) {
    const accent = o.accent || 'brand';
    const up = o.trend === 'up';
    const trend = o.trend
      ? '<span class="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ' +
        (up
          ? 'bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-500'
          : 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500') +
        '">' + icon(up ? 'arrow-up' : 'arrow-down', { size: 12, strokeWidth: 2.5 }) + esc(o.trendValue || '') + '</span>'
      : '';
    return (
      '<div class="surface-card rounded-2xl border border-themed p-5 shadow-theme-sm md:p-6">' +
      '<div class="flex items-start justify-between gap-3">' +
      '<div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ' + KPI_BG[accent] + '">' +
      icon(o.icon, { size: 22, className: KPI_COLOR[accent] }) + '</div>' +
      trend +
      '</div>' +
      '<div class="mt-5 min-w-0"><span class="text-sm text-muted">' + esc(o.title) + '</span>' +
      '<h4 class="mt-2 text-title-sm font-bold break-words text-heading">' + esc(o.value) + '</h4>' +
      (o.hint ? '<p class="mt-1 text-xs text-muted">' + esc(o.hint) + '</p>' : '') +
      '</div></div>'
    );
  }

  function emptyState(o) {
    o = o || {};
    return (
      '<div class="flex flex-col items-center justify-center py-16 text-center">' +
      '<span class="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">' +
      icon(o.icon || 'package', { size: 28 }) + '</span>' +
      '<h3 class="mt-5 text-lg font-semibold text-heading">' + esc(o.title || '') + '</h3>' +
      (o.description ? '<p class="mt-2 max-w-sm text-sm text-muted">' + esc(o.description) + '</p>' : '') +
      (o.action ? '<div class="mt-6">' + o.action + '</div>' : '') +
      '</div>'
    );
  }

  function breadcrumb(items) {
    const lis = items
      .map((item, i) => {
        const last = i === items.length - 1;
        const ic = item.icon ? icon(item.icon, { size: 15 }) : '';
        const content =
          item.href && !last
            ? '<a href="' + esc(item.href) + '" class="inline-flex items-center gap-1.5 text-muted transition hover:text-brand-600 dark:hover:text-brand-400">' + ic + esc(item.label) + '</a>'
            : '<span ' + (last ? 'aria-current="page"' : '') + ' class="inline-flex items-center gap-1.5 ' +
              (last ? 'font-medium text-heading' : 'text-muted') + '">' + ic + esc(item.label) + '</span>';
        const sep = !last ? icon('chevron-right', { size: 14, className: 'text-gray-400' }) : '';
        return '<li class="flex items-center gap-1.5">' + content + sep + '</li>';
      })
      .join('');
    return '<nav aria-label="Breadcrumb"><ol class="flex flex-wrap items-center gap-1.5 text-sm">' + lis + '</ol></nav>';
  }

  function pageHeader(o) {
    return (
      '<div class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div>' +
      (o.crumbs && o.crumbs.length ? '<div class="mb-2">' + breadcrumb(o.crumbs) + '</div>' : '') +
      '<h1 class="text-2xl font-bold text-heading">' + esc(o.title) + '</h1>' +
      (o.subtitle ? '<p class="mt-1 text-sm text-muted">' + esc(o.subtitle) + '</p>' : '') +
      '</div>' +
      (o.action ? '<div class="shrink-0">' + o.action + '</div>' : '') +
      '</div>'
    );
  }

  function switchToggle(checked, attrs, size) {
    const sizeClass = size === 'sm' ? 'h-5 w-9' : 'h-6 w-11';
    const thumbSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
    const activeTranslate = size === 'sm' ? 'translate-x-4' : 'translate-x-5';
    return (
      '<button type="button" role="switch" aria-checked="' + !!checked + '" ' + (attrs || '') +
      ' class="relative inline-flex shrink-0 items-center rounded-full transition ' + sizeClass + ' ' +
      (checked ? 'bg-brand-500' : 'bg-gray-200 dark:bg-gray-700') + '">' +
      '<span class="inline-block transform rounded-full bg-white shadow-theme-xs transition ' + thumbSize + ' ' +
      (checked ? activeTranslate : 'translate-x-1') + '"></span></button>'
    );
  }

  // ---- FilterBar — porta o React FilterBar / FilterSelect ----
  // filterSelect(o) — o: { name, label, value, options:[{value,label}] }
  function filterSelect(o) {
    const opts = o.options
      .map((op) => '<option value="' + esc(op.value) + '" ' + (String(op.value) === String(o.value) ? 'selected' : '') + '>' + esc(op.label) + '</option>')
      .join('');
    return (
      '<label class="flex items-center gap-2 text-sm text-muted">' +
      (o.label ? '<span class="whitespace-nowrap">' + esc(o.label) + '</span>' : '') +
      '<select data-filter="' + esc(o.name) + '" class="focus-ring rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body">' +
      opts + '</select></label>'
    );
  }
  // filterBar(o) — o: { search:bool, searchValue, searchPlaceholder, children, action }
  function filterBar(o) {
    o = o || {};
    const search = o.search
      ? '<div class="relative w-full lg:max-w-xs"><span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">' +
        icon('search', { size: 16 }) + '</span><input data-filter-search value="' + esc(o.searchValue || '') +
        '" placeholder="' + esc(o.searchPlaceholder || '') +
        '" class="focus-ring w-full rounded-lg border border-themed bg-transparent py-2 pr-3 pl-9 text-sm text-body"/></div>'
      : '';
    return (
      '<div class="surface-card mb-5 flex flex-col gap-3 rounded-xl border p-4 lg:flex-row lg:items-center">' +
      search +
      (o.children ? '<div class="flex flex-wrap items-center gap-3">' + o.children + '</div>' : '') +
      (o.action ? '<div class="lg:ml-auto">' + o.action + '</div>' : '') +
      '</div>'
    );
  }

  // ---- Pagination — porta o React Pagination. O clique chama window.onPageChange ----
  function pagination(page, totalPages) {
    if (totalPages <= 1) return '';
    const pages = [];
    for (let i = 1; i <= totalPages; i++) {
      if (i === 1 || i === totalPages || (i >= page - 1 && i <= page + 1)) pages.push(i);
      else if (pages[pages.length - 1] !== '...') pages.push('...');
    }
    const btn = 'flex h-10 min-w-10 items-center justify-center rounded-lg border border-themed px-3 text-sm font-medium transition disabled:opacity-40';
    return (
      '<nav class="flex items-center justify-center gap-2" aria-label="Pagination">' +
      '<button type="button" data-page="' + (page - 1) + '" ' + (page <= 1 ? 'disabled' : '') + ' class="' + btn + ' text-muted hover:text-heading" aria-label="Previous">' +
      icon('chevron-left', { size: 16 }) + '</button>' +
      pages
        .map((p) =>
          p === '...'
            ? '<span class="px-1 text-muted">…</span>'
            : '<button type="button" data-page="' + p + '" class="' + btn + ' ' +
              (p === page ? 'border-brand-500 bg-brand-500 text-white' : 'text-body hover:text-heading') + '">' + p + '</button>'
        )
        .join('') +
      '<button type="button" data-page="' + (page + 1) + '" ' + (page >= totalPages ? 'disabled' : '') + ' class="' + btn + ' text-muted hover:text-heading" aria-label="Next">' +
      icon('chevron-right', { size: 16 }) + '</button></nav>'
    );
  }

  // ---- Barra de abas (editor e configurações). O clique chama window.onTabChange ----
  function tabBar(items, active) {
    return (
      '<div class="no-scrollbar mb-6 flex gap-1 overflow-x-auto border-b border-themed" role="tablist">' +
      items
        .map(
          (it, i) =>
            '<button type="button" role="tab" aria-selected="' + (i === active) + '" data-tab="' + i +
            '" class="-mb-px inline-flex items-center gap-2 border-b-2 px-4 py-2.5 text-sm font-medium whitespace-nowrap transition ' +
            (i === active
              ? 'border-brand-500 text-brand-600 dark:text-brand-400'
              : 'border-transparent text-muted hover:border-gray-300 hover:text-body dark:hover:border-gray-700') +
            '">' + (it.icon ? icon(it.icon, { size: 16 }) : '') + esc(it.label) + '</button>'
        )
        .join('') +
      '</div>'
    );
  }

  // ---- Modal — porta o React ModalBase. Começa escondido ----
  const MODAL_SIZE = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-2xl', xl: 'max-w-4xl' };
  function modal(id, opts) {
    opts = opts || {};
    return (
      '<div id="' + id + '" class="fixed inset-0 z-[80] hidden" data-modal>' +
      '<div class="absolute inset-0 bg-gray-900/60 backdrop-blur-sm" data-modal-close></div>' +
      '<div class="relative flex min-h-full items-center justify-center p-4"><div class="surface-card w-full ' +
      (MODAL_SIZE[opts.size] || MODAL_SIZE.md) + ' overflow-hidden rounded-2xl border shadow-theme-xl">' +
      '<header class="flex items-center justify-between border-b border-themed px-5 py-4"><div>' +
      '<h3 class="text-base font-semibold text-heading" data-modal-title>' + (opts.title || '') + '</h3>' +
      (opts.subtitle ? '<p class="mt-0.5 text-xs text-muted" data-modal-subtitle>' + opts.subtitle + '</p>' : '<p class="mt-0.5 text-xs text-muted hidden" data-modal-subtitle></p>') +
      '</div>' +
      '<button type="button" data-modal-close class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200" aria-label="' + t('common.close') + '">' +
      icon('x', { size: 20 }) + '</button></header>' +
      '<div class="max-h-[70vh] overflow-y-auto px-5 py-5" data-modal-body>' + (opts.body || '') + '</div>' +
      (opts.footer
        ? '<footer class="flex items-center justify-end gap-2 border-t border-themed px-5 py-3" data-modal-footer>' + opts.footer + '</footer>'
        : '') +
      '</div></div></div>'
    );
  }
  function openModal(id) {
    const el = typeof id === 'string' ? document.getElementById(id) : id;
    if (el) el.classList.remove('hidden');
  }
  function closeModal(id) {
    const el = typeof id === 'string' ? document.getElementById(id) : id;
    if (el) el.classList.add('hidden');
  }

  // ---- Drawer — porta o React Drawer (ficha do assinante) ----
  function drawer(id, opts) {
    opts = opts || {};
    return (
      '<div id="' + id + '" class="fixed inset-0 z-[70] pointer-events-none" data-drawer aria-hidden="true">' +
      '<div class="absolute inset-0 bg-gray-900/50 opacity-0 transition-opacity" data-drawer-overlay data-drawer-close></div>' +
      '<aside role="dialog" class="surface-card absolute right-0 top-0 flex h-full w-full ' + (opts.width || 'max-w-md') +
      ' translate-x-full flex-col border-l shadow-theme-xl transition-transform duration-300" data-drawer-panel>' +
      '<div class="flex items-start justify-between border-b border-themed px-5 py-4"><div class="min-w-0">' +
      '<h2 class="text-lg font-semibold text-heading" data-drawer-title></h2>' +
      '<p class="mt-0.5 truncate text-xs text-muted" data-drawer-subtitle></p></div>' +
      '<button type="button" data-drawer-close class="flex h-9 w-9 items-center justify-center rounded-full text-muted hover:text-heading" aria-label="' +
      t('common.close') + '">' + icon('x', { size: 20 }) + '</button></div>' +
      '<div class="flex-1 overflow-y-auto px-5 py-4" data-drawer-body></div>' +
      '<div class="border-t border-themed px-5 py-4" data-drawer-footer></div></div>'
    );
  }
  function openDrawer(id) {
    const el = typeof id === 'string' ? document.getElementById(id) : id;
    if (!el) return;
    el.classList.remove('pointer-events-none');
    el.setAttribute('aria-hidden', 'false');
    const overlay = el.querySelector('[data-drawer-overlay]');
    const panel = el.querySelector('[data-drawer-panel]');
    if (overlay) overlay.classList.replace('opacity-0', 'opacity-100');
    if (panel) panel.classList.replace('translate-x-full', 'translate-x-0');
  }
  function closeDrawer(id) {
    const el = typeof id === 'string' ? document.getElementById(id) : id;
    if (!el) return;
    el.classList.add('pointer-events-none');
    el.setAttribute('aria-hidden', 'true');
    const overlay = el.querySelector('[data-drawer-overlay]');
    const panel = el.querySelector('[data-drawer-panel]');
    if (overlay) overlay.classList.replace('opacity-100', 'opacity-0');
    if (panel) panel.classList.replace('translate-x-0', 'translate-x-full');
  }

  // ---- AuthShell — layout em branco de login / registro ----
  function authShell(title, subtitle, inner, footer) {
    return (
      '<div class="relative flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 via-white to-brand-100 px-4 py-10 dark:from-gray-900 dark:via-gray-dark dark:to-gray-900">' +
      '<div class="absolute inset-0 -z-10 overflow-hidden"><div class="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-brand-200/40 blur-3xl dark:bg-brand-500/10"></div><div class="absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-warning-100/60 blur-3xl dark:bg-brand-700/10"></div></div>' +
      '<div class="w-full max-w-md"><div class="mb-6 flex flex-col items-center">' +
      '<a href="index.html" class="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500 text-white shadow-theme-md">' +
      icon('send', { size: 26 }) + '</a>' +
      '<h1 class="mt-5 text-title-sm font-bold text-heading">' + esc(title) + '</h1>' +
      '<p class="mt-2 text-center text-sm text-muted">' + esc(subtitle) + '</p></div>' +
      '<div class="surface-card rounded-2xl border p-6 shadow-theme-md md:p-8">' + inner + '</div>' +
      (footer ? '<p class="mt-6 text-center text-sm text-muted">' + footer + '</p>' : '') +
      '<p class="mt-6 text-center text-xs text-muted"><a href="index.html" class="hover:text-brand-500">← ' + t('brand') + '</a></p></div></div>'
    );
  }

  // ============================================================
  // Componentes de domínio (nl)
  // ============================================================

  /**
   * Corpo da edição a partir dos blocos. É o MESMO renderizador usado na página
   * pública e na prévia do editor — o que se vê é o que sai.
   */
  function campaignBody(blocks, compact) {
    const text = compact ? 'text-sm leading-relaxed' : 'text-base leading-relaxed';
    const out = blocks.map((block, i) => {
      switch (block.type) {
        case 'heading':
          return '<h2 class="pt-1 font-bold text-heading ' + (compact ? 'text-lg' : 'text-xl sm:text-2xl') + '">' + esc(block.text) + '</h2>';
        case 'quote':
          return (
            '<blockquote class="border-l-4 border-brand-500 py-1 pl-5 text-heading italic ' +
            (compact ? 'text-sm' : 'text-lg leading-relaxed') + '">' + esc(block.text) + '</blockquote>'
          );
        case 'list':
          return (
            '<ul class="space-y-2 pl-5">' +
            (block.items || []).map((item) => '<li class="list-disc text-body marker:text-brand-500 ' + text + '">' + esc(item) + '</li>').join('') +
            '</ul>'
          );
        case 'image':
          return (
            '<figure class="overflow-hidden rounded-xl border border-themed">' +
            '<img src="' + esc(Data.nlImage(block.seed || 'bloco-' + i, 1200, 700)) + '" alt="' + esc(block.text || '') +
            '" loading="lazy" class="aspect-[12/7] w-full object-cover"/>' +
            (block.text ? '<figcaption class="border-t border-themed px-4 py-2 text-xs text-muted">' + esc(block.text) + '</figcaption>' : '') +
            '</figure>'
          );
        case 'link': {
          const href = block.href || '#';
          const internal = href.charAt(0) === '/';
          const cls = 'flex items-start gap-3 rounded-xl border border-themed p-4 transition hover:border-brand-300 hover:bg-brand-50/40 dark:hover:bg-brand-500/5';
          const content =
            '<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-500 dark:bg-brand-500/15">' +
            icon('link', { size: 18 }) + '</span>' +
            '<span class="min-w-0 flex-1"><span class="block truncate text-sm font-semibold text-heading">' + esc(block.label) + '</span>' +
            (block.text ? '<span class="mt-0.5 block text-xs text-muted">' + esc(block.text) + '</span>' : '') +
            '<span class="mt-1 block truncate text-[11px] text-brand-500">' + esc(href) + '</span></span>' +
            icon('arrow-right', { size: 16, className: 'mt-1 shrink-0 text-muted' });
          return internal
            ? '<a href="' + esc(toHref(href)) + '" class="' + cls + '">' + content + '</a>'
            : '<a href="' + esc(href) + '" target="_blank" rel="noreferrer" class="' + cls + '">' + content + '</a>';
        }
        case 'divider':
          return '<hr class="border-t border-themed"/>';
        case 'button': {
          const href = block.href || '#';
          const cls = 'inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-brand-500 px-6 text-sm font-medium text-white transition hover:bg-brand-600';
          return href.charAt(0) === '/'
            ? '<div><a href="' + esc(toHref(href)) + '" class="' + cls + '">' + esc(block.label) + icon('arrow-right', { size: 16 }) + '</a></div>'
            : '<div><a href="' + esc(href) + '" target="_blank" rel="noreferrer" class="' + cls + '">' + esc(block.label) + icon('external-link', { size: 16 }) + '</a></div>';
        }
        default:
          return '<p class="text-body ' + text + '">' + esc(block.text) + '</p>';
      }
    });
    return '<div class="' + (compact ? 'space-y-4' : 'space-y-6') + '">' + out.join('') + '</div>';
  }

  /** Cartão da edição — `feature` é o destaque, `row` é a linha do arquivo. */
  function issueCard(campaign, variant) {
    variant = variant || 'card';
    const minutes = Query.readingMinutes(campaign.blocks);
    const date = campaign.sentAt ? fmtDate(campaign.sentAt) : '';
    const cover = Data.nlImage('capa-' + campaign.slug, variant === 'feature' ? 1200 : 720, variant === 'feature' ? 700 : 420);
    const href = 'edicao.html?slug=' + encodeURIComponent(campaign.slug);
    const reading = t('common.readingMinutes', { count: minutes });

    if (variant === 'row') {
      return (
        '<a href="' + href + '" class="flex items-start gap-4 rounded-xl border border-themed p-4 transition hover:border-brand-300 hover:bg-brand-50/40 dark:hover:bg-brand-500/5">' +
        '<img src="' + esc(cover) + '" alt="" loading="lazy" class="hidden h-20 w-28 shrink-0 rounded-lg object-cover sm:block"/>' +
        '<div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-2">' +
        (campaign.series ? badge(esc(campaign.series), 'brand') : '') +
        '<span class="text-xs text-muted">' + esc(date) + '</span></div>' +
        '<h3 class="mt-1.5 text-base font-semibold text-heading">' + esc(campaign.title) + '</h3>' +
        '<p class="mt-1 line-clamp-2 text-sm text-muted">' + esc(Query.excerptFromBlocks(campaign.blocks, 180)) + '</p>' +
        '<span class="mt-2 inline-flex items-center gap-1.5 text-xs text-muted">' + icon('clock', { size: 13 }) + esc(reading) + '</span>' +
        '</div></a>'
      );
    }

    if (variant === 'feature') {
      return (
        '<a href="' + href + '" class="surface-card group grid overflow-hidden rounded-2xl border shadow-theme-sm transition hover:shadow-theme-lg lg:grid-cols-2">' +
        '<img src="' + esc(cover) + '" alt="" loading="lazy" class="h-56 w-full object-cover lg:h-full"/>' +
        '<div class="flex min-w-0 flex-col justify-center p-6 md:p-8"><div class="flex flex-wrap items-center gap-2">' +
        badge(t('home.latest.badge'), 'brand', { icon: 'sparkles' }) +
        (campaign.series ? badge(esc(campaign.series), 'gray') : '') + '</div>' +
        '<h3 class="mt-4 text-2xl font-bold text-heading">' + esc(campaign.title) + '</h3>' +
        '<p class="mt-3 text-sm leading-relaxed text-muted">' + esc(Query.excerptFromBlocks(campaign.blocks, 220)) + '</p>' +
        '<div class="mt-5 flex flex-wrap items-center gap-4 text-xs text-muted">' +
        '<span class="inline-flex items-center gap-1.5">' + icon('calendar', { size: 14 }) + esc(date) + '</span>' +
        '<span class="inline-flex items-center gap-1.5">' + icon('clock', { size: 14 }) + esc(reading) + '</span></div>' +
        '<span class="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-brand-500">' + t('home.latest.read') + icon('arrow-right', { size: 16 }) + '</span>' +
        '</div></a>'
      );
    }

    return (
      '<a href="' + href + '" class="surface-card group flex flex-col overflow-hidden rounded-2xl border shadow-theme-sm transition hover:shadow-theme-lg">' +
      '<img src="' + esc(cover) + '" alt="" loading="lazy" class="h-40 w-full object-cover"/>' +
      '<div class="flex min-w-0 flex-1 flex-col p-5"><div class="flex flex-wrap items-center gap-2">' +
      (campaign.series ? badge(esc(campaign.series), 'brand') : '') +
      '<span class="text-xs text-muted">' + esc(date) + '</span></div>' +
      '<h3 class="mt-2.5 text-base font-semibold text-heading">' + esc(campaign.title) + '</h3>' +
      '<p class="mt-2 line-clamp-3 flex-1 text-sm text-muted">' + esc(Query.excerptFromBlocks(campaign.blocks, 160)) + '</p>' +
      '<span class="mt-4 inline-flex items-center gap-1.5 text-xs text-muted">' + icon('clock', { size: 13 }) + esc(reading) + '</span>' +
      '</div></a>'
    );
  }

  /** Linha da tabela de campanhas. Toda taxa aqui é derivada em query.js. */
  function campaignRow(campaign, segments, subscribers) {
    const r = Query.rates(campaign);
    const segment = Query.segmentById(segments, campaign.segmentId);
    const late = Query.isLate(campaign);
    const estimated = campaign.status === 'enviada' ? campaign.sent : Query.recipientsOf(campaign, segments, subscribers).length;
    const editHref = 'app-editor.html?id=' + campaign.id;

    const when =
      campaign.status === 'enviada' && campaign.sentAt
        ? fmtDateTime(campaign.sentAt)
        : campaign.scheduledAt
          ? fmtDateTime(campaign.scheduledAt)
          : '—';

    return (
      '<tr class="border-b border-themed last:border-0 hover:bg-gray-50 dark:hover:bg-white/5">' +
      '<td class="px-5 py-4"><div class="min-w-0 max-w-md">' +
      '<a href="' + editHref + '" class="block truncate font-medium text-heading hover:text-brand-500">' + esc(campaign.title) + '</a>' +
      '<p class="mt-0.5 truncate text-xs text-muted">' + esc(campaign.subject) + '</p>' +
      '<div class="mt-1.5 flex flex-wrap items-center gap-2">' + campaignPill(campaign) +
      (campaign.subjectB
        ? '<span class="inline-flex items-center gap-1 rounded-full bg-blue-light-50 px-2 py-0.5 text-[11px] font-medium text-blue-light-700 dark:bg-blue-light-500/15 dark:text-blue-light-500">' +
          icon('split', { size: 11 }) + t('campaigns.abBadge') + '</span>'
        : '') +
      '</div></div></td>' +
      '<td class="px-5 py-4 text-sm"><span class="' + (late ? 'font-medium text-error-500' : 'text-body') + '">' + esc(when) + '</span>' +
      (late ? '<p class="mt-0.5 text-xs text-error-500">' + t('campaigns.lateHint') + '</p>' : '') + '</td>' +
      '<td class="px-5 py-4 text-sm">' +
      (segment
        ? '<span class="inline-flex items-center gap-1.5 text-body"><span class="h-2 w-2 shrink-0 rounded-full" style="background-color:' +
          esc(segment.color) + '"></span><span class="truncate">' + esc(segment.name) + '</span></span>'
        : '<span class="text-muted">' + t('campaigns.allSubscribers') + '</span>') +
      '<p class="mt-0.5 text-xs text-muted">' +
      (campaign.status === 'enviada' ? t('campaigns.sentCount', { count: estimated }) : t('campaigns.estimated', { count: estimated })) +
      '</p></td>' +
      '<td class="px-5 py-4">' + rateCell(r.openRate, { bar: true, max: 0.8, tone: 'success' }) + '</td>' +
      '<td class="px-5 py-4">' + rateCell(r.clickRate, { bar: true, max: 0.4, tone: 'brand' }) + '</td>' +
      '<td class="px-5 py-4">' + rateCell(r.unsubRate, { tone: 'error' }) +
      (campaign.status === 'enviada' ? '<p class="mt-0.5 text-xs text-muted">' + fmtNumber(campaign.unsubscribed) + '</p>' : '') + '</td>' +
      '<td class="px-5 py-4"><div class="flex items-center justify-end gap-1">' +
      '<a href="' + editHref + '" class="flex h-9 w-9 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-brand-500" aria-label="' +
      t('common.edit') + '" title="' + t('common.edit') + '">' + icon('edit', { size: 15 }) + '</a>' +
      '<button type="button" data-action="duplicate-campaign" data-id="' + campaign.id +
      '" class="flex h-9 w-9 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-brand-500" aria-label="' +
      t('campaigns.duplicate') + '" title="' + t('campaigns.duplicate') + '">' + icon('copy', { size: 15 }) + '</button>' +
      '<button type="button" data-action="remove-campaign" data-id="' + campaign.id +
      '" class="flex h-9 w-9 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-error-500" aria-label="' +
      t('common.remove') + '" title="' + t('common.remove') + '">' + icon('trash', { size: 15 }) + '</button>' +
      '</div></td></tr>'
    );
  }

  /**
   * Teste A/B de assunto: as duas variantes lado a lado, com a vencedora
   * (maior abertura) marcada. A divisão dos envios é derivada da campanha.
   */
  function abTestCompare(campaign, bare) {
    const variants = Query.abVariants(campaign);
    if (!variants) {
      return '<p class="rounded-xl border border-dashed border-themed px-4 py-6 text-center text-sm text-muted">' + t('reports.noAb') + '</p>';
    }
    const best = Math.max(variants[0].openRate, variants[1].openRate, 0.0001);
    const inner =
      '<div class="grid gap-4 sm:grid-cols-2">' +
      variants
        .map(
          (v) =>
            '<div class="relative rounded-xl border p-4 transition ' +
            (v.winner ? 'border-success-300 bg-success-50/60 dark:border-success-500/40 dark:bg-success-500/10' : 'border-themed') + '">' +
            '<div class="flex items-center justify-between gap-2">' +
            '<span class="flex h-7 w-7 items-center justify-center rounded-lg text-xs font-bold ' +
            (v.winner ? 'bg-success-500 text-white' : 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-300') + '">' + v.key + '</span>' +
            (v.winner
              ? '<span class="inline-flex items-center gap-1 rounded-full bg-success-500 px-2 py-0.5 text-[11px] font-semibold text-white">' +
                icon('crown', { size: 11 }) + t('reports.winner') + '</span>'
              : '') +
            '</div>' +
            '<p class="mt-3 text-sm font-medium text-heading">' + esc(v.subject) + '</p>' +
            '<div class="mt-4 flex items-end justify-between gap-2"><div class="min-w-0">' +
            '<p class="text-title-sm font-bold text-heading">' + fmtRate(v.openRate) + '</p>' +
            '<p class="text-xs text-muted">' + t('metrics.openRate') + '</p></div>' +
            '<p class="text-right text-xs text-muted">' +
            t('reports.abSplit', { opened: fmtNumber(v.opened), sent: fmtNumber(v.sent) }) + '</p></div>' +
            '<div class="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">' +
            '<div class="h-full rounded-full ' + (v.winner ? 'bg-success-500' : 'bg-gray-300 dark:bg-gray-600') +
            '" style="width:' + (v.openRate / best) * 100 + '%"></div></div></div>'
        )
        .join('') +
      '</div>';

    if (bare) return inner;

    return (
      '<div class="surface-card rounded-2xl border p-5 shadow-theme-sm md:p-6">' +
      '<div class="mb-4 flex flex-wrap items-center justify-between gap-2">' +
      '<h3 class="text-base font-semibold text-heading">' + t('reports.abTitle') + '</h3>' +
      '<span class="truncate text-xs text-muted">' + esc(campaign.title) + '</span></div>' + inner + '</div>'
    );
  }

  /** Sequência: gatilho, depois os passos com a espera entre eles. */
  const TRIGGER_ICON = { inscricao: 'user-plus', 'plano-pago': 'crown', tag: 'tag' };
  function automationFlow(automation, opts) {
    opts = opts || {};
    const offsets = Query.stepOffsets(automation);
    const total = Query.automationSent(automation);
    const rate = Query.automationOpenRate(automation);

    return (
      '<div class="surface-card rounded-2xl border p-5 shadow-theme-sm md:p-6">' +
      '<div class="flex flex-wrap items-start justify-between gap-4">' +
      '<div class="flex min-w-0 items-start gap-3"><span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ' +
      (automation.active ? 'bg-success-50 text-success-600 dark:bg-success-500/15' : 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-400') +
      '">' + icon(TRIGGER_ICON[automation.trigger], { size: 20 }) + '</span>' +
      '<div class="min-w-0"><h3 class="text-base font-semibold text-heading">' + esc(automation.name) + '</h3>' +
      '<p class="mt-0.5 text-xs text-muted">' + t('automations.triggerLabel') + ': ' + t('automations.triggers.' + automation.trigger) + '</p></div></div>' +
      '<div class="flex items-center gap-3">' +
      '<span class="text-xs font-medium ' + (automation.active ? 'text-success-600' : 'text-muted') + '">' +
      (automation.active ? t('automations.active') : t('automations.paused')) + '</span>' +
      switchToggle(automation.active, 'data-action="toggle-automation" data-id="' + automation.id + '"') +
      (opts.removable
        ? '<button type="button" data-action="remove-automation" data-id="' + automation.id +
          '" class="flex h-9 w-9 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-error-500" aria-label="' +
          t('common.remove') + '">' + icon('trash', { size: 15 }) + '</button>'
        : '') +
      '</div></div>' +
      '<div class="mt-5 grid gap-4 sm:grid-cols-3">' +
      '<div class="rounded-xl border border-themed p-3"><p class="text-xs text-muted">' + t('automations.steps') + '</p>' +
      '<p class="mt-1 text-lg font-bold text-heading">' + automation.steps.length + '</p></div>' +
      '<div class="rounded-xl border border-themed p-3"><p class="text-xs text-muted">' + t('automations.totalSent') + '</p>' +
      '<p class="mt-1 text-lg font-bold text-heading">' + fmtNumber(total) + '</p></div>' +
      '<div class="rounded-xl border border-themed p-3"><p class="text-xs text-muted">' + t('metrics.openRate') + '</p>' +
      '<div class="mt-1">' + rateCell(rate) + '</div></div></div>' +
      '<ol class="mt-5 space-y-3"><li class="flex items-start gap-3">' +
      '<span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-500 text-white">' + icon('zap', { size: 15 }) + '</span>' +
      '<div class="min-w-0 flex-1 rounded-xl border border-dashed border-themed px-4 py-3">' +
      '<p class="text-sm font-medium text-heading">' + t('automations.triggers.' + automation.trigger) + '</p>' +
      '<p class="mt-0.5 text-xs text-muted">' + t('automations.triggerHints.' + automation.trigger) + '</p></div></li>' +
      automation.steps
        .map(
          (step, i) =>
            '<li class="flex items-start gap-3"><div class="flex w-8 shrink-0 flex-col items-center">' +
            '<span class="h-4 w-px bg-[color:var(--tx-border)]"></span>' +
            '<span class="flex h-8 w-8 items-center justify-center rounded-full border border-themed bg-[color:var(--tx-card-bg)] text-xs font-semibold text-body">' + (i + 1) + '</span></div>' +
            '<div class="min-w-0 flex-1 rounded-xl border border-themed p-4"><div class="flex flex-wrap items-center gap-2">' +
            '<span class="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">' +
            icon('clock', { size: 11 }) +
            (step.waitDays === 0 ? t('automations.immediately') : t('automations.afterDays', { count: step.waitDays })) + '</span>' +
            '<span class="text-[11px] text-muted">' + t('automations.dayOffset', { count: offsets[i] }) + '</span></div>' +
            '<p class="mt-2 text-sm font-medium text-heading">' + esc(step.campaignTitle) + '</p>' +
            '<p class="mt-0.5 truncate text-xs text-muted">' + esc(step.subject) + '</p>' +
            '<div class="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">' +
            '<span class="text-xs text-muted">' + t('automations.stepSent', { count: step.sent }) + '</span>' +
            rateCell(Query.stepOpenRate(step.sent, step.opened), { label: t('metrics.openRate') }) +
            '</div></div></li>'
        )
        .join('') +
      '</ol></div>'
    );
  }

  // ---- DevicePreview — larguras reais, quem rola é o contêiner ----
  const PREVIEW_WIDTH = { desktop: 600, mobile: 375 };
  /**
   * Prévia do e-mail em largura real, com a linha de assunto por cima — o mesmo
   * corpo em blocos que a página pública da edição renderiza.
   */
  function devicePreview(bodyHtml, opts) {
    opts = opts || {};
    const device = UIState.get().previewDevice;
    const width = PREVIEW_WIDTH[device];
    const tab = (value, ic, label) =>
      '<button type="button" data-action="set-preview" data-device="' + value + '" aria-pressed="' + (device === value) +
      '" class="inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-medium transition ' +
      (device === value ? 'bg-brand-500 text-white' : 'border border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800') +
      '">' + icon(ic, { size: 14 }) + label + '</button>';

    return (
      '<div><div class="mb-4 flex flex-wrap items-center justify-between gap-2"><div class="flex items-center gap-2">' +
      tab('desktop', 'monitor', t('editor.preview.desktop')) +
      tab('mobile', 'smartphone', t('editor.preview.mobile')) +
      '</div><span class="text-xs text-muted">' + t('editor.preview.width', { width: width }) + '</span></div>' +
      // Largura real: o quadro nunca encolhe — quem rola é este contêiner.
      '<div class="overflow-x-auto pb-1"><div class="surface-card mx-auto overflow-hidden rounded-2xl border shadow-theme-md" style="width:' +
      width + 'px;min-width:' + width + 'px">' +
      '<div class="border-b border-themed px-4 py-3">' +
      '<p class="truncate text-xs text-muted">' + esc(opts.senderName || t('editor.preview.sender')) +
      (opts.senderEmail ? ' <span class="text-gray-400">&lt;' + esc(opts.senderEmail) + '&gt;</span>' : '') + '</p>' +
      '<p class="mt-1 truncate text-sm font-semibold text-heading">' + esc(opts.subject || t('editor.preview.noSubject')) + '</p>' +
      (opts.preheader ? '<p class="mt-0.5 truncate text-xs text-muted">' + esc(opts.preheader) + '</p>' : '') +
      '</div><div class="px-5 py-6">' + bodyHtml + '</div>' +
      '<div class="border-t border-themed px-5 py-4 text-center text-[11px] text-muted">' + t('editor.preview.footer') + '</div>' +
      '</div></div></div>'
    );
  }

  // ---- SubscribeBox — caixa de assinatura pública de verdade ----
  /**
   * Valida o e-mail, grava no store e avisa quando o endereço já está na lista.
   * mountSubscribeBox(el, { variant:'hero'|'card'|'inline', plan })
   */
  function mountSubscribeBox(el, opts) {
    if (!el) return;
    opts = opts || {};
    const variant = opts.variant || 'card';
    const plan = opts.plan || 'gratis';
    let state = 'idle';
    let email = '';

    function render() {
      if (state === 'ok') {
        el.innerHTML =
          '<div class="flex items-start gap-3 rounded-xl border p-4 ' +
          (variant === 'hero'
            ? 'border-white/30 bg-white/10 text-white'
            : 'border-success-200 bg-success-50 dark:border-success-500/30 dark:bg-success-500/10') + '">' +
          icon('check-circle', { size: 20, className: variant === 'hero' ? 'mt-0.5 text-white' : 'mt-0.5 text-success-600' }) +
          '<div class="min-w-0"><p class="text-sm font-semibold ' + (variant === 'hero' ? 'text-white' : 'text-heading') + '">' +
          t('subscribe.doneTitle') + '</p>' +
          '<p class="mt-0.5 text-xs ' + (variant === 'hero' ? 'text-white/80' : 'text-muted') + '">' + t('subscribe.doneDesc') + '</p>' +
          '<button type="button" data-sub-another class="mt-2 text-xs font-medium underline ' +
          (variant === 'hero' ? 'text-white' : 'text-brand-500') + '">' + t('subscribe.another') + '</button></div></div>';
        el.querySelector('[data-sub-another]').addEventListener('click', () => {
          state = 'idle';
          render();
        });
        return;
      }

      const inputClass =
        variant === 'hero'
          ? 'h-12 w-full rounded-lg border border-white/30 bg-white/15 px-4 text-sm text-white placeholder:text-white/70 focus:outline-none'
          : 'h-12 w-full rounded-lg border border-themed bg-transparent px-4 text-sm text-body placeholder:text-muted focus-ring';
      const buttonClass =
        variant === 'hero'
          ? 'flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-brand-600 transition hover:bg-brand-50'
          : 'flex h-12 shrink-0 items-center justify-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-semibold text-white transition hover:bg-brand-600';
      const id = 'subscribe-email-' + (el.id || Math.random().toString(36).slice(2, 7));

      el.innerHTML =
        '<form novalidate class="w-full"><div class="flex w-full flex-col gap-2 sm:flex-row">' +
        '<label for="' + id + '" class="sr-only">' + t('subscribe.emailLabel') + '</label>' +
        '<input id="' + id + '" type="email" value="' + esc(email) + '" placeholder="' + esc(t('subscribe.placeholder')) +
        '" class="' + inputClass + ' min-w-0 flex-1"/>' +
        '<button type="submit" class="' + buttonClass + '">' + icon('send', { size: 16 }) + t('subscribe.cta') + '</button>' +
        '</div>' +
        (state === 'invalido'
          ? '<p class="mt-2 flex items-center gap-1.5 text-xs ' + (variant === 'hero' ? 'text-white' : 'text-error-500') + '">' +
            icon('alert-circle', { size: 14 }) + t('subscribe.invalid') + '</p>'
          : '') +
        (state === 'duplicado'
          ? '<p class="mt-2 flex items-center gap-1.5 text-xs ' + (variant === 'hero' ? 'text-white' : 'text-warning-600') + '">' +
            icon('info', { size: 14 }) + t('subscribe.duplicate') + '</p>'
          : '') +
        (state === 'idle'
          ? '<p class="mt-2 text-xs ' + (variant === 'hero' ? 'text-white/70' : 'text-muted') + '">' + t('subscribe.hint') + '</p>'
          : '') +
        '</form>';

      const form = el.querySelector('form');
      const input = el.querySelector('input');
      input.addEventListener('input', () => {
        email = input.value;
        if (state !== 'idle') {
          state = 'idle';
          render();
          refocus(el.querySelector('input'));
        }
      });
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const value = input.value;
        const result = NL.subscribeEmail(value, undefined, plan);
        if (result === 'ok') {
          state = 'ok';
          notify(t('subscribe.success', { email: value }), 'success');
          email = '';
          render();
          return;
        }
        email = value;
        state = result;
        render();
      });
    }

    render();
  }

  // ---- SegmentBuilder — construtor de condições com contagem ao vivo ----
  const SEGMENT_FIELDS = ['plano', 'tags', 'abriu', 'inscricao', 'origem', 'status'];
  /** Operadores que fazem sentido para cada campo. */
  const SEGMENT_OPERATORS = {
    plano: ['igual', 'diferente'],
    status: ['igual', 'diferente'],
    origem: ['igual', 'diferente'],
    tags: ['contem', 'nao-contem'],
    abriu: ['ultimos-dias', 'nao-contem'],
    inscricao: ['ultimos-dias', 'antes-de', 'depois-de'],
  };
  const PLAN_VALUES = ['gratis', 'mensal', 'anual'];
  const STATUS_VALUES = ['ativo', 'cancelado', 'rejeitado'];
  const SOURCE_VALUES = ['site', 'importado', 'indicacao', 'evento'];

  function defaultCondition(field) {
    field = field || 'plano';
    const operator = SEGMENT_OPERATORS[field][0];
    const value =
      field === 'plano'
        ? 'mensal'
        : field === 'status'
          ? 'ativo'
          : field === 'origem'
            ? 'site'
            : field === 'tags'
              ? 'produto'
              : field === 'abriu'
                ? '30'
                : '30';
    return { field: field, operator: operator, value: value };
  }

  /**
   * Cada mudança refiltra a lista de assinantes de verdade e o número no topo
   * acompanha — a contagem nunca é um campo gravado.
   */
  function mountSegmentBuilder(el, opts) {
    if (!el) return;
    const subscribers = opts.subscribers;
    let conditions = opts.conditions.map((c) => Object.assign({}, c));
    const control = 'focus-ring rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body placeholder:text-muted';

    function emit() {
      if (opts.onChange) opts.onChange(conditions.map((c) => Object.assign({}, c)));
    }

    function valueInput(cond, index) {
      if (cond.field === 'plano' || cond.field === 'status' || cond.field === 'origem') {
        const values = cond.field === 'plano' ? PLAN_VALUES : cond.field === 'status' ? STATUS_VALUES : SOURCE_VALUES;
        const prefix = cond.field === 'plano' ? 'plans' : cond.field === 'status' ? 'subStatuses' : 'sources';
        return (
          '<select data-cond-value="' + index + '" class="' + control + ' w-full" aria-label="' + t('segments.value') + '">' +
          values
            .map(
              (v) =>
                '<option value="' + v + '" ' + (v === cond.value ? 'selected' : '') + '>' +
                (prefix === 'plans' ? t('plans.' + v + '.name') : t(prefix + '.' + v)) + '</option>'
            )
            .join('') +
          '</select>'
        );
      }
      if (cond.field === 'inscricao' && cond.operator !== 'ultimos-dias') {
        return '<input type="date" data-cond-value="' + index + '" value="' + esc(cond.value) + '" class="' + control + ' w-full" aria-label="' + t('segments.value') + '"/>';
      }
      if (cond.field === 'abriu' || cond.field === 'inscricao') {
        return (
          '<div class="flex items-center gap-2"><input type="number" min="1" data-cond-value="' + index + '" value="' + esc(cond.value) +
          '" class="' + control + ' w-full" aria-label="' + t('segments.value') + '"/>' +
          '<span class="shrink-0 text-xs text-muted">' + t('segments.days') + '</span></div>'
        );
      }
      return (
        '<input data-cond-value="' + index + '" value="' + esc(cond.value) + '" class="' + control + ' w-full" placeholder="' +
        esc(t('segments.tagPlaceholder')) + '" aria-label="' + t('segments.value') + '"/>'
      );
    }

    function render() {
      const members = Query.segmentMembers(subscribers, conditions);
      const preview = members.slice(0, 6);

      el.innerHTML =
        '<div class="space-y-4">' +
        '<div class="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-50 px-4 py-3 dark:bg-brand-500/10">' +
        '<div class="flex items-center gap-3"><span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-500 text-white">' +
        icon('users', { size: 18 }) + '</span><div class="min-w-0">' +
        '<p class="text-lg font-bold text-heading">' + fmtNumber(members.length) +
        ' <span class="text-sm font-normal text-muted">' + t('segments.ofTotal', { total: fmtNumber(subscribers.length) }) + '</span></p>' +
        '<p class="text-xs text-muted">' + t('segments.liveCount') + '</p></div></div>' +
        (preview.length
          ? '<div class="flex -space-x-2">' +
            preview.map((s) => '<span class="rounded-full ring-2 ring-white dark:ring-gray-dark">' + avatar({ src: s.avatar, name: s.name, size: 'sm' }) + '</span>').join('') +
            '</div>'
          : '') +
        '</div>' +
        '<div class="space-y-3">' +
        conditions
          .map(
            (cond, index) =>
              '<div class="rounded-xl border border-themed p-3">' +
              '<div class="grid gap-2 sm:grid-cols-[1fr_1fr_1.2fr_auto]">' +
              '<select data-cond-field="' + index + '" class="' + control + '" aria-label="' + t('segments.field') + '">' +
              SEGMENT_FIELDS.map((f) => '<option value="' + f + '" ' + (f === cond.field ? 'selected' : '') + '>' + t('segments.fields.' + f) + '</option>').join('') +
              '</select>' +
              '<select data-cond-op="' + index + '" class="' + control + '" aria-label="' + t('segments.operator') + '">' +
              SEGMENT_OPERATORS[cond.field]
                .map((op) => '<option value="' + op + '" ' + (op === cond.operator ? 'selected' : '') + '>' + t('segments.operators.' + op) + '</option>')
                .join('') +
              '</select>' +
              '<div class="min-w-0">' + valueInput(cond, index) + '</div>' +
              '<button type="button" data-cond-remove="' + index +
              '" class="flex h-10 w-10 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-error-500" aria-label="' +
              t('common.remove') + '">' + icon('trash', { size: 16 }) + '</button></div>' +
              (index < conditions.length - 1
                ? '<p class="mt-2 text-[11px] font-semibold tracking-wider text-muted uppercase">' + t('segments.and') + '</p>'
                : '') +
              '</div>'
          )
          .join('') +
        (conditions.length === 0
          ? '<p class="rounded-xl border border-dashed border-themed px-4 py-6 text-center text-sm text-muted">' + t('segments.emptyConditions') + '</p>'
          : '') +
        '</div>' +
        '<button type="button" data-cond-add class="inline-flex h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">' +
        icon('plus', { size: 16 }) + t('segments.addCondition') + '</button>' +
        '</div>';

      el.querySelectorAll('[data-cond-field]').forEach((sel) => {
        sel.addEventListener('change', () => {
          const i = Number(sel.getAttribute('data-cond-field'));
          // Trocar o campo troca também os operadores e o valor sugerido.
          conditions[i] = defaultCondition(sel.value);
          emit();
          render();
        });
      });
      el.querySelectorAll('[data-cond-op]').forEach((sel) => {
        sel.addEventListener('change', () => {
          const i = Number(sel.getAttribute('data-cond-op'));
          conditions[i] = Object.assign({}, conditions[i], { operator: sel.value });
          emit();
          render();
        });
      });
      el.querySelectorAll('[data-cond-value]').forEach((input) => {
        const handler = () => {
          const i = Number(input.getAttribute('data-cond-value'));
          conditions[i] = Object.assign({}, conditions[i], { value: input.value });
          emit();
          // Só o cabeçalho muda: repinta a contagem sem perder o foco do campo.
          const members = Query.segmentMembers(subscribers, conditions);
          const counter = el.querySelector('.text-lg.font-bold.text-heading');
          if (counter) {
            counter.innerHTML =
              fmtNumber(members.length) +
              ' <span class="text-sm font-normal text-muted">' + t('segments.ofTotal', { total: fmtNumber(subscribers.length) }) + '</span>';
          }
        };
        input.addEventListener('input', handler);
        input.addEventListener('change', handler);
      });
      el.querySelectorAll('[data-cond-remove]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const i = Number(btn.getAttribute('data-cond-remove'));
          conditions = conditions.filter((_, k) => k !== i);
          emit();
          render();
        });
      });
      const add = el.querySelector('[data-cond-add]');
      if (add)
        add.addEventListener('click', () => {
          conditions = conditions.concat([defaultCondition()]);
          emit();
          render();
        });
    }

    render();
    return {
      get: () => conditions.map((c) => Object.assign({}, c)),
      set: (next) => {
        conditions = next.map((c) => Object.assign({}, c));
        render();
      },
    };
  }

  // ---- BlockEditor — tipo, conteúdo e ordem de cada bloco ----
  const BLOCK_TYPES = [
    { type: 'paragraph', icon: 'file-text' },
    { type: 'heading', icon: 'type' },
    { type: 'quote', icon: 'quote' },
    { type: 'list', icon: 'list' },
    { type: 'image', icon: 'image' },
    { type: 'link', icon: 'link' },
    { type: 'divider', icon: 'divider' },
    { type: 'button', icon: 'mouse-pointer' },
  ];
  /** Sementes prontas para o bloco de imagem — cada uma dá sempre a mesma foto. */
  const SEEDS = ['edicao-capa', 'edicao-pauta', 'edicao-arquivo', 'edicao-numeros-abertos', 'edicao-bastidor'];

  /**
   * mountBlockEditor(el, { blocks, onChange(i, block), onAdd(block),
   * onRemove(i), onMove(i, dir) }). Cada callback devolve o novo estado e a
   * página chama render() de novo com os blocos atualizados.
   */
  function mountBlockEditor(el, opts) {
    if (!el) return;
    const control = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body placeholder:text-muted';
    const blocks = opts.blocks;

    function blockFields(block, index) {
      if (block.type === 'list') {
        return (
          '<div class="space-y-2">' +
          (block.items || [])
            .map(
              (item, j) =>
                '<div class="flex gap-2"><input value="' + esc(item) + '" data-list-item="' + index + '" data-item-index="' + j +
                '" class="' + control + '" placeholder="' + esc(t('editor.listItem')) + '"/>' +
                '<button type="button" data-list-remove="' + index + '" data-item-index="' + j +
                '" class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-themed text-muted transition hover:text-error-500" aria-label="' +
                t('common.remove') + '">' + icon('x', { size: 15 }) + '</button></div>'
            )
            .join('') +
          '<button type="button" data-list-add="' + index +
          '" class="inline-flex h-8 items-center gap-1.5 rounded-lg border border-themed px-3 text-xs font-medium text-body">' +
          icon('plus', { size: 13 }) + t('editor.addListItem') + '</button></div>'
        );
      }
      if (block.type === 'image') {
        return (
          '<div class="grid gap-3 sm:grid-cols-[140px_1fr]">' +
          '<img src="' + esc(Data.nlImage(block.seed || 'edicao-capa', 280, 180)) + '" alt="" class="h-24 w-full rounded-lg object-cover sm:h-full"/>' +
          '<div class="min-w-0 space-y-2">' +
          '<select data-block-seed="' + index + '" class="' + control + '" aria-label="' + t('editor.imageSeed') + '">' +
          SEEDS.map((seed) => '<option value="' + seed + '" ' + ((block.seed || SEEDS[0]) === seed ? 'selected' : '') + '>' + t('editor.seeds.' + seed) + '</option>').join('') +
          '</select>' +
          '<input value="' + esc(block.text || '') + '" data-block-text="' + index + '" class="' + control + '" placeholder="' +
          esc(t('editor.placeholders.image')) + '"/></div></div>'
        );
      }
      if (block.type === 'link') {
        return (
          '<div class="space-y-2">' +
          '<input value="' + esc(block.label || '') + '" data-block-label="' + index + '" class="' + control + ' font-medium" placeholder="' +
          esc(t('editor.placeholders.linkLabel')) + '"/>' +
          '<input value="' + esc(block.href || '') + '" data-block-href="' + index + '" class="' + control + '" placeholder="https://"/>' +
          '<input value="' + esc(block.text || '') + '" data-block-text="' + index + '" class="' + control + '" placeholder="' +
          esc(t('editor.placeholders.linkText')) + '"/></div>'
        );
      }
      if (block.type === 'button') {
        return (
          '<div class="space-y-2">' +
          '<input value="' + esc(block.label || '') + '" data-block-label="' + index + '" class="' + control + ' font-medium" placeholder="' +
          esc(t('editor.placeholders.buttonLabel')) + '"/>' +
          '<input value="' + esc(block.href || '') + '" data-block-href="' + index + '" class="' + control + '" placeholder="/assinar"/></div>'
        );
      }
      if (block.type === 'divider') {
        return '<p class="rounded-lg border border-dashed border-themed px-3 py-4 text-center text-xs text-muted">' + t('editor.dividerHint') + '</p>';
      }
      if (block.type === 'heading') {
        return (
          '<input value="' + esc(block.text || '') + '" data-block-text="' + index + '" class="' + control + ' font-semibold" placeholder="' +
          esc(t('editor.placeholders.heading')) + '"/>'
        );
      }
      return (
        '<textarea data-block-text="' + index + '" rows="' + (block.type === 'quote' ? 3 : 4) + '" class="' + control + '" placeholder="' +
        esc(t('editor.placeholders.' + block.type)) + '">' + esc(block.text || '') + '</textarea>'
      );
    }

    el.innerHTML =
      '<div class="space-y-4">' +
      blocks
        .map(
          (block, index) =>
            '<div class="rounded-xl border border-themed p-4"><div class="mb-3 flex items-center justify-between gap-2">' +
            '<select data-block-type="' + index + '" class="focus-ring h-8 rounded-lg border border-themed bg-transparent px-2 text-xs font-medium text-body" aria-label="' +
            t('editor.blockType') + '">' +
            BLOCK_TYPES.map((tp) => '<option value="' + tp.type + '" ' + (tp.type === block.type ? 'selected' : '') + '>' + t('editor.blocks.' + tp.type) + '</option>').join('') +
            '</select><div class="flex items-center gap-1">' +
            '<button type="button" data-block-up="' + index + '" ' + (index === 0 ? 'disabled' : '') +
            ' class="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:text-heading disabled:opacity-30" aria-label="' +
            t('editor.moveUp') + '">' + icon('arrow-up', { size: 15 }) + '</button>' +
            '<button type="button" data-block-down="' + index + '" ' + (index === blocks.length - 1 ? 'disabled' : '') +
            ' class="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:text-heading disabled:opacity-30" aria-label="' +
            t('editor.moveDown') + '">' + icon('arrow-down', { size: 15 }) + '</button>' +
            '<button type="button" data-block-remove="' + index +
            '" class="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition hover:text-error-500" aria-label="' +
            t('common.remove') + '">' + icon('trash', { size: 15 }) + '</button></div></div>' +
            blockFields(block, index) + '</div>'
        )
        .join('') +
      '<div class="flex flex-wrap gap-2 border-t border-themed pt-4">' +
      '<span class="self-center text-xs tracking-wider text-muted uppercase">' + t('editor.addBlock') + '</span>' +
      BLOCK_TYPES.map(
        (tp) =>
          '<button type="button" data-block-add="' + tp.type +
          '" class="inline-flex h-9 items-center gap-1.5 rounded-lg border border-themed px-3 text-xs font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">' +
          icon(tp.icon, { size: 14 }) + t('editor.blocks.' + tp.type) + '</button>'
      ).join('') +
      '</div></div>';

    const idx = (node, attr) => Number(node.getAttribute(attr));

    el.querySelectorAll('[data-block-type]').forEach((sel) =>
      sel.addEventListener('change', () => opts.onChange(idx(sel, 'data-block-type'), NLEditor.emptyBlock(sel.value)))
    );
    el.querySelectorAll('[data-block-text]').forEach((node) =>
      node.addEventListener('input', () => {
        const i = idx(node, 'data-block-text');
        opts.onChange(i, Object.assign({}, blocks[i], { text: node.value }), true);
      })
    );
    el.querySelectorAll('[data-block-label]').forEach((node) =>
      node.addEventListener('input', () => {
        const i = idx(node, 'data-block-label');
        opts.onChange(i, Object.assign({}, blocks[i], { label: node.value }), true);
      })
    );
    el.querySelectorAll('[data-block-href]').forEach((node) =>
      node.addEventListener('input', () => {
        const i = idx(node, 'data-block-href');
        opts.onChange(i, Object.assign({}, blocks[i], { href: node.value }), true);
      })
    );
    el.querySelectorAll('[data-block-seed]').forEach((node) =>
      node.addEventListener('change', () => {
        const i = idx(node, 'data-block-seed');
        opts.onChange(i, Object.assign({}, blocks[i], { seed: node.value }));
      })
    );
    el.querySelectorAll('[data-list-item]').forEach((node) =>
      node.addEventListener('input', () => {
        const i = idx(node, 'data-list-item');
        const j = idx(node, 'data-item-index');
        const items = (blocks[i].items || []).slice();
        items[j] = node.value;
        opts.onChange(i, Object.assign({}, blocks[i], { items: items }), true);
      })
    );
    el.querySelectorAll('[data-list-remove]').forEach((node) =>
      node.addEventListener('click', () => {
        const i = idx(node, 'data-list-remove');
        const j = idx(node, 'data-item-index');
        opts.onChange(i, Object.assign({}, blocks[i], { items: (blocks[i].items || []).filter((_, k) => k !== j) }));
      })
    );
    el.querySelectorAll('[data-list-add]').forEach((node) =>
      node.addEventListener('click', () => {
        const i = idx(node, 'data-list-add');
        opts.onChange(i, Object.assign({}, blocks[i], { items: (blocks[i].items || []).concat(['']) }));
      })
    );
    el.querySelectorAll('[data-block-up]').forEach((node) =>
      node.addEventListener('click', () => opts.onMove(idx(node, 'data-block-up'), -1))
    );
    el.querySelectorAll('[data-block-down]').forEach((node) =>
      node.addEventListener('click', () => opts.onMove(idx(node, 'data-block-down'), 1))
    );
    el.querySelectorAll('[data-block-remove]').forEach((node) =>
      node.addEventListener('click', () => opts.onRemove(idx(node, 'data-block-remove')))
    );
    el.querySelectorAll('[data-block-add]').forEach((node) =>
      node.addEventListener('click', () => opts.onAdd(NLEditor.emptyBlock(node.getAttribute('data-block-add'))))
    );
  }

  // ---- ImportCsvDialog — leitura de verdade com FileReader ----

  /** Divide uma linha de CSV respeitando aspas duplas. */
  function splitLine(line, delimiter) {
    const out = [];
    let current = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (quoted && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          quoted = !quoted;
        }
      } else if (ch === delimiter && !quoted) {
        out.push(current.trim());
        current = '';
      } else {
        current += ch;
      }
    }
    out.push(current.trim());
    return out;
  }

  /** Lê o CSV no navegador e devolve cabeçalho + linhas. */
  function parseCsv(text, fileName) {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length === 0) return { headers: [], rows: [], fileName: fileName };
    const semis = (lines[0].match(/;/g) || []).length;
    const commas = (lines[0].match(/,/g) || []).length;
    const delimiter = semis > commas ? ';' : ',';
    const headers = splitLine(lines[0], delimiter);
    const rows = lines.slice(1).map((l) => splitLine(l, delimiter));
    return { headers: headers, rows: rows, fileName: fileName };
  }

  const NONE = '-1';

  /**
   * Importação de CSV de verdade: o arquivo é lido com `FileReader`, as colunas
   * são mapeadas à mão e o resumo mostra o que entraria antes de confirmar.
   * mountImportCsv(modalId, { onDone })
   */
  function mountImportCsv(modalId, opts) {
    opts = opts || {};
    const root = document.getElementById(modalId);
    if (!root) return;
    const body = root.querySelector('[data-modal-body]');
    const footer = root.querySelector('[data-modal-footer]');

    let parsed = null;
    let nameCol = NONE;
    let emailCol = NONE;
    let tagsCol = NONE;
    let done = null;

    function reset() {
      parsed = null;
      nameCol = NONE;
      emailCol = NONE;
      tagsCol = NONE;
      done = null;
    }

    function mapped() {
      if (!parsed || emailCol === NONE) return [];
      return parsed.rows.map((row) => ({
        name: nameCol === NONE ? '' : row[Number(nameCol)] || '',
        email: (row[Number(emailCol)] || '').toLowerCase(),
        tags:
          tagsCol === NONE
            ? []
            : (row[Number(tagsCol)] || '')
                .split(/[;|]/)
                .map((s) => s.trim())
                .filter(Boolean),
      }));
    }

    /** Resumo do que aconteceria — calculado antes de gravar qualquer coisa. */
    function preview() {
      const rows = mapped();
      const existing = new Set(NL.get().subscribers.map((s) => s.email.toLowerCase()));
      const seen = new Set();
      let valid = 0;
      let duplicated = 0;
      let invalid = 0;
      rows.forEach((row) => {
        if (!NL.EMAIL_RE.test(row.email)) invalid++;
        else if (existing.has(row.email) || seen.has(row.email)) duplicated++;
        else {
          seen.add(row.email);
          valid++;
        }
      });
      return { valid: valid, duplicated: duplicated, invalid: invalid, total: rows.length };
    }

    const selectClass = 'focus-ring w-full rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body';

    function columnSelect(value, key, label, required) {
      return (
        '<label class="block"><span class="mb-1.5 block text-sm font-medium text-heading">' + esc(label) +
        (required ? ' <span class="text-error-500">*</span>' : '') + '</span>' +
        '<select data-csv-col="' + key + '" class="' + selectClass + '">' +
        '<option value="' + NONE + '">' + t('import.ignore') + '</option>' +
        (parsed ? parsed.headers.map((h, i) => '<option value="' + i + '" ' + (String(i) === value ? 'selected' : '') + '>' + esc(h || t('import.column', { number: i + 1 })) + '</option>').join('') : '') +
        '</select></label>'
      );
    }

    function render() {
      const p = preview();
      const rows = mapped();

      if (done) {
        body.innerHTML =
          '<div class="py-4 text-center">' +
          '<span class="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-success-50 text-success-600 dark:bg-success-500/15">' +
          icon('check-circle', { size: 28 }) + '</span>' +
          '<h3 class="mt-4 text-lg font-semibold text-heading">' + t('import.doneTitle') + '</h3>' +
          '<p class="mt-1 text-sm text-muted">' +
          t('import.doneDesc', { imported: done.imported, duplicated: done.duplicated, invalid: done.invalid }) + '</p></div>';
        footer.innerHTML =
          '<button type="button" data-csv-close class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600">' +
          t('common.close') + '</button>';
      } else if (!parsed) {
        body.innerHTML =
          '<div><label for="csv-file" class="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-themed px-6 py-10 text-center transition hover:border-brand-300 hover:bg-brand-50/40 dark:hover:bg-brand-500/5">' +
          '<span class="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">' +
          icon('upload', { size: 26 }) + '</span>' +
          '<span class="mt-4 text-sm font-medium text-heading">' + t('import.pick') + '</span>' +
          '<span class="mt-1 text-xs text-muted">' + t('import.pickHint') + '</span></label>' +
          '<input id="csv-file" data-csv-file type="file" accept=".csv,text/csv" class="sr-only"/>' +
          '<div class="mt-4 rounded-lg border border-themed bg-gray-50/60 p-3 text-xs text-muted dark:bg-gray-900/40">' +
          '<p class="font-medium text-body">' + t('import.exampleTitle') + '</p>' +
          '<pre class="mt-1 overflow-x-auto font-mono">nome,email,tags\nAna Lima,ana@exemplo.com,produto|sp</pre></div></div>';
        footer.innerHTML =
          '<button type="button" data-csv-close class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">' +
          t('common.cancel') + '</button>';
      } else {
        body.innerHTML =
          '<div class="space-y-5">' +
          '<div class="flex items-center gap-2 rounded-lg border border-themed px-3 py-2">' +
          icon('file-text', { size: 16, className: 'text-muted' }) +
          '<span class="min-w-0 flex-1 truncate text-sm text-body">' + esc(parsed.fileName) + '</span>' +
          '<span class="shrink-0 text-xs text-muted">' + t('import.rows', { count: parsed.rows.length }) + '</span>' +
          '<button type="button" data-csv-reset class="shrink-0 text-xs font-medium text-brand-500 hover:text-brand-600">' + t('import.changeFile') + '</button></div>' +
          '<div class="grid gap-3 sm:grid-cols-3">' +
          columnSelect(emailCol, 'email', t('import.mapEmail'), true) +
          columnSelect(nameCol, 'name', t('import.mapName'), false) +
          columnSelect(tagsCol, 'tags', t('import.mapTags'), false) +
          '</div>' +
          (emailCol === NONE
            ? '<p class="rounded-lg bg-warning-50 px-4 py-3 text-sm text-warning-700 dark:bg-warning-500/15 dark:text-warning-500">' + t('import.needEmail') + '</p>'
            : '<div class="grid gap-3 sm:grid-cols-3">' +
              '<div class="rounded-xl border border-success-200 bg-success-50/60 p-3 dark:border-success-500/30 dark:bg-success-500/10">' +
              '<p class="text-xs text-muted">' + t('import.willImport') + '</p>' +
              '<p class="mt-1 text-xl font-bold text-success-700 dark:text-success-500">' + p.valid + '</p></div>' +
              '<div class="rounded-xl border border-themed p-3"><p class="text-xs text-muted">' + t('import.duplicated') + '</p>' +
              '<p class="mt-1 text-xl font-bold text-heading">' + p.duplicated + '</p></div>' +
              '<div class="rounded-xl border border-themed p-3"><p class="text-xs text-muted">' + t('import.invalid') + '</p>' +
              '<p class="mt-1 text-xl font-bold text-heading">' + p.invalid + '</p></div></div>' +
              '<div class="overflow-x-auto rounded-xl border border-themed"><table class="w-full min-w-[420px] text-left text-sm"><thead>' +
              '<tr class="border-b border-themed"><th class="px-4 py-2.5 font-medium text-muted">' + t('subscribers.name') + '</th>' +
              '<th class="px-4 py-2.5 font-medium text-muted">' + t('subscribers.email') + '</th>' +
              '<th class="px-4 py-2.5 font-medium text-muted">' + t('subscribers.tags') + '</th></tr></thead><tbody>' +
              rows
                .slice(0, 5)
                .map(
                  (row) =>
                    '<tr class="border-b border-themed last:border-0">' +
                    '<td class="px-4 py-2.5 text-body">' + esc(row.name || '—') + '</td>' +
                    '<td class="px-4 py-2.5"><span class="' + (NL.EMAIL_RE.test(row.email) ? 'text-body' : 'text-error-500') + '">' +
                    esc(row.email || '—') + '</span></td>' +
                    '<td class="px-4 py-2.5 text-muted">' + esc(row.tags.join(', ') || '—') + '</td></tr>'
                )
                .join('') +
              '</tbody></table></div>' +
              (rows.length > 5 ? '<p class="text-xs text-muted">' + t('import.andMore', { count: rows.length - 5 }) + '</p>' : '')) +
          '</div>';
        footer.innerHTML =
          '<button type="button" data-csv-close class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">' +
          t('common.cancel') + '</button>' +
          '<button type="button" data-csv-confirm ' + (p.valid === 0 ? 'disabled' : '') +
          ' class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600 disabled:opacity-40">' +
          t('import.confirm', { count: p.valid }) + '</button>';
      }
      bind();
    }

    function handleFile(file) {
      const reader = new FileReader();
      reader.onload = () => {
        const result = parseCsv(String(reader.result || ''), file.name);
        if (result.headers.length === 0) {
          notify(t('import.emptyFile'), 'error');
          return;
        }
        parsed = result;
        // Adivinha o mapeamento pelo nome da coluna.
        const guess = (patterns) => {
          const i = result.headers.findIndex((h) => patterns.test(h.toLowerCase()));
          return i >= 0 ? String(i) : NONE;
        };
        emailCol = guess(/e-?mail|correo/);
        nameCol = guess(/nome|name|nombre/);
        tagsCol = guess(/tag|etiqueta|grupo/);
        render();
      };
      reader.onerror = () => notify(t('import.readError'), 'error');
      reader.readAsText(file, 'utf-8');
    }

    function bind() {
      const fileInput = root.querySelector('[data-csv-file]');
      if (fileInput)
        fileInput.addEventListener('change', (e) => {
          const file = e.target.files && e.target.files[0];
          if (file) handleFile(file);
        });
      root.querySelectorAll('[data-csv-col]').forEach((sel) =>
        sel.addEventListener('change', () => {
          const key = sel.getAttribute('data-csv-col');
          if (key === 'email') emailCol = sel.value;
          else if (key === 'name') nameCol = sel.value;
          else tagsCol = sel.value;
          render();
        })
      );
      const resetBtn = root.querySelector('[data-csv-reset]');
      if (resetBtn)
        resetBtn.addEventListener('click', () => {
          reset();
          render();
        });
      root.querySelectorAll('[data-csv-close]').forEach((btn) =>
        btn.addEventListener('click', () => {
          closeModal(root);
          reset();
          render();
        })
      );
      const confirmBtn = root.querySelector('[data-csv-confirm]');
      if (confirmBtn)
        confirmBtn.addEventListener('click', () => {
          const summary = NL.importSubscribers(mapped());
          done = summary;
          notify(t('import.successToast', { count: summary.imported }), 'success');
          render();
          if (opts.onDone) opts.onDone(summary);
        });
    }

    render();
    return {
      open: () => {
        reset();
        render();
        openModal(root);
      },
    };
  }

  // ---- Gráficos: opções comuns do ApexCharts (mesma paleta do React) ----
  function chartCommon() {
    const dark = UIState.get().darkMode;
    const fg = dark ? '#98a2b3' : '#667085';
    const grid = dark ? '#1f2937' : '#e4e7ec';
    return {
      chart: { fontFamily: 'Outfit, sans-serif', foreColor: fg, toolbar: { show: false }, zoom: { enabled: false } },
      colors: ['#465fff', '#12b76a', '#f79009', '#f04438', '#0ba5ec'],
      grid: { borderColor: grid, strokeDashArray: 4 },
      tooltip: { theme: dark ? 'dark' : 'light' },
      legend: { labels: { colors: fg } },
      dataLabels: { enabled: false },
      stroke: { curve: 'smooth', width: 2 },
    };
  }

  /** Série de crescimento da lista — derivada das datas dos assinantes. */
  function growthChartOptions(points, mode, height) {
    const categories = points.map((p) => p.label);
    const common = chartCommon();
    if (mode === 'net') {
      return Object.assign({}, common, {
        chart: Object.assign({}, common.chart, { type: 'bar', height: height || 300, stacked: true }),
        colors: ['#12b76a', '#f04438'],
        series: [
          { name: t('reports.newSubs'), data: points.map((p) => p.novos) },
          { name: t('reports.canceledSubs'), data: points.map((p) => -p.cancelados) },
        ],
        xaxis: { categories: categories },
        yaxis: { labels: { formatter: (v) => String(Math.abs(Math.round(v))) } },
        plotOptions: { bar: { borderRadius: 4, columnWidth: '55%' } },
        tooltip: { theme: common.tooltip.theme, y: { formatter: (v) => String(Math.abs(Math.round(v))) } },
        legend: { labels: { colors: common.legend.labels.colors }, show: true, position: 'top', horizontalAlign: 'right' },
      });
    }
    return Object.assign({}, common, {
      chart: Object.assign({}, common.chart, { type: 'area', height: height || 300 }),
      series: [{ name: t('dashboard.chart.listSize'), data: points.map((p) => p.total) }],
      xaxis: { categories: categories },
      yaxis: { labels: { formatter: (v) => fmtCompact(Math.round(v)) } },
      fill: { type: 'gradient', gradient: { opacityFrom: 0.4, opacityTo: 0.05 } },
    });
  }

  // ============================================================
  // Chrome: navbar / rodapé públicos
  // ============================================================
  function renderPublicNavbar() {
    const dark = UIState.get().darkMode;
    const isAuth = Auth.isAuthenticated();
    const here = window.location.pathname.split('/').pop() || 'index.html';

    const LINKS = [
      { href: 'index.html', label: t('nav.home') },
      { href: 'edicoes.html', label: t('nav.archive') },
      { href: 'sobre.html', label: t('nav.about') },
    ];

    const linkCls = (active) =>
      'rounded-lg px-3 py-2 text-sm font-medium transition ' + (active ? 'text-brand-600 dark:text-brand-400' : 'text-body hover:text-heading');

    const links = LINKS.map((l) => '<a href="' + l.href + '" class="' + linkCls(here === l.href) + '">' + l.label + '</a>').join('');
    const mobileLinks = LINKS.map(
      (l) => '<a href="' + l.href + '" class="rounded-lg px-3 py-2.5 text-sm font-medium text-body hover:bg-gray-50 dark:hover:bg-gray-800">' + l.label + '</a>'
    ).join('');

    const account = isAuth
      ? '<a href="app.html" class="hidden h-10 items-center rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 sm:flex">' +
        t('nav.dashboard') + '</a>'
      : '<a href="login.html" class="hidden h-10 items-center rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 sm:flex dark:hover:bg-gray-800">' +
        t('nav.login') + '</a>' +
        '<a href="assinar.html" class="hidden h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 sm:flex">' +
        icon('mail', { size: 16 }) + t('nav.subscribe') + '</a>';

    return (
      '<div class="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">' +
      '<a href="index.html" class="flex min-w-0 items-center gap-2.5"><span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white shadow-theme-md">' +
      icon('send', { size: 18 }) + '</span><span class="truncate text-lg font-bold text-heading">' + t('brand') + '</span></a>' +
      '<nav class="ml-6 hidden items-center gap-1 lg:flex">' + links + '</nav>' +
      '<div class="ml-auto flex items-center gap-1 sm:gap-2">' +
      '<button type="button" data-action="toggle-dark" aria-label="' + t('common.theme') +
      '" class="flex h-10 w-10 items-center justify-center rounded-full border border-themed text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">' +
      icon(dark ? 'sun' : 'moon', { size: 18 }) + '</button>' +
      langDropdown('tx-lang') +
      account +
      '<button type="button" data-action="toggle-mobile-menu" class="flex h-10 w-10 items-center justify-center rounded-lg text-body lg:hidden" aria-label="Menu">' +
      icon('menu', { size: 22 }) + '</button>' +
      '</div></div>' +
      '<div id="tx-mobile-menu" class="surface-card border-t border-themed lg:hidden hidden"><nav class="flex flex-col gap-1 px-4 py-4 sm:px-6">' +
      mobileLinks +
      '<div class="mt-2 flex flex-col gap-2 border-t border-themed pt-3">' +
      (isAuth
        ? '<a href="app.html" class="flex h-11 items-center justify-center rounded-lg bg-brand-500 text-sm font-medium text-white">' + t('nav.dashboard') + '</a>'
        : '<a href="login.html" class="flex h-11 items-center justify-center rounded-lg border border-themed text-sm font-medium text-body">' + t('nav.login') + '</a>' +
          '<a href="assinar.html" class="flex h-11 items-center justify-center rounded-lg bg-brand-500 text-sm font-medium text-white">' + t('nav.subscribe') + '</a>') +
      '</div></nav></div>'
    );
  }

  function renderPublicFooter() {
    const year = new Date().getFullYear();
    const publication = NL.get().publication;
    const issues = Query.publishedCampaigns(NL.get().campaigns).length;
    const links = [
      { href: 'index.html', label: t('nav.home') },
      { href: 'edicoes.html', label: t('nav.archive') },
      { href: 'assinar.html', label: t('nav.subscribe') },
      { href: 'sobre.html', label: t('nav.about') },
      { href: 'login.html', label: t('nav.login') },
    ]
      .map((l) => '<a href="' + l.href + '" class="text-muted transition hover:text-brand-600">' + l.label + '</a>')
      .join('');

    const social = ['twitter', 'linkedin', 'at-sign']
      .map(
        (ic) =>
          '<a href="#" aria-label="' + ic + '" class="flex h-9 w-9 items-center justify-center rounded-full border border-themed text-muted transition hover:text-brand-500">' +
          icon(ic, { size: 16 }) + '</a>'
      )
      .join('');

    return (
      '<div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">' +
      '<div class="flex flex-col items-start justify-between gap-8 lg:flex-row">' +
      '<div class="max-w-sm min-w-0"><a href="index.html" class="flex items-center gap-2.5">' +
      '<span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white">' + icon('send', { size: 18 }) + '</span>' +
      '<span class="text-lg font-bold text-heading">' + t('brand') + '</span></a>' +
      '<p class="mt-4 text-sm text-muted">' + t('footer.tagline', { count: issues }) + '</p>' +
      '<p class="mt-3 text-xs text-muted">' + esc(publication.address) + '</p></div>' +
      '<div class="flex flex-wrap gap-x-10 gap-y-2 text-sm">' + links + '</div></div>' +
      '<div class="mt-10 flex flex-col items-center justify-between gap-4 border-t border-themed pt-6 sm:flex-row">' +
      '<p class="text-xs text-muted">© ' + year + ' ' + t('brand') + '. ' + t('footer.rights') + '</p>' +
      '<div class="flex items-center gap-3">' + social + '</div></div></div>'
    );
  }

  // ============================================================
  // Chrome: sidebar / topbar / rodapé da área logada
  // ============================================================
  const APP_SECTIONS = [
    {
      titleKey: 'appNav.publishSection',
      items: [
        { href: 'app.html', labelKey: 'appNav.dashboard', icon: 'dashboard' },
        { href: 'app-campanhas.html', labelKey: 'appNav.campaigns', icon: 'send' },
      ],
    },
    {
      titleKey: 'appNav.audienceSection',
      items: [
        { href: 'app-assinantes.html', labelKey: 'appNav.subscribers', icon: 'users' },
        { href: 'app-segmentos.html', labelKey: 'appNav.segments', icon: 'filter' },
        { href: 'app-automacoes.html', labelKey: 'appNav.automations', icon: 'repeat' },
      ],
    },
    { titleKey: 'appNav.analysisSection', items: [{ href: 'app-relatorios.html', labelKey: 'appNav.reports', icon: 'bar-chart' }] },
    { titleKey: 'appNav.settingsSection', items: [{ href: 'app-configuracoes.html', labelKey: 'appNav.settings', icon: 'settings' }] },
  ];

  function renderSidebar() {
    const collapsed = UIState.get().sidebarCollapsed;
    let here = window.location.pathname.split('/').pop() || 'app.html';
    if (here === 'app-editor.html') here = 'app-campanhas.html';
    const late = Query.lateCampaigns(NL.get().campaigns).length;
    const active = Query.activeSubscribers(NL.get().subscribers).length;

    const navCls = (isActive) =>
      'group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ' +
      (collapsed ? 'justify-center ' : '') +
      (isActive ? 'is-sidebar-active' : 'is-sidebar-inactive');

    const sections = APP_SECTIONS.map(
      (section) =>
        '<nav>' +
        (collapsed ? '' : '<h3 class="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider">' + t(section.titleKey) + '</h3>') +
        '<ul class="flex flex-col gap-1">' +
        section.items
          .map((item) => {
            const isActive = item.href === here;
            const count =
              !collapsed && item.href === 'app-campanhas.html' && late > 0
                ? '<span class="rounded-full bg-error-500 px-2 py-0.5 text-[11px] font-semibold text-white">' + late + '</span>'
                : '';
            return (
              '<li><a href="' + item.href + '" class="' + navCls(isActive) + '" ' + (collapsed ? 'title="' + t(item.labelKey) + '"' : '') + '>' +
              icon(item.icon, { size: 20 }) +
              (collapsed ? '' : '<span class="min-w-0 flex-1 truncate">' + t(item.labelKey) + '</span>' + count) +
              '</a></li>'
            );
          })
          .join('') +
        '</ul></nav>'
    ).join('');

    return (
      '<div class="flex items-center pt-7 pb-6 ' + (collapsed ? 'justify-center' : 'justify-between') + '">' +
      '<a href="app.html" class="flex min-w-0 items-center gap-2.5"><span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-500 text-white shadow-theme-sm">' +
      icon('send', { size: 18 }) + '</span>' +
      (collapsed ? '' : '<span data-brand-text class="truncate text-lg font-semibold">' + t('brand') + '</span>') + '</a>' +
      (collapsed
        ? ''
        : '<button type="button" data-action="toggle-sidebar" class="is-sidebar-inactive hidden h-8 w-8 items-center justify-center rounded-lg border border-themed lg:flex" title="' +
          t('appNav.collapse') + '">' + icon('chevron-right', { size: 14, className: 'rotate-180' }) + '</button>') +
      '</div>' +
      '<div class="no-scrollbar flex flex-col gap-5 overflow-y-auto pb-4">' + sections + '</div>' +
      '<div class="mt-auto space-y-3 border-t border-themed py-4">' +
      (collapsed
        ? ''
        : '<div class="rounded-xl bg-brand-50 p-4 dark:bg-brand-500/10"><p class="text-xs font-medium text-muted">' + t('appNav.listTitle') + '</p>' +
          '<p class="mt-0.5 text-sm font-semibold text-heading">' + t('appNav.listDesc', { count: active }) + '</p>' +
          '<a href="app-editor.html" class="mt-3 flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-brand-500 text-xs font-medium text-white transition hover:bg-brand-600">' +
          icon('plus', { size: 14 }) + t('campaigns.new') + '</a></div>') +
      '<button type="button" data-action="logout" class="' + navCls(false) + ' w-full" ' + (collapsed ? 'title="' + t('appNav.logout') + '"' : '') + '>' +
      icon('logout', { size: 20 }) + (collapsed ? '' : '<span>' + t('appNav.logout') + '</span>') + '</button>' +
      '</div>'
    );
  }

  const NOTIFICATIONS = [
    { id: 1, key: 'newSubscriber', name: 'Matheus Vergara', time: '18 min', read: false },
    { id: 2, key: 'campaignLate', name: 'O boletim de meio de mês', time: '3 h', read: false },
    { id: 3, key: 'unsubscribed', name: 'Ezequiel Roso', time: '1 d', read: true },
  ];

  function renderTopbar() {
    const dark = UIState.get().darkMode;
    const user = Auth.getUser();
    const notifs = NOTIFICATIONS.map(
      (n) =>
        '<li class="flex gap-3 px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-800">' +
        '<span class="mt-1 flex h-2 w-2 shrink-0 rounded-full ' + (n.read ? 'bg-gray-300' : 'bg-brand-500') + '"></span>' +
        '<div class="min-w-0 flex-1"><p class="text-sm font-medium text-heading">' + t('notifications.' + n.key, { name: n.name }) + '</p>' +
        '<p class="text-xs text-muted">' + t('common.timeAgo', { time: n.time }) + '</p></div></li>'
    ).join('');

    return (
      '<div class="flex flex-grow items-center justify-between gap-4 px-4 py-3 md:px-6 2xl:px-10">' +
      '<div class="flex items-center gap-3">' +
      '<button type="button" data-action="toggle-sidebar-responsive" class="flex h-10 w-10 items-center justify-center rounded-lg border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800" aria-label="Toggle sidebar">' +
      icon('menu', { size: 20 }) + '</button>' +
      '<a href="app-editor.html" class="hidden h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 sm:flex">' +
      icon('plus', { size: 18 }) + t('campaigns.new') + '</a></div>' +
      '<div class="flex items-center gap-2">' +
      '<a href="app-assinantes.html" class="hidden h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm text-muted transition hover:bg-gray-50 md:flex dark:hover:bg-gray-800">' +
      icon('search', { size: 16 }) + t('subscribers.search') + '</a>' +
      langDropdown('tx-app-lang') +
      '<button type="button" data-action="toggle-dark" class="flex h-10 w-10 items-center justify-center rounded-full border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800" aria-label="Toggle dark mode">' +
      icon(dark ? 'sun' : 'moon', { size: 18 }) + '</button>' +
      '<div class="relative" id="tx-notif"><button type="button" data-action="toggle-menu" data-menu="#tx-notif-menu" class="relative flex h-10 w-10 items-center justify-center rounded-full border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800" aria-label="Notifications">' +
      icon('bell', { size: 18 }) +
      '<span class="absolute top-1.5 right-1.5 flex h-2 w-2"><span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-error-400 opacity-75"></span><span class="relative inline-flex h-2 w-2 rounded-full bg-error-500"></span></span></button>' +
      '<div id="tx-notif-menu" class="surface-card absolute right-0 mt-3 w-80 max-w-[calc(100vw-2rem)] rounded-xl border shadow-theme-lg hidden z-50">' +
      '<div class="flex items-center justify-between border-b border-themed px-4 py-3"><p class="text-sm font-semibold text-heading">' + t('appNav.notifications') + '</p></div>' +
      '<ul class="max-h-72 divide-y divide-[color:var(--tx-border)] overflow-y-auto">' + notifs + '</ul></div></div>' +
      '<div class="relative" id="tx-profile"><button type="button" data-action="toggle-menu" data-menu="#tx-profile-menu" class="ml-1 flex items-center gap-3">' +
      '<span class="hidden text-right lg:block"><span class="block text-sm font-medium text-heading">' + esc((user && user.name) || t('common.guest')) + '</span>' +
      '<span class="block text-xs text-muted">' + esc((user && user.role) || '—') + '</span></span>' +
      '<span class="flex h-10 w-10 items-center justify-center rounded-full bg-brand-500 font-semibold text-white">' + esc(initials(user && user.name)) + '</span>' +
      icon('chevron-down', { size: 16, className: 'text-muted' }) + '</button>' +
      '<div id="tx-profile-menu" class="surface-card absolute right-0 mt-3 w-56 rounded-xl border shadow-theme-lg hidden z-50">' +
      '<div class="border-b border-themed px-4 py-3"><p class="text-sm font-medium text-heading">' + esc((user && user.name) || t('common.guest')) + '</p>' +
      '<p class="truncate text-xs text-muted">' + esc((user && user.email) || '') + '</p></div>' +
      '<ul class="py-1"><li><a href="app-configuracoes.html" class="flex items-center gap-2 px-4 py-2 text-sm text-body hover:bg-gray-50 dark:hover:bg-gray-800">' +
      icon('settings', { size: 16 }) + ' ' + t('appNav.settings') + '</a></li>' +
      '<li><a href="index.html" class="flex items-center gap-2 px-4 py-2 text-sm text-body hover:bg-gray-50 dark:hover:bg-gray-800">' +
      icon('globe', { size: 16 }) + ' ' + t('appNav.viewSite') + '</a></li></ul>' +
      '<div class="border-t border-themed py-1"><button type="button" data-action="logout" class="flex w-full items-center gap-2 px-4 py-2 text-sm text-error-600 hover:bg-error-50 dark:hover:bg-error-500/10">' +
      icon('logout', { size: 16 }) + ' ' + t('appNav.logout') + '</button></div></div></div>' +
      '</div></div>'
    );
  }

  function renderAppFooter() {
    const year = new Date().getFullYear();
    return (
      '<div class="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">' +
      '<p class="text-xs text-muted">© ' + year + ' ' + t('brand') + '. ' + t('footer.rights') + '</p>' +
      '<div class="flex items-center gap-4 text-xs text-muted"><a href="#" class="hover:text-brand-500">' + t('footer.docs') + '</a>' +
      '<a href="#" class="hover:text-brand-500">' + t('footer.deliverability') + '</a>' +
      '<a href="#" class="hover:text-brand-500">' + t('footer.privacy') + '</a></div></div>'
    );
  }

  // ============================================================
  // Banner de cookies + toasts
  // ============================================================
  function renderCookieBanner() {
    const ui = UIState.get();
    if (!ui.showCookieBanner) return '';
    return (
      '<div class="fixed inset-x-0 bottom-0 z-[60] p-4"><div class="surface-card mx-auto flex max-w-3xl flex-col gap-4 rounded-2xl border p-5 shadow-theme-xl sm:flex-row sm:items-center">' +
      '<span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">' +
      icon('cookie', { size: 22 }) + '</span>' +
      '<div class="flex-1"><p class="text-sm font-semibold text-heading">' + t('cookie.title') + '</p>' +
      '<p class="mt-0.5 text-xs text-muted">' + t('cookie.desc') +
      ' <a href="#" class="font-medium text-brand-500 hover:text-brand-600">' + t('cookie.policy') + '</a></p></div>' +
      '<div class="flex shrink-0 items-center gap-2">' +
      '<button type="button" data-action="decline-cookies" class="focus-ring rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">' +
      t('cookie.decline') + '</button>' +
      '<button type="button" data-action="accept-cookies" class="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600">' +
      t('cookie.accept') + '</button>' +
      '</div></div></div>'
    );
  }
  function updateCookieBanner() {
    const el = document.getElementById('tx-cookie');
    if (el) el.innerHTML = renderCookieBanner();
  }

  const TOAST_STYLES = {
    success: { border: 'border-success-200 dark:border-success-500/30', icon: 'check', color: 'text-success-500' },
    error: { border: 'border-error-200 dark:border-error-500/30', icon: 'x', color: 'text-error-500' },
    warning: { border: 'border-warning-200 dark:border-warning-500/30', icon: 'bell', color: 'text-warning-500' },
    info: { border: 'border-blue-light-200 dark:border-blue-light-500/30', icon: 'bell', color: 'text-blue-light-500' },
  };
  function notify(message, type, duration) {
    type = type || 'info';
    duration = duration || 4000;
    const s = TOAST_STYLES[type] || TOAST_STYLES.info;
    const stack = document.getElementById('tx-toast-stack');
    if (!stack) {
      console.log('[notify]', message);
      return;
    }
    const el = document.createElement('div');
    el.className =
      'pointer-events-auto flex w-80 max-w-[calc(100vw-2rem)] items-start gap-3 rounded-lg border bg-white p-4 shadow-theme-md dark:bg-gray-dark ' + s.border;
    el.innerHTML =
      '<span class="' + s.color + '">' + icon(s.icon, { size: 20 }) + '</span>' +
      '<div class="min-w-0 flex-1"><p class="text-sm font-medium text-heading">' + esc(message) + '</p></div>' +
      '<button type="button" class="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">' + icon('x', { size: 16 }) + '</button>';
    el.querySelector('button').addEventListener('click', () => el.remove());
    stack.appendChild(el);
    setTimeout(() => el.remove(), duration);
  }

  // ============================================================
  // Atualização do DOM
  // ============================================================
  function updateNavbar() {
    const el = document.getElementById('tx-navbar');
    if (el) el.innerHTML = renderPublicNavbar();
  }
  function updateFooter() {
    const el = document.getElementById('tx-footer');
    if (el) el.innerHTML = renderPublicFooter();
  }
  function updateSidebar() {
    const el = document.getElementById('tx-sidebar');
    if (!el) return;
    el.style.width = UIState.get().sidebarCollapsed ? '90px' : '280px';
    el.innerHTML = renderSidebar();
  }
  function updateTopbar() {
    const el = document.getElementById('tx-topbar');
    if (el) el.innerHTML = renderTopbar();
  }
  function updateAppFooter() {
    const el = document.getElementById('tx-app-footer');
    if (el) el.innerHTML = renderAppFooter();
  }
  function updateSidebarMobile() {
    const el = document.getElementById('tx-sidebar');
    const overlay = document.getElementById('tx-sidebar-overlay');
    if (!el) return;
    const open = UIState.get().sidebarMobileOpen;
    el.classList.toggle('translate-x-0', open);
    el.classList.toggle('-translate-x-full', !open);
    if (overlay) overlay.classList.toggle('hidden', !open);
  }

  // Navbar pública: fundo sólido só depois de rolar (espelha o React).
  function bindNavbarScroll() {
    const header = document.getElementById('tx-navbar');
    if (!header) return;
    const onScroll = () => {
      const scrolled = window.scrollY > 8;
      header.classList.toggle('surface-header', scrolled);
      header.classList.toggle('border-themed', scrolled);
      header.classList.toggle('backdrop-blur', scrolled);
      header.classList.toggle('border-transparent', !scrolled);
      header.classList.toggle('bg-transparent', !scrolled);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // ============================================================
  // Delegação de eventos
  // ============================================================
  function closeAllMenus(except) {
    document.querySelectorAll('[id$="-menu"]').forEach((m) => {
      if (m !== except && m.id !== 'tx-mobile-menu') m.classList.add('hidden');
    });
  }

  function handleClick(e) {
    const trigger = e.target.closest('[data-action], [data-tab], [data-page], [data-modal-close], [data-drawer-close]');

    if (
      !trigger ||
      ((trigger.getAttribute('data-action') || '').indexOf('toggle-menu') === -1 &&
        trigger.getAttribute('data-action') !== 'toggle-lang')
    ) {
      closeAllMenus();
    }
    if (!trigger) return;

    if (trigger.hasAttribute('data-tab')) {
      const wrap = trigger.closest('[role="tablist"]');
      if (typeof global.onTabChange === 'function') global.onTabChange(Number(trigger.getAttribute('data-tab')), wrap);
      return;
    }
    if (trigger.hasAttribute('data-page')) {
      if (typeof global.onPageChange === 'function') global.onPageChange(Number(trigger.getAttribute('data-page')));
      return;
    }
    if (trigger.hasAttribute('data-modal-close')) {
      closeModal(trigger.closest('[data-modal]'));
      return;
    }
    if (trigger.hasAttribute('data-drawer-close')) {
      closeDrawer(trigger.closest('[data-drawer]'));
      return;
    }

    const action = trigger.getAttribute('data-action');
    switch (action) {
      case 'toggle-dark':
        UIState.toggleDarkMode();
        if (SHELL === 'public') {
          updateNavbar();
          bindNavbarScroll();
        } else if (SHELL === 'app') updateTopbar();
        if (typeof global.onThemeChange === 'function') setTimeout(global.onThemeChange, 50);
        return;
      case 'toggle-lang':
      case 'toggle-menu': {
        e.stopPropagation();
        const sel = trigger.getAttribute('data-menu');
        const menu = sel && document.querySelector(sel);
        closeAllMenus(menu);
        if (menu) menu.classList.toggle('hidden');
        return;
      }
      case 'set-lang':
        e.stopPropagation();
        closeAllMenus();
        if (global.I18n) global.I18n.setLang(trigger.getAttribute('data-lang'));
        return;
      case 'toggle-mobile-menu': {
        const menu = document.getElementById('tx-mobile-menu');
        if (menu) menu.classList.toggle('hidden');
        return;
      }
      case 'toggle-sidebar':
        UIState.toggleSidebar();
        updateSidebar();
        return;
      case 'toggle-sidebar-responsive':
        if (window.innerWidth < 1024) UIState.toggleSidebarMobile();
        else {
          UIState.toggleSidebar();
          updateSidebar();
        }
        return;
      case 'close-sidebar-mobile':
        UIState.toggleSidebarMobile(false);
        return;
      case 'logout':
        Auth.logout();
        window.location.href = 'login.html';
        return;
      case 'accept-cookies':
        UIState.acceptCookies();
        updateCookieBanner();
        return;
      case 'decline-cookies':
        UIState.declineCookies();
        updateCookieBanner();
        return;
      case 'open-cookie-banner':
        UIState.openCookieBanner();
        updateCookieBanner();
        return;
      case 'set-preview':
        UIState.setPreviewDevice(trigger.getAttribute('data-device'));
        if (typeof global.renderPage === 'function') global.renderPage();
        return;
    }

    // Ações específicas da página.
    if (typeof global.onAction === 'function') global.onAction(action, trigger, e);
  }

  // ============================================================
  // Init
  // ============================================================
  function buildPublicShell(inner) {
    return (
      '<div class="flex min-h-screen flex-col overflow-x-hidden" style="background-color:var(--tx-body-bg)">' +
      '<header id="tx-navbar" class="sticky top-0 z-40 border-b transition-colors"></header>' +
      '<main id="tx-main" class="flex-1">' + inner + '</main>' +
      '<footer id="tx-footer" class="border-t border-themed surface-card"></footer>' +
      '<div id="tx-cookie"></div>' +
      '<div id="tx-toast-stack" class="pointer-events-none fixed top-4 right-4 z-[100] flex flex-col gap-2"></div>' +
      '</div>'
    );
  }

  function buildAppShell(inner) {
    return (
      '<div class="flex h-screen overflow-hidden" style="background-color:var(--tx-body-bg)">' +
      '<aside id="tx-sidebar" class="surface-sidebar fixed left-0 top-0 z-50 flex h-screen flex-col overflow-y-hidden border-r px-4 transition-transform duration-300 -translate-x-full lg:static lg:translate-x-0" style="width:280px"></aside>' +
      '<div id="tx-sidebar-overlay" class="fixed inset-0 z-40 bg-gray-900/50 lg:hidden hidden" data-action="close-sidebar-mobile"></div>' +
      '<div class="relative flex flex-1 flex-col overflow-x-hidden overflow-y-auto">' +
      '<header id="tx-topbar" class="surface-header sticky top-0 z-30 flex w-full border-b"></header>' +
      '<main class="flex-1"><div class="mx-auto max-w-screen-2xl p-4 md:p-6 2xl:p-10">' + inner + '</div></main>' +
      '<footer id="tx-app-footer" class="surface-header border-t px-4 py-4 md:px-6 2xl:px-10"></footer>' +
      '</div>' +
      '<div id="tx-cookie"></div>' +
      '<div id="tx-toast-stack" class="pointer-events-none fixed top-4 right-4 z-[100] flex flex-col gap-2"></div>' +
      '</div>'
    );
  }

  function buildBlankShell(inner) {
    return inner + '<div id="tx-toast-stack" class="pointer-events-none fixed top-4 right-4 z-[100] flex flex-col gap-2"></div>';
  }

  function init() {
    const app = document.getElementById('app');
    if (!app) return;

    if (SHELL === 'app' || document.body.getAttribute('data-guard') === 'true') {
      if (!Auth.requireAuth()) return;
    }

    const inner = app.innerHTML;
    if (SHELL === 'app') app.outerHTML = buildAppShell(inner);
    else if (SHELL === 'blank') app.outerHTML = buildBlankShell(inner);
    else app.outerHTML = buildPublicShell(inner);

    global.UIToast = notify;
    global.notify = notify;

    const renderChrome = () => {
      if (SHELL === 'public') {
        updateNavbar();
        bindNavbarScroll();
        updateFooter();
        updateCookieBanner();
      } else if (SHELL === 'app') {
        updateSidebar();
        updateTopbar();
        updateAppFooter();
        updateSidebarMobile();
        updateCookieBanner();
      }
    };
    renderChrome();

    document.addEventListener('i18n:changed', () => {
      renderChrome();
      if (typeof global.renderPage === 'function') global.renderPage();
    });

    UIState.subscribe(() => {
      if (SHELL === 'app') updateSidebarMobile();
    });

    // O contador de campanhas atrasadas na sidebar acompanha o store.
    if (SHELL === 'app' && global.NL) {
      global.NL.subscribe(() => updateSidebar());
    }

    document.addEventListener('click', handleClick);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllMenus();
        document.querySelectorAll('[data-modal]:not(.hidden)').forEach((m) => m.classList.add('hidden'));
        document.querySelectorAll('[data-drawer]:not(.pointer-events-none)').forEach((d) => closeDrawer(d));
        if (UIState.get().sidebarMobileOpen) UIState.toggleSidebarMobile(false);
      }
    });

    // O banner de cookies aparece na primeira visita (sem escolha registrada).
    if (SHELL !== 'blank' && !UIState.get().cookiesAccepted) {
      setTimeout(() => {
        UIState.openCookieBanner();
        updateCookieBanner();
      }, 800);
    }

    if (global.I18n) global.I18n.whenReady(() => typeof global.renderPage === 'function' && global.renderPage());
    else if (typeof global.renderPage === 'function') global.renderPage();
  }

  // Helpers expostos para as páginas.
  global.UI = {
    t,
    tArr,
    lang,
    esc,
    fmt,
    fmtCompact,
    fmtNumber,
    fmtDate,
    fmtDateTime,
    fmtTime,
    fmtRate,
    icon,
    toHref,
    refocus,
    notify,
    avatar,
    initials,
    badge,
    campaignPill,
    subStatusPill,
    planPill,
    sourcePill,
    rateCell,
    kpiCard,
    emptyState,
    breadcrumb,
    pageHeader,
    switchToggle,
    filterBar,
    filterSelect,
    pagination,
    tabBar,
    modal,
    openModal,
    closeModal,
    drawer,
    openDrawer,
    closeDrawer,
    authShell,
    campaignBody,
    issueCard,
    campaignRow,
    abTestCompare,
    automationFlow,
    devicePreview,
    mountSubscribeBox,
    mountSegmentBuilder,
    defaultCondition,
    mountBlockEditor,
    mountImportCsv,
    chartCommon,
    growthChartOptions,
  };
  global.Layout = { init, updateNavbar, updateFooter, updateSidebar, updateTopbar, updateCookieBanner };

  if (document.getElementById('app')) init();
  else document.addEventListener('DOMContentLoaded', init);
})(window);
