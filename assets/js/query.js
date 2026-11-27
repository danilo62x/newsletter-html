/* ===== Query helpers — porta o React src/data/query.ts =====
   Lookups, taxas derivadas (nunca gravadas), listas de campanhas, corpo em
   blocos, assinantes, segmentos com contagem de verdade, relatórios (cliques
   por link, melhores horários, teste A/B), automações, histórico e busca.
   Regra da casa: nenhuma porcentagem mora em data.js — tudo sai daqui. */
(function (global) {
  // ---- Lookups ------------------------------------------------------------

  function campaignById(list, id) {
    return list.find((c) => c.id === id)
  }

  function campaignBySlug(list, slug) {
    return list.find((c) => c.slug === slug)
  }

  function subscriberById(list, id) {
    return list.find((s) => s.id === id)
  }

  function segmentById(list, id) {
    if (id === null || id === undefined) return undefined
    return list.find((s) => s.id === id)
  }

  function automationById(list, id) {
    return list.find((a) => a.id === id)
  }

  /** Slug simples, usado no editor e nos endereços das edições. */
  function slugify(value) {
    return value
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
  }

  // ---- Taxas: sempre derivadas, nunca gravadas ----------------------------

  /** Divisão segura: `null` quando não há denominador (rascunho, por exemplo). */
  function ratio(part, total) {
    if (!total || total <= 0) return null
    return part / total
  }

  /**
   * Todas as taxas de uma campanha.
   * Campanha que ainda não foi enviada não tem taxa — devolve `null` em tudo,
   * e a interface mostra "—" em vez de 0%.
   */
  function rates(c) {
    if (c.status !== 'enviada' || c.sent <= 0) {
      return { openRate: null, clickRate: null, ctor: null, unsubRate: null, bounceRate: null }
    }
    return {
      openRate: ratio(c.opened, c.sent),
      clickRate: ratio(c.clicked, c.sent),
      ctor: ratio(c.clicked, c.opened),
      unsubRate: ratio(c.unsubscribed, c.sent),
      bounceRate: ratio(c.bounced, c.sent),
    }
  }

  /** Formata uma taxa como porcentagem; `null` vira o travessão. */
  function formatRate(value, lang, digits) {
    if (value === null || value === undefined) return '—'
    lang = lang || 'pt-BR'
    digits = digits === undefined ? 1 : digits
    return new Intl.NumberFormat(lang === 'pt-BR' ? 'pt-BR' : lang === 'es' ? 'es-ES' : 'en-US', {
      style: 'percent',
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value)
  }

  /** Agendada com data no passado — estado derivado, não gravado. */
  function isLate(c) {
    return c.status === 'agendada' && c.scheduledAt !== null && new Date(c.scheduledAt).getTime() < Date.now()
  }

  // ---- Listas de campanhas ------------------------------------------------

  const bySentDesc = (a, b) =>
    new Date(b.sentAt != null ? b.sentAt : b.scheduledAt != null ? b.scheduledAt : 0).getTime() -
    new Date(a.sentAt != null ? a.sentAt : a.scheduledAt != null ? a.scheduledAt : 0).getTime()

  /** Edições publicadas — é o que o site público mostra. */
  function publishedCampaigns(list) {
    return list.filter((c) => c.status === 'enviada' && c.sentAt !== null).sort(bySentDesc)
  }

  function campaignsByStatus(list, status) {
    return list.filter((c) => c.status === status).sort(bySentDesc)
  }

  function countByStatus(list, status) {
    return list.filter((c) => c.status === status).length
  }

  function scheduledCampaigns(list) {
    return list
      .filter((c) => c.status === 'agendada')
      .sort((a, b) => new Date(a.scheduledAt || 0).getTime() - new Date(b.scheduledAt || 0).getTime())
  }

  function lateCampaigns(list) {
    return list.filter(isLate)
  }

  /** Séries usadas nas edições (para o filtro do arquivo). */
  function allSeries(list) {
    return Array.from(new Set(list.map((c) => c.series).filter(Boolean))).sort((a, b) => a.localeCompare(b))
  }

  function allCampaignTags(list) {
    const all = []
    list.forEach((c) => c.tags.forEach((t) => all.push(t)))
    return Array.from(new Set(all)).sort((a, b) => a.localeCompare(b))
  }

  /** Edições agrupadas por mês de envio, do mais recente para o mais antigo. */
  function groupByMonth(list) {
    const map = new Map()
    list.forEach((c) => {
      if (!c.sentAt) return
      const d = new Date(c.sentAt)
      const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0')
      if (!map.has(key)) map.set(key, { key, year: d.getFullYear(), month: d.getMonth(), items: [] })
      map.get(key).items.push(c)
    })
    return Array.from(map.values()).sort((a, b) => b.key.localeCompare(a.key))
  }

  /** Edições da mesma série (ou com tag em comum), fora a atual. */
  function relatedCampaigns(list, current, limit) {
    limit = limit === undefined ? 3 : limit
    const published = publishedCampaigns(list).filter((c) => c.id !== current.id)
    const score = (c) =>
      (c.series && c.series === current.series ? 10 : 0) + c.tags.filter((t) => current.tags.indexOf(t) !== -1).length
    return published
      .map((c) => ({ c, s: score(c) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, limit)
      .map((x) => x.c)
  }

  // ---- Corpo em blocos ----------------------------------------------------

  function blockWords(blocks) {
    return blocks.reduce((total, b) => {
      const text = [b.text || '', b.label || ''].concat(b.items || []).join(' ')
      return total + text.split(/\s+/).filter(Boolean).length
    }, 0)
  }

  /** Tempo de leitura da edição, a 200 palavras por minuto. */
  function readingMinutes(blocks) {
    return Math.max(1, Math.round(blockWords(blocks) / 200))
  }

  /** Primeiro parágrafo (cortado) — usado como resumo nos cartões. */
  function excerptFromBlocks(blocks, max) {
    max = max === undefined ? 160 : max
    const first = blocks.find((b) => b.type === 'paragraph' && (b.text || '').trim().length > 0)
    const text = ((first && first.text) || '').trim()
    if (text.length <= max) return text
    return text.slice(0, max).replace(/\s+\S*$/, '') + '…'
  }

  /** Todos os links clicáveis do corpo (blocos `link` e `button`). */
  function bodyLinks(blocks) {
    return blocks
      .filter((b) => (b.type === 'link' || b.type === 'button') && b.href)
      .map((b) => ({ href: b.href, label: b.label != null ? b.label : b.href }))
  }

  // ---- Assinantes ---------------------------------------------------------

  function subscribersByStatus(list, status) {
    return list.filter((s) => s.status === status)
  }

  function activeSubscribers(list) {
    return list.filter((s) => s.status === 'ativo')
  }

  function payingSubscribers(list) {
    return list.filter((s) => s.status === 'ativo' && s.plan !== 'gratis')
  }

  function countByPlan(list, plan) {
    return list.filter((s) => s.plan === plan).length
  }

  function allSubscriberTags(list) {
    const all = []
    list.forEach((s) => s.tags.forEach((t) => all.push(t)))
    return Array.from(new Set(all)).sort((a, b) => a.localeCompare(b))
  }

  /** Receita recorrente mensal: mensalidade cheia + anuidade dividida por 12. */
  function monthlyRevenue(list) {
    const price = (plan) => {
      const found = global.Data.PLANS.find((p) => p.id === plan)
      return found ? found.price : 0
    }
    return list
      .filter((s) => s.status === 'ativo')
      .reduce((total, s) => {
        if (s.plan === 'mensal') return total + price('mensal')
        if (s.plan === 'anual') return total + price('anual') / 12
        return total
      }, 0)
  }

  function startOfMonth(d) {
    return new Date(d.getFullYear(), d.getMonth(), 1, 0, 0, 0, 0)
  }

  function inSameMonth(iso, ref) {
    if (!iso) return false
    const d = new Date(iso)
    return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth()
  }

  /** Inscrições do mês corrente. */
  function joinedThisMonth(list) {
    const now = new Date()
    return list.filter((s) => inSameMonth(s.joinedAt, now)).length
  }

  /** Cancelamentos do mês corrente. */
  function canceledThisMonth(list) {
    const now = new Date()
    return list.filter((s) => inSameMonth(s.canceledAt, now)).length
  }

  /** Saldo do mês: quem entrou menos quem saiu. */
  function netGrowthThisMonth(list) {
    return joinedThisMonth(list) - canceledThisMonth(list)
  }

  /**
   * Série de crescimento dos últimos N meses — derivada das datas de inscrição
   * e de cancelamento, nunca de um total gravado.
   */
  function growthSeries(list, months, lang) {
    months = months === undefined ? 12 : months
    lang = lang || 'pt-BR'
    const locale = lang === 'pt-BR' ? 'pt-BR' : lang === 'es' ? 'es-ES' : 'en-US'
    const fmt = new Intl.DateTimeFormat(locale, { month: 'short' })
    const base = startOfMonth(new Date())
    const points = []

    for (let i = months - 1; i >= 0; i--) {
      const from = new Date(base.getFullYear(), base.getMonth() - i, 1)
      const to = new Date(base.getFullYear(), base.getMonth() - i + 1, 1)
      const novos = list.filter((s) => {
        const d = new Date(s.joinedAt)
        return d >= from && d < to
      }).length
      const cancelados = list.filter((s) => {
        if (!s.canceledAt) return false
        const d = new Date(s.canceledAt)
        return d >= from && d < to
      }).length
      const total = list.filter((s) => {
        const joined = new Date(s.joinedAt) < to
        const stillIn = !s.canceledAt || new Date(s.canceledAt) >= to
        return joined && stillIn
      }).length
      points.push({ label: fmt.format(from).replace('.', ''), novos, cancelados, total })
    }

    return points
  }

  /** Total da lista como uma série simples (para gráficos de área). */
  function totalSeries(points) {
    return points.map((p) => ({ label: p.label, value: p.total }))
  }

  /** Quem cancelou mais recentemente. */
  function recentCancellations(list, limit) {
    limit = limit === undefined ? 5 : limit
    return list
      .filter((s) => s.canceledAt !== null)
      .sort((a, b) => new Date(b.canceledAt).getTime() - new Date(a.canceledAt).getTime())
      .slice(0, limit)
  }

  /** Assinantes que mais abrem. */
  function topReaders(list, limit) {
    limit = limit === undefined ? 5 : limit
    return list.slice().sort((a, b) => b.opens - a.opens || b.clicks - a.clicks).slice(0, limit)
  }

  // ---- Segmentos: a contagem é sempre um filtro de verdade ----------------

  function daysSince(iso) {
    if (!iso) return null
    return Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  }

  /** Uma condição aplicada a um assinante. */
  function matchesCondition(sub, cond) {
    const value = cond.value.trim()
    if (!value) return true

    switch (cond.field) {
      case 'plano':
        return cond.operator === 'diferente' ? sub.plan !== value : sub.plan === value
      case 'status':
        return cond.operator === 'diferente' ? sub.status !== value : sub.status === value
      case 'origem':
        return cond.operator === 'diferente' ? sub.source !== value : sub.source === value
      case 'tags': {
        const has = sub.tags.some((t) => t.toLowerCase() === value.toLowerCase())
        return cond.operator === 'nao-contem' ? !has : has
      }
      case 'abriu': {
        const d = daysSince(sub.lastOpenAt)
        const limit = Number(value)
        if (Number.isNaN(limit)) return true
        if (cond.operator === 'nao-contem') return d === null || d > limit
        return d !== null && d <= limit
      }
      case 'inscricao': {
        const d = daysSince(sub.joinedAt)
        const limit = Number(value)
        if (cond.operator === 'ultimos-dias') {
          return !Number.isNaN(limit) && d !== null && d <= limit
        }
        const ref = new Date(value).getTime()
        if (Number.isNaN(ref)) return true
        const joined = new Date(sub.joinedAt).getTime()
        return cond.operator === 'antes-de' ? joined < ref : joined > ref
      }
      default:
        return true
    }
  }

  /** Todas as condições valem ao mesmo tempo (E). */
  function matchesSegment(sub, conditions) {
    return conditions.every((c) => matchesCondition(sub, c))
  }

  /** A lista filtrada pelo segmento — é ela que alimenta a contagem ao vivo. */
  function segmentMembers(list, conditions) {
    return list.filter((s) => matchesSegment(s, conditions))
  }

  function segmentCount(list, conditions) {
    return segmentMembers(list, conditions).length
  }

  /** Destinatários de uma campanha: o segmento dela, ou a lista ativa inteira. */
  function recipientsOf(campaign, segments, subscribers) {
    const active = activeSubscribers(subscribers)
    const segment = segmentById(segments, campaign.segmentId)
    if (!segment) return active
    return segmentMembers(active, segment.conditions)
  }

  // ---- Relatórios ---------------------------------------------------------

  function campaignPerformance(list) {
    return publishedCampaigns(list).map((campaign) => ({ campaign, rates: rates(campaign) }))
  }

  /** Média de abertura ponderada pelos envios (não é média de porcentagens). */
  function averageOpenRate(list) {
    const sent = list.filter((c) => c.status === 'enviada')
    const totalSent = sent.reduce((t, c) => t + c.sent, 0)
    const totalOpened = sent.reduce((t, c) => t + c.opened, 0)
    return ratio(totalOpened, totalSent)
  }

  function averageClickRate(list) {
    const sent = list.filter((c) => c.status === 'enviada')
    const totalSent = sent.reduce((t, c) => t + c.sent, 0)
    const totalClicked = sent.reduce((t, c) => t + c.clicked, 0)
    return ratio(totalClicked, totalSent)
  }

  function averageUnsubRate(list) {
    const sent = list.filter((c) => c.status === 'enviada')
    const totalSent = sent.reduce((t, c) => t + c.sent, 0)
    const totalUnsub = sent.reduce((t, c) => t + c.unsubscribed, 0)
    return ratio(totalUnsub, totalSent)
  }

  function hashString(s) {
    let h = 0
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0
    return h
  }

  /**
   * Cliques por link — derivados do corpo das campanhas enviadas.
   * O total de cliques da campanha é repartido entre os links dela, com peso
   * decrescente: o primeiro link do corpo recebe a maior fatia.
   */
  function linkClicks(list, limit) {
    limit = limit === undefined ? 8 : limit
    const totals = new Map()

    publishedCampaigns(list).forEach((c) => {
      const links = bodyLinks(c.blocks)
      if (links.length === 0 || c.clicked === 0) return
      const weights = links.map((_, i) => 1 / (i + 1))
      const sum = weights.reduce((a, b) => a + b, 0)
      let assigned = 0
      links.forEach((link, i) => {
        const isLast = i === links.length - 1
        const share = isLast ? c.clicked - assigned : Math.round((c.clicked * weights[i]) / sum)
        assigned += share
        const current = totals.get(link.href)
        if (current) current.clicks += share
        else totals.set(link.href, { url: link.href, label: link.label, clicks: share })
      })
    })

    return Array.from(totals.values()).sort((a, b) => b.clicks - a.clicks).slice(0, limit)
  }

  /** Desempenho por hora de envio — agrupa as campanhas enviadas pela hora. */
  function bestHours(list) {
    const map = new Map()
    list.forEach((c) => {
      if (c.status !== 'enviada' || !c.sentAt) return
      const hour = new Date(c.sentAt).getHours()
      const current = map.get(hour) || { sent: 0, opened: 0 }
      current.sent += c.sent
      current.opened += c.opened
      map.set(hour, current)
    })
    return Array.from(map.entries())
      .map((entry) => {
        const hour = entry[0]
        const v = entry[1]
        const r = ratio(v.opened, v.sent)
        return { hour, sent: v.sent, opened: v.opened, openRate: r === null ? 0 : r }
      })
      .sort((a, b) => a.hour - b.hour)
  }

  /**
   * As duas variantes do teste A/B de assunto.
   * A campanha guarda o total; a divisão entre A e B é determinística por slug,
   * então a vencedora é sempre a mesma em qualquer sessão.
   */
  function abVariants(c) {
    if (!c.subjectB || c.status !== 'enviada' || c.sent <= 0) return null

    const sentA = Math.ceil(c.sent / 2)
    const sentB = c.sent - sentA
    const share = 0.42 + (hashString(c.slug) % 17) / 100
    const openedA = Math.min(sentA, Math.round(c.opened * share))
    const openedB = Math.min(sentB, c.opened - openedA)

    const rA = ratio(openedA, sentA)
    const rB = ratio(openedB, sentB)
    const rateA = rA === null ? 0 : rA
    const rateB = rB === null ? 0 : rB

    return [
      { key: 'A', subject: c.subject, sent: sentA, opened: openedA, openRate: rateA, winner: rateA >= rateB },
      { key: 'B', subject: c.subjectB, sent: sentB, opened: openedB, openRate: rateB, winner: rateB > rateA },
    ]
  }

  /** Campanhas que rodaram teste A/B de assunto. */
  function abCampaigns(list) {
    return publishedCampaigns(list).filter((c) => c.subjectB !== null)
  }

  // ---- Automações ---------------------------------------------------------

  function automationSent(a) {
    return a.steps.reduce((t, s) => t + s.sent, 0)
  }

  function automationOpenRate(a) {
    const sent = a.steps.reduce((t, s) => t + s.sent, 0)
    const opened = a.steps.reduce((t, s) => t + s.opened, 0)
    return ratio(opened, sent)
  }

  function stepOpenRate(sent, opened) {
    return ratio(opened, sent)
  }

  /** Dia em que cada passo dispara, contado desde o gatilho. */
  function stepOffsets(a) {
    let acc = 0
    return a.steps.map((s) => {
      acc += s.waitDays
      return acc
    })
  }

  // ---- Histórico do assinante --------------------------------------------

  /**
   * Linha do tempo do assinante — montada das datas dele e das campanhas que
   * saíram depois que ele entrou.
   */
  function subscriberTimeline(sub, campaigns, limit) {
    limit = limit === undefined ? 6 : limit
    const events = [{ key: 'joined', at: sub.joinedAt }]

    if (sub.lastOpenAt) events.push({ key: 'opened', at: sub.lastOpenAt })
    if (sub.canceledAt) events.push({ key: 'canceled', at: sub.canceledAt })

    const joined = new Date(sub.joinedAt).getTime()
    const end = sub.canceledAt ? new Date(sub.canceledAt).getTime() : Date.now()
    publishedCampaigns(campaigns).forEach((c) => {
      const at = new Date(c.sentAt).getTime()
      if (at >= joined && at <= end) events.push({ key: 'campaign', at: c.sentAt, label: c.title })
    })

    return events.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime()).slice(0, limit)
  }

  // ---- Busca --------------------------------------------------------------

  function searchCampaigns(list, term) {
    const q = term.trim().toLowerCase()
    if (!q) return list
    return list.filter(
      (c) =>
        [c.title, c.subject, c.preheader, c.series || '', c.tags.join(' '), excerptFromBlocks(c.blocks, 400)]
          .join(' ')
          .toLowerCase()
          .indexOf(q) !== -1
    )
  }

  function searchSubscribers(list, term) {
    const q = term.trim().toLowerCase()
    if (!q) return list
    return list.filter((s) => [s.name, s.email, s.tags.join(' ')].join(' ').toLowerCase().indexOf(q) !== -1)
  }

  global.Query = {
    campaignById,
    campaignBySlug,
    subscriberById,
    segmentById,
    automationById,
    slugify,
    rates,
    formatRate,
    isLate,
    publishedCampaigns,
    campaignsByStatus,
    countByStatus,
    scheduledCampaigns,
    lateCampaigns,
    allSeries,
    allCampaignTags,
    groupByMonth,
    relatedCampaigns,
    blockWords,
    readingMinutes,
    excerptFromBlocks,
    bodyLinks,
    subscribersByStatus,
    activeSubscribers,
    payingSubscribers,
    countByPlan,
    allSubscriberTags,
    monthlyRevenue,
    joinedThisMonth,
    canceledThisMonth,
    netGrowthThisMonth,
    growthSeries,
    totalSeries,
    recentCancellations,
    topReaders,
    matchesCondition,
    matchesSegment,
    segmentMembers,
    segmentCount,
    recipientsOf,
    campaignPerformance,
    averageOpenRate,
    averageClickRate,
    averageUnsubRate,
    hashString,
    linkClicks,
    bestHours,
    abVariants,
    abCampaigns,
    automationSent,
    automationOpenRate,
    stepOpenRate,
    stepOffsets,
    subscriberTimeline,
    searchCampaigns,
    searchSubscribers,
  };
})(window);
