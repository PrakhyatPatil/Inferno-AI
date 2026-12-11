// Client-side decision explanation (mirrors manager.mjs logic)

export function explainDecision(intent, result, plan, scenario, name, format, when) {
  const full = result.fullRescue;

  if (intent === 'budget') {
    if (!full.feasible) {
      return {
        text: full.reason + (full.bestPossible?.firstFailure ? ' First remaining failure: ' + full.bestPossible.firstFailure.orderId + '.' : ''),
        orders: full.bestPossible?.firstFailure ? [full.bestPossible.firstFailure.orderId] : [],
      };
    }
    return {
      text: `Full recovery requires ${format(full.minimumAdditionalSpend)} in new spend (${format(full.minimumTotalSpend)} total including existing commitments). ${full.extraBudgetNeeded ? 'Increase the budget by ' + format(full.extraBudgetNeeded) + '.' : 'The active budget is sufficient.'}`,
      quotes: [...new Set(full.plan.allocations.map(line => line.quote))],
    };
  }

  if (intent === 'protect') {
    const protection = result.protection;
    if (!protection) return { text: 'All pickups are covered, or no feasible plan is available. Select a pickup to compare priorities.' };
    if (!protection.covered) {
      return {
        text: protection.reason + (protection.extraBudgetNeeded ? ' Additional budget needed: ' + format(protection.extraBudgetNeeded) + '.' : ''),
        orders: [protection.orderId],
      };
    }
    const alternative = result.protected;
    const cheapest = result.cheapest;
    const difference = alternative.spend - cheapest.spend;
    return {
      text: `Protecting ${protection.orderId} keeps ${alternative.coveredCount} of ${alternative.totalOrders} pickups on time for ${format(alternative.spend)} in new spend. ${alternative.missedOrderIds.length ? 'Still at risk: ' + alternative.missedOrderIds.join(', ') + '.' : 'No pickups remain at risk.'} ${alternative.id === cheapest.id ? ' The cheapest plan already achieves this outcome.' : difference >= 0 ? ' Additional cost versus the cheapest plan: ' + format(difference) + '.' : ' This plan spends ' + format(-difference) + ' less but prioritizes the selected pickup.'}`,
      orders: [protection.orderId, ...alternative.missedOrderIds],
    };
  }

  const gap = plan?.firstFailure ?? result.baseline.firstFailure;
  if (!gap) return { text: 'All scheduled pickups are projected on time.' };

  const constraints = (plan ?? full.plan ?? full.bestPossible)?.constraints;
  const timely = scenario.quotes.some(q => q.destinations.includes(gap.location) && q.eta <= gap.due &&
    constraints?.quoteLimits.find(limit => limit.id === q.id)?.eligible);

  return {
    text: `${gap.orderId} at ${name(gap.location)} is due ${when(gap.due)} IST. ${gap.required} units are required; only ${gap.available} are available in ${plan?.firstFailure ? 'the selected plan.' : 'the disrupted baseline.'} Shortfall: ${gap.shortage}. ${!timely ? 'No feasible arrival by deadline.' : 'Any rescue must fit the remaining stock, shared route capacity and budget.'}`,
    orders: [gap.orderId],
  };
}