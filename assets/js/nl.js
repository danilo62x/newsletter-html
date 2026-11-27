/* ===== Store da newsletter — porta o useNewsletterStore e o useEditorStore =====
   NL        -> campanhas, assinantes, segmentos, automações e publicação.
                Chave "nl-data". CRUD, agendar/enviar, assinar, importar CSV,
                cancelar inscrição e aplicar tag em lote.
   NLEditor  -> rascunho da campanha aberta. Chave "nl-editor".
   Os dois expõem subscribe(cb) para as páginas re-renderizarem a cada mutação. */
(function (global) {
  const STORAGE_KEY = 'nl-data';
  const EDITOR_KEY = 'nl-editor';

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  const nextId = (rows) => (rows.length ? Math.max.apply(null, rows.map((r) => r.id)) + 1 : 1);

  function seed() {
    return {
      campaigns: Data.CAMPAIGNS.map((c) => Object.assign({}, c, {
        blocks: c.blocks.map((b) => Object.assign({}, b)),
        tags: c.tags.slice(),
      })),
      subscribers: Data.SUBSCRIBERS.map((s) => Object.assign({}, s, { tags: s.tags.slice() })),
      segments: Data.SEGMENTS.map((s) => Object.assign({}, s, {
        conditions: s.conditions.map((c) => Object.assign({}, c)),
      })),
      automations: Data.AUTOMATIONS.map((a) => Object.assign({}, a, {
        steps: a.steps.map((st) => Object.assign({}, st)),
      })),
      publication: Object.assign({}, Data.PUBLICATION),
    };
  }

  let state = seed();
  const listeners = new Set();

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        state = {
          campaigns: p.campaigns || state.campaigns,
          subscribers: p.subscribers || state.subscribers,
          segments: p.segments || state.segments,
          automations: p.automations || state.automations,
          publication: p.publication || state.publication,
        };
      }
    } catch (_) {}
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function emit() {
    persist();
    listeners.forEach((cb) => cb(state));
  }

  function get() {
    return state;
  }

  function subscribe(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  /** Slug único dentro da lista de campanhas. */
  function uniqueSlug(list, base, ignoreId) {
    const root = Query.slugify(base) || 'edicao';
    let slug = root;
    let i = 2;
    while (list.some((c) => c.slug === slug && c.id !== ignoreId)) {
      slug = root + '-' + i++;
    }
    return slug;
  }

  // ---- Campanhas ----------------------------------------------------------

  function addCampaign(data) {
    const campaign = Object.assign({}, data, {
      id: nextId(state.campaigns),
      slug: uniqueSlug(state.campaigns, data.title),
      sentAt: null,
      sent: 0,
      opened: 0,
      clicked: 0,
      unsubscribed: 0,
      bounced: 0,
    });
    state.campaigns = state.campaigns.concat([campaign]);
    emit();
    return campaign;
  }

  function updateCampaign(id, patch) {
    state.campaigns = state.campaigns.map((c) => {
      if (c.id !== id) return c;
      const next = Object.assign({}, c, patch);
      if (patch.title && patch.title !== c.title) {
        next.slug = uniqueSlug(state.campaigns, patch.title, id);
      }
      return next;
    });
    emit();
  }

  function removeCampaign(id) {
    state.campaigns = state.campaigns.filter((c) => c.id !== id);
    emit();
  }

  function duplicateCampaign(id) {
    const source = state.campaigns.find((c) => c.id === id);
    if (!source) return undefined;
    const copy = Object.assign({}, source, {
      id: nextId(state.campaigns),
      slug: uniqueSlug(state.campaigns, source.title + ' copia'),
      title: source.title + ' (cópia)',
      status: 'rascunho',
      scheduledAt: null,
      sentAt: null,
      sent: 0,
      opened: 0,
      clicked: 0,
      unsubscribed: 0,
      bounced: 0,
      blocks: source.blocks.map((b) => Object.assign({}, b)),
      tags: source.tags.slice(),
    });
    state.campaigns = state.campaigns.concat([copy]);
    emit();
    return copy;
  }

  /** Agenda a campanha para a data informada. */
  function scheduleCampaign(id, at) {
    state.campaigns = state.campaigns.map((c) =>
      c.id === id ? Object.assign({}, c, { status: 'agendada', scheduledAt: at }) : c
    );
    emit();
  }

  /** Volta a campanha agendada para rascunho. */
  function unscheduleCampaign(id) {
    state.campaigns = state.campaigns.map((c) =>
      c.id === id ? Object.assign({}, c, { status: 'rascunho', scheduledAt: null }) : c
    );
    emit();
  }

  /** Envia agora: grava os números absolutos; as taxas continuam derivadas. */
  function sendCampaign(id) {
    const campaign = state.campaigns.find((c) => c.id === id);
    if (!campaign) return 0;
    const total = Query.recipientsOf(campaign, state.segments, state.subscribers).length;
    state.campaigns = state.campaigns.map((c) =>
      c.id === id
        ? Object.assign({}, c, {
            status: 'enviada',
            sentAt: new Date().toISOString(),
            scheduledAt: null,
            sent: total,
            // Acabou de sair: ninguém abriu ainda. As taxas continuam
            // sendo calculadas a partir destes números.
            opened: 0,
            clicked: 0,
            unsubscribed: 0,
            bounced: 0,
          })
        : c
    );
    emit();
    return total;
  }

  // ---- Assinantes ---------------------------------------------------------

  function addSubscriber(data) {
    const email = (data.email || '').trim().toLowerCase();
    if (!EMAIL_RE.test(email)) return 'invalido';
    if (state.subscribers.some((s) => s.email.toLowerCase() === email)) return 'duplicado';
    const raw = (data.name || email.split('@')[0]).trim();
    const name = raw
      .split(/[\s._-]+/)
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
    const subscriber = {
      id: nextId(state.subscribers),
      name: name || email,
      email,
      avatar: Data.nlImage('assinante-' + email, 120, 120),
      status: 'ativo',
      plan: data.plan || 'gratis',
      tags: data.tags || [],
      source: data.source || 'site',
      joinedAt: new Date().toISOString(),
      canceledAt: null,
      opens: 0,
      clicks: 0,
      lastOpenAt: null,
    };
    state.subscribers = state.subscribers.concat([subscriber]);
    emit();
    return 'ok';
  }

  /** Caixa de assinatura pública: valida, grava e avisa quando já está na lista. */
  function subscribeEmail(email, name, plan) {
    return addSubscriber({
      name: name != null ? name : String(email || '').split('@')[0],
      email: email,
      plan: plan || 'gratis',
      source: 'site',
    });
  }

  function importSubscribers(rows) {
    const summary = { imported: 0, duplicated: 0, invalid: 0 };
    rows.forEach((row) => {
      const result = addSubscriber({
        name: row.name,
        email: row.email,
        tags: row.tags,
        source: 'importado',
      });
      if (result === 'ok') summary.imported++;
      else if (result === 'duplicado') summary.duplicated++;
      else summary.invalid++;
    });
    return summary;
  }

  function updateSubscriber(id, patch) {
    state.subscribers = state.subscribers.map((s) => (s.id === id ? Object.assign({}, s, patch) : s));
    emit();
  }

  function setSubscriberStatus(id, status) {
    state.subscribers = state.subscribers.map((s) =>
      s.id === id
        ? Object.assign({}, s, {
            status,
            canceledAt: status === 'cancelado' ? new Date().toISOString() : null,
          })
        : s
    );
    emit();
  }

  function removeSubscriber(id) {
    state.subscribers = state.subscribers.filter((s) => s.id !== id);
    emit();
  }

  /** Aplica uma tag em vários assinantes de uma vez. */
  function tagSubscribers(ids, tag) {
    const clean = (tag || '').trim();
    if (!clean) return 0;
    let changed = 0;
    state.subscribers = state.subscribers.map((s) => {
      if (ids.indexOf(s.id) === -1 || s.tags.indexOf(clean) !== -1) return s;
      changed++;
      return Object.assign({}, s, { tags: s.tags.concat([clean]) });
    });
    emit();
    return changed;
  }

  // ---- Segmentos ----------------------------------------------------------

  function addSegment(data) {
    const segment = Object.assign({}, data, { id: nextId(state.segments) });
    state.segments = state.segments.concat([segment]);
    emit();
    return segment;
  }

  function updateSegment(id, patch) {
    state.segments = state.segments.map((s) => (s.id === id ? Object.assign({}, s, patch) : s));
    emit();
  }

  function removeSegment(id) {
    state.segments = state.segments.filter((s) => s.id !== id);
    state.campaigns = state.campaigns.map((c) => (c.segmentId === id ? Object.assign({}, c, { segmentId: null }) : c));
    emit();
  }

  // ---- Automações ---------------------------------------------------------

  function toggleAutomation(id) {
    state.automations = state.automations.map((a) => (a.id === id ? Object.assign({}, a, { active: !a.active }) : a));
    emit();
  }

  function updateAutomation(id, patch) {
    state.automations = state.automations.map((a) => (a.id === id ? Object.assign({}, a, patch) : a));
    emit();
  }

  function removeAutomation(id) {
    state.automations = state.automations.filter((a) => a.id !== id);
    emit();
  }

  function updatePublication(patch) {
    state.publication = Object.assign({}, state.publication, patch);
    emit();
  }

  function reset() {
    state = seed();
    emit();
  }

  load();

  global.NL = {
    EMAIL_RE,
    get,
    subscribe,
    addCampaign,
    updateCampaign,
    removeCampaign,
    duplicateCampaign,
    scheduleCampaign,
    unscheduleCampaign,
    sendCampaign,
    subscribeEmail,
    addSubscriber,
    importSubscribers,
    updateSubscriber,
    setSubscriberStatus,
    removeSubscriber,
    tagSubscribers,
    addSegment,
    updateSegment,
    removeSegment,
    toggleAutomation,
    updateAutomation,
    removeAutomation,
    updatePublication,
    reset,
  };

  // ==========================================================================
  // Editor — rascunho da campanha aberta. Porta o useEditorStore. "nl-editor".
  // ==========================================================================

  /** `datetime-local` a partir de um ISO (ou de agora, quando não houver). */
  function toLocalInput(iso) {
    const d = iso ? new Date(iso) : new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return (
      d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes())
    );
  }

  /** ISO a partir do valor de um `datetime-local`. */
  function fromLocalInput(value) {
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? new Date().toISOString() : d.toISOString();
  }

  const EMPTY = {
    id: null,
    title: '',
    slug: '',
    subject: '',
    preheader: '',
    subjectB: '',
    abEnabled: false,
    blocks: [{ type: 'paragraph', text: '' }],
    segmentId: null,
    series: null,
    tags: [],
    status: 'rascunho',
    scheduleMode: 'agendar',
    scheduledAt: toLocalInput(),
    recurrence: 'semanal',
  };

  /** Bloco vazio do tipo pedido, já com os campos que aquele tipo usa. */
  function emptyBlock(type) {
    if (type === 'list') return { type: type, items: [''] };
    if (type === 'image') return { type: type, seed: 'edicao-nova', text: '' };
    if (type === 'link') return { type: type, label: '', href: 'https://', text: '' };
    if (type === 'button') return { type: type, label: '', href: '/assinar' };
    if (type === 'divider') return { type: type };
    return { type: type, text: '' };
  }

  function blankDraft() {
    return Object.assign({}, EMPTY, {
      blocks: [{ type: 'paragraph', text: '' }],
      tags: [],
      scheduledAt: toLocalInput(),
    });
  }

  let editorState = { draft: blankDraft(), dirty: false };
  const editorListeners = new Set();

  function editorLoad() {
    try {
      const raw = localStorage.getItem(EDITOR_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        if (p && p.draft) editorState = { draft: Object.assign({}, EMPTY, p.draft), dirty: !!p.dirty };
      }
    } catch (_) {}
  }

  function editorEmit() {
    try {
      localStorage.setItem(EDITOR_KEY, JSON.stringify(editorState));
    } catch (_) {}
    editorListeners.forEach((cb) => cb(editorState));
  }

  function editorGet() {
    return editorState.draft;
  }
  function editorDirty() {
    return editorState.dirty;
  }
  function editorSubscribe(cb) {
    editorListeners.add(cb);
    return () => editorListeners.delete(cb);
  }

  function loadFrom(campaign) {
    editorState = {
      draft: {
        id: campaign.id,
        title: campaign.title,
        slug: campaign.slug,
        subject: campaign.subject,
        preheader: campaign.preheader,
        subjectB: campaign.subjectB != null ? campaign.subjectB : '',
        abEnabled: campaign.subjectB !== null,
        blocks: campaign.blocks.map((b) => Object.assign({}, b)),
        segmentId: campaign.segmentId,
        series: campaign.series,
        tags: campaign.tags.slice(),
        status: campaign.status,
        scheduleMode: campaign.status === 'agendada' ? 'agendar' : 'agora',
        scheduledAt: toLocalInput(campaign.scheduledAt),
        recurrence: 'semanal',
      },
      dirty: false,
    };
    editorEmit();
  }

  function startNew() {
    editorState = { draft: blankDraft(), dirty: false };
    editorEmit();
  }

  function patchDraft(patch) {
    editorState = { draft: Object.assign({}, editorState.draft, patch), dirty: true };
    editorEmit();
  }

  function setBlock(index, block) {
    const blocks = editorState.draft.blocks.map((b, i) => (i === index ? block : b));
    editorState = { draft: Object.assign({}, editorState.draft, { blocks }), dirty: true };
    editorEmit();
  }

  function addBlock(block, at) {
    const blocks = editorState.draft.blocks.slice();
    blocks.splice(at === undefined ? blocks.length : at, 0, block);
    editorState = { draft: Object.assign({}, editorState.draft, { blocks }), dirty: true };
    editorEmit();
  }

  function removeBlockAt(index) {
    const blocks = editorState.draft.blocks.filter((_, i) => i !== index);
    editorState = {
      draft: Object.assign({}, editorState.draft, {
        blocks: blocks.length ? blocks : [{ type: 'paragraph', text: '' }],
      }),
      dirty: true,
    };
    editorEmit();
  }

  function moveBlock(index, direction) {
    const blocks = editorState.draft.blocks.slice();
    const target = index + direction;
    if (target < 0 || target >= blocks.length) return;
    const tmp = blocks[index];
    blocks[index] = blocks[target];
    blocks[target] = tmp;
    editorState = { draft: Object.assign({}, editorState.draft, { blocks }), dirty: true };
    editorEmit();
  }

  function toggleAb(enabled) {
    editorState = {
      draft: Object.assign({}, editorState.draft, {
        abEnabled: enabled,
        subjectB: enabled ? editorState.draft.subjectB : '',
      }),
      dirty: true,
    };
    editorEmit();
  }

  function markClean() {
    editorState = { draft: editorState.draft, dirty: false };
    editorEmit();
  }

  function editorReset() {
    editorState = { draft: blankDraft(), dirty: false };
    editorEmit();
  }

  editorLoad();

  global.NLEditor = {
    toLocalInput,
    fromLocalInput,
    emptyBlock,
    get: editorGet,
    isDirty: editorDirty,
    subscribe: editorSubscribe,
    loadFrom,
    startNew,
    patch: patchDraft,
    setBlock,
    addBlock,
    removeBlock: removeBlockAt,
    moveBlock,
    toggleAb,
    markClean,
    reset: editorReset,
  };
})(window);
