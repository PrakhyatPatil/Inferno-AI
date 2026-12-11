import { planScenario, decisionStatus } from "./desk_state.mjs";
export { planScenario };

export function explainDecision(intent, result, plan, scenario, name, money, when) {
  const full = result.fullRescue;
  if (intent === "budget") {
    if (!full.feasible) return {
      text: full.reason + " " + (full.bestPossible?.firstFailure ? "First remaining failure: " + full.bestPossible.firstFailure.orderId + "." : ""),
      orders: full.bestPossible?.firstFailure ? [full.bestPossible.firstFailure.orderId] : [],
    };
    return {
      text: "Full recovery requires " + money(full.minimumAdditionalSpend) + " in new spend (" + money(full.minimumTotalSpend) +
        " total including existing commitments). " + (full.extraBudgetNeeded ? "Increase the budget by " + money(full.extraBudgetNeeded) + "." : "The active budget is sufficient."),
      quotes: [...new Set(full.plan.allocations.map(line => line.quote))],
    };
  }
  if (intent === "protect") {
    const protection = result.protection;
    if (!protection) return { text: "All pickups are covered, or no feasible plan is available. Select a pickup to compare priorities." };
    if (!protection.covered) return {
      text: protection.reason + (protection.extraBudgetNeeded ? " Additional budget needed: " + money(protection.extraBudgetNeeded) + "." : ""),
      orders: [protection.orderId],
    };
    const alternative = result.protected;
    const cheapest = result.cheapest;
    const difference = alternative.spend - cheapest.spend;
    return {
      text: "Protecting " + protection.orderId + " keeps " + alternative.coveredCount + " of " + alternative.totalOrders +
        " pickups on time for " + money(alternative.spend) + " in new spend. " +
        (alternative.missedOrderIds.length ? "Still at risk: " + alternative.missedOrderIds.join(", ") + "." : "No pickups remain at risk.") +
        (alternative.id === cheapest.id ? " The cheapest plan already achieves this outcome." :
          difference >= 0 ? " Additional cost versus the cheapest plan: " + money(difference) + "." :
            " This plan spends " + money(-difference) + " less but prioritizes the selected pickup."),
      orders: [protection.orderId, ...alternative.missedOrderIds],
    };
  }
  const gap = plan?.firstFailure ?? result.baseline.firstFailure;
  if (!gap) return { text: "All scheduled pickups are projected on time." };
  const constraints = (plan ?? full.plan ?? full.bestPossible)?.constraints;
  const timely = scenario.quotes.some(q => q.destinations.includes(gap.location) && q.eta <= gap.due &&
    constraints?.quoteLimits.find(limit => limit.id === q.id)?.eligible);
  return {
    text: gap.orderId + " at " + name(gap.location) + " is due " + when(gap.due) + " IST. " +
      gap.required + " units are required; only " + gap.available + " are available in " +
      (plan?.firstFailure ? "the selected plan." : "the disrupted baseline.") + " Shortfall: " + gap.shortage + ". " +
      (!timely ? "No feasible arrival by deadline." : "Any rescue must fit the remaining stock, shared route capacity and budget."),
    orders: [gap.orderId],
  };
}

