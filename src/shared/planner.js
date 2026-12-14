export const scenarios = [
  { id: 'washer', label: 'Washing machine', model: 'AquaWash W100', symptom: 'not-draining', issue: 'Not draining', icon: 'washer' },
  { id: 'dishwasher', label: 'Dishwasher', model: 'ClearDish D10', symptom: 'poor-cleaning', issue: 'Not cleaning well', icon: 'dishwasher' },
  { id: 'vacuum', label: 'Vacuum cleaner', model: 'DustAway V5', symptom: 'brush-stopped', issue: 'Brush has stopped', icon: 'vacuum' }
];
export const money = cents => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 }).format(cents / 100);

export function compareOptions(request, workshop, supplier) {
  if (!Number.isSafeInteger(request.budgetCents) || request.budgetCents < 0 || request.budgetCents > 1000000) return { ok: false, reason: 'Enter a budget between $0 and $10,000.' };
  if (!['any', 'New', 'Refurbished'].includes(request.condition)) return { ok: false, reason: 'Choose a valid parts preference.' };
  if (workshop.currency !== 'USD' || supplier.currency !== 'USD' || !Array.isArray(workshop.services) || !Array.isArray(supplier.parts)) return { ok: false, reason: 'The partner catalog format is not supported.' };
  const cents = value => Number.isSafeInteger(value) && value >= 0 && value <= 1000000;
  const models = value => Array.isArray(value) && value.length > 0 && value.every(m => typeof m === 'string');
  if (!Array.isArray(workshop.fulfillment) || !workshop.fulfillment.every(t => cents(t.feeCents)) ||
      !workshop.services.every(s => cents(s.laborCents) && models(s.models)) ||
      !supplier.parts.every(p => cents(p.priceCents) && models(p.models) && Number.isSafeInteger(p.stock) && p.stock >= 0)) {
    return { ok: false, reason: 'A partner catalog contains invalid pricing, stock or compatibility data.' };
  }
  const transport = workshop.fulfillment?.find(item => item.id === request.fulfillment);
  if (!transport) return { ok: false, reason: 'Choose a supported collection option.' };
  const services = workshop.services.filter(s => s.appliance === request.appliance && s.symptom === request.symptom && s.models.includes(request.model));
  const options = services.flatMap(service => supplier.parts.filter(part => part.category === service.partCategory && part.models.includes(request.model) && part.stock > 0 && (request.condition === 'any' || part.condition === request.condition)).map(part => {
    const totalCents = service.laborCents + part.priceCents + transport.feeCents;
    return { id: `${service.id}:${part.id}:${transport.id}`, service, part, transport, totalCents, withinBudget: totalCents <= request.budgetCents, remainingCents: request.budgetCents - totalCents };
  })).sort((a, b) => a.totalCents - b.totalCents);
  return { ok: true, options, request: { ...request }, reason: options.length ? '' : 'No in-stock parts match this exact model and preference. Change the preference or ask about another model.' };
}

export async function fetchCatalog(base, fetcher = fetch) {
  const response = await fetcher(new URL('catalog.json', base + '/'), { credentials: 'omit', signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`Catalog returned HTTP ${response.status}`);
  return response.json();
}