export function managerView(context, ui) {
  const { scenario, state, name, refresh, perform, openWorkspace } = context;
  const { el, button, panel, field, selector, when, money, badge } = ui;
  const format = value => money.format(value);
  const initial = { budget: String(scenario.budget), priority: state.priority || "",
    etas: scenario.quotes.map(q => q.eta) };
  const budget = el("input", "");
  Object.assign(budget, { id: "recovery-budget", type: "number", min: "0", step: "0.01", required: true, value: initial.budget });
  const priority = selector("protected-pickup", [{ id: "", name: "Automatic · first missed in cheapest plan" },
    ...scenario.orders.map(o => ({ id: o.id, name: o.id + " · " + name(o.location) }))], initial.priority);
  const etaInputs = scenario.quotes.map((quote, i) => {
    const input = el("input", "");
    Object.assign(input, { id: "eta-" + quote.id, type: "datetime-local", required: true, value: initial.etas[i] });
    return input;
  });
  const apply = button("Apply inputs", "primary");
  apply.id = "recovery-apply";
  apply.type = "submit";
  const notice = el("p", "input-feedback");
  notice.id = "recovery-input-feedback";
  notice.setAttribute("role", "status");
  budget.setAttribute("aria-describedby", notice.id);
  const form = el("form", "manager-inputs",
    el("div", "manager-fields", field("Recovery budget (₹, total)", budget), field("Pickup to protect", priority),
      ...etaInputs.map((input, i) => field(scenario.quotes[i].id + " estimated arrival (IST)", input))),
    el("div", "manager-actions", apply, el("small", "muted", "Apply before reviewing. Unapplied edits are discarded when changing workspace.")), notice);
  form.noValidate = true;

  const results = el("div", "manager-results");
  const review = el("div", "review-content");
  const output = el("div", "agent-answer", "Choose a question to inspect the current projection.");
  output.setAttribute("role", "status");
  const reviewButton = button("Review plan", "primary");
  reviewButton.id = "review-plan";
  const applied = () => budget.value === initial.budget && priority.value === initial.priority &&
    etaInputs.every((input, i) => input.value === initial.etas[i]);
  let decision;
  let chosen;
  let radios = [];
  const ledger = el("div", "order-ledger");
  const radioGroup = el("fieldset", "plan-options", el("legend", "", "Choose a recovery plan"));
  const summary = el("p", "recovery-summary");
  summary.id = "recovery-summary";
  const agentButtons = [
    ["why", "Why this pickup misses"],
    ["budget", "Extra budget for full recovery"],
    ["protect", "Effect of protecting an order"],
  ].map(([intent, title]) => {
    const control = button(title, "secondary");
    control.addEventListener("click", () => {
      if (!decision || !applied()) return;
      const answer = explainDecision(intent, decision, chosen, scenario, name, format, when);
      const refs = [...new Set(answer.orders || [])].map(id => reference("order-" + id, id));
      refs.push(...(answer.quotes || []).map(id => reference("eta-" + id, id)));
      output.replaceChildren(el("p", "", answer.text), ...(refs.length ? [el("div", "evidence-links", "Evidence: ", ...refs)] : []));
    });
    return control;
  });
  function reference(target, label) {
    const link = el("a", "", label);
    link.href = "#" + target;
    return link;
  }
  function clearReview() { review.replaceChildren(); }
  function updateControls() {
    const dirty = !applied();
    reviewButton.disabled = dirty || !chosen;
    for (const radio of radios) radio.disabled = dirty;
    for (const control of agentButtons) control.disabled = dirty || !decision;
    if (dirty) {
      notice.textContent = "Inputs changed. Showing last applied projection. Apply to calculate a new plan.";
      clearReview();
      output.textContent = "Apply changes before asking a question about the plan.";
    } else {
      notice.textContent = "";
      output.textContent = "Choose a question to inspect the current projection.";
    }
  }
  function showLedger() {
    clearReview();
    output.textContent = "Choose a question to inspect the selected projection.";
    const orders = chosen?.orders ?? decision?.baseline.orders ?? [];
    const headers = ["Order", "Shop", "Deadline (IST)", "Units", "Available", "Projected outcome"];
    const rows = orders.map(order => {
      const cell = (caption, text, style = "") => {
        const td = el("td", style, text);
        td.setAttribute("data-label", caption);
        return td;
      };
      const first = cell("Order", order.id, "code");
      first.id = "order-" + order.id;
      first.tabIndex = -1;
      return el("tr", "", first, cell("Shop", name(order.location)), cell("Deadline (IST)", when(order.due)),
        cell("Units", String(order.units), "number"), cell("Available", String(order.available), "number"),
        cell("Projected outcome", badge(order.atRisk ? "At risk · short " + order.shortage : "On time", order.atRisk ? "risk" : "covered")));
    });
    const head = el("thead", "", el("tr", "", ...headers.map(label => {
      const th = el("th", "", label); th.scope = "col"; return th;
    })));
    ledger.replaceChildren(orders.length ? el("table", "responsive-ledger", head, el("tbody", "", ...rows)) : el("p", "empty", "No pickup commitments."));
    updateControls();
  }
  function showDecision() {
    decision = state.decision;
    if (!decision) {
      results.replaceChildren(el("p", "input-feedback", "Plan calculation unavailable. Check inputs and apply again."));
      return;
    }
    const full = decision.fullRescue;
    summary.textContent = full.feasible
      ? "Full recovery: " + format(full.minimumTotalSpend) + " total · " + (full.extraBudgetNeeded ? format(full.extraBudgetNeeded) + " more needed" : "within budget")
      : "Full recovery unavailable · " + full.reason;
    const options = decision.options;
    const available = options.find(option => option.policy === state.policy) ?? options[0];
    chosen = available?.plan;
    const totalUnits = scenario.orders.reduce((sum, order) => sum + order.units, 0);
    if (!options.length) radioGroup.append(el("p", "empty", decision.budgetReason || "No feasible recovery plan."));
    radios = options.map(option => {
      const plan = option.plan;
      const radio = el("input", "");
      Object.assign(radio, { type: "radio", name: "recovery-plan", id: "policy-" + option.policy, value: option.policy, checked: option === available });
      radio.addEventListener("change", () => {
        if (!applied() || !radio.checked) return;
        state.policy = option.policy;
        chosen = plan;
        showLedger();
      });
      const label = option.policy === "protect" ? "Protect " + decision.protection.orderId : "Most pickups · lowest cost";
      const card = el("label", "plan-card", el("div", "card-heading", radio, el("strong", "", label)),
        el("strong", "plan-price", format(plan.spend)), el("small", "muted", "Additional recovery spend"),
        el("div", "plan-stats", el("span", "", "Projected on-time pickups"), el("strong", "", plan.coveredCount + " / " + plan.totalOrders),
          el("span", "", "Units on time"), el("strong", "", plan.unitsOnTime + " / " + totalUnits)),
        el("p", "plan-outcome " + (plan.missedOrderIds.length ? "risk" : "covered"),
          plan.missedOrderIds.length ? "Still at risk: " + plan.missedOrderIds.map(id => id + " · " + name(scenario.orders.find(o => o.id === id).location)).join(", ") : "All pickups projected on time"));
      radioGroup.append(card);
      return radio;
    });
    const reason = decision.protection?.reason ? el("p", "input-feedback", decision.protection.reason)
      : options.length === 1 ? el("p", "muted", decision.protection
        ? "Both policies produce the same pickup outcome; one option is shown."
        : "One option is sufficient because no pickup requires a separate priority.") : el("p", "");
    results.replaceChildren(summary, radioGroup, reason, el("div", "manager-actions", reviewButton,
      el("small", "muted", "Review only · no stock reserved or dispatched.")), review,
      el("section", "agent-panel", el("h3", "", "Local planning assistant"), el("div", "agent-actions", ...agentButtons), output),
      el("h3", "ledger-title", "Projected pickup ledger"), ledger);
    showLedger();
  }
  for (const control of [budget, priority, ...etaInputs]) {
    control.addEventListener("input", updateControls);
    control.addEventListener("change", updateControls);
  }
  form.addEventListener("submit", async event => {
    event.preventDefault();
    try {
      if (!budget.value.trim() || !Number.isFinite(Number(budget.value)) || Number(budget.value) < 0)
        throw new Error("Enter a nonnegative budget with up to two decimal places.");
      if (etaInputs.some(input => !input.value)) throw new Error("Enter an estimated arrival for each quote.");
      const ok = await perform({ type: "inputs", budget: Number(budget.value), priority: priority.value,
        etas: Object.fromEntries(scenario.quotes.map((q, i) => [q.id, etaInputs[i].value])) }, apply.id);
      if (!ok) notice.textContent = context.feedback.textContent + " Last valid projection retained until a successful apply.";
    } catch (error) {
      updateControls();
      notice.textContent = "Cannot apply inputs: " + error.message + " Last valid projection is retained.";
      reviewButton.disabled = true;
      clearReview();
    }
  });
  reviewButton.addEventListener("click", () => {
    if (!applied() || !chosen || chosen.revision !== state.revision) return;
    const title = el("h3", "", "Review selected plan");
    title.id = "review-heading"; title.tabIndex = -1;
    const tasks = chosen.allocations.map(a => el("li", "",
      reference("eta-" + a.quote, a.quote), " · " + name(a.source) + " → " + name(a.location) + " · " +
      a.units + " units · Estimated arrival " + when(a.eta) + " IST · " + format(a.cost)));
    const choice = chosen;
    const policy = decision.options.find(o => o.plan.id === choice.id)?.policy;
    const approve = button("Approve " + format(choice.spend) + " plan", "primary");
    approve.id = "approve-plan";
    const reject = button("Reject", "secondary");
    reject.id = "reject-plan";
    const back = button("Back", "secondary");
    back.id = "back-plan";
    const saveNotice = el("p", "input-feedback");
    // The shared desk feedback is the only live region for a server decision.
    const save = async type => {
      if (!applied() || state.revision !== choice.revision || chosen.id !== choice.id || state.busy) return;
      approve.disabled = reject.disabled = back.disabled = true;
      saveNotice.textContent = "Saving decision…";
      const ok = await perform({ type, revision: choice.revision, planId: choice.id, policy }, "decision-history");
      if (!ok) {
        approve.disabled = reject.disabled = back.disabled = false;
        saveNotice.textContent = "Retry this decision if still current.";
        if (review.contains(approve)) approve.focus();
      }
    };
    approve.addEventListener("click", () => save("approve"));
    reject.addEventListener("click", () => save("reject"));
    back.addEventListener("click", () => { clearReview(); reviewButton.focus(); });
    review.replaceChildren(title, el("p", "", format(chosen.spend) + " new spend · " + format(chosen.totalSpend) +
      " total committed if approved · " + format(chosen.budgetRemaining) + " remaining"),
      tasks.length ? el("ul", "review-lines", ...tasks) : el("p", "", "No additional orders or transfers required."),
      el("p", "", "Unresolved: " + (chosen.missedOrderIds.join(", ") || "None")),
      el("p", "", "Protected order: " + (policy === "protect" ? decision.protection.orderId :
        state.priority ? state.priority + " (priority request; lowest-cost policy selected)" : "No explicit protection")),
      el("p", "", (tasks.length * 2 + chosen.missedOrderIds.length) + " simulated tasks · " + tasks.length + " sourcing actions · " + tasks.length + " receipts · " + chosen.missedOrderIds.length + " customer calls"),
      el("p", "muted", "Simulated staff action preview. No resources reserved until approval. Estimated arrivals are not confirmed deliveries."),
      el("div", "manager-actions", approve, reject, back), saveNotice);
    title.focus();
  });
  try {
    if (state.decision?.revision !== state.revision) state.decision = planScenario(scenario, state);
    showDecision();
  } catch (error) {
    results.replaceChildren(el("p", "input-feedback", "Calculation failed: " + error.message + ". Edit inputs and apply again."));
  }
  const history = el("section", "decision-history");
  history.id = "decision-history";
  history.tabIndex = -1;
  const rows = state.decisions.filter(d => d.planId).slice().reverse().map(d => {
    const status = decisionStatus(d, state);
    const tasks = state.tasks.filter(t => t.decisionId === d.id);
    const links = ["warehouse", "purchasing", "shop"].map(role => {
      const control = button(role === "warehouse" ? "Warehouse tasks" : role === "shop" ? "Shop tasks" : "Purchasing tasks", "secondary");
      control.addEventListener("click", () => openWorkspace(role, role === "shop" ? tasks.find(t => t.type === "call")?.location ?? tasks.find(t => t.type === "receive")?.location : undefined, "staff-tasks"));
      return control;
    });
    return el("article", "decision-record", el("strong", "", d.id + " · " + status),
      el("p", "", format(d.plan.spend) + " recovery spend · " + tasks.length + " simulated tasks · " + (d.protectedOrderId || "Lowest-cost policy")),
      ...(status === "rejected" ? [] : [el("div", "manager-actions", ...links)]));
  });
  history.append(el("h3", "", "Recorded decisions"), ...(rows.length ? rows : [el("p", "muted", "No decisions recorded.")]));
  return panel("Recovery decision", form, results, history);
}
