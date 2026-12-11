import {
  deliveryCancelled, pickupBoard, timelineDays, dispatchedUnits, dispatchSpend, dispatchLimit, recordDispatch,
} from "./operations.mjs";
import { managerView } from "./manager.mjs";
import { taskStatus } from "./desk_state.mjs";

export { deliveryCancelled, pickupBoard };

const timeZone = "Asia/Kolkata";
const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone });
const dateTime = new Intl.DateTimeFormat("en-GB", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone,
});
const day = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone });
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 });
const localDate = value => new Date((value.includes("T") ? value : value + "T00:00") + "+05:30");
const when = value => dateTime.format(localDate(value));

function el(tag, style, ...children) {
  const element = document.createElement(tag);
  if (style) element.className = style;
  element.append(...children);
  return element;
}

function button(label, style) {
  const control = el("button", style, label);
  control.type = "button";
  return control;
}

function panel(title, ...children) {
  return el("section", "panel", el("h2", "panel-title", title), ...children);
}

function table(headers, rows, label, style = "") {
  const head = el("thead", "", el("tr", "", ...headers.map(header => {
    const cell = el("th", "", header);
    cell.scope = "col";
    return cell;
  })));
  const grid = el("table", style, head, el("tbody", "", ...rows));
  const scroll = el("div", "table-scroll", grid);
  scroll.tabIndex = 0;
  scroll.setAttribute("role", "region");
  scroll.setAttribute("aria-label", label);
  return scroll;
}

function badge(label, tone) {
  return el("span", "status " + tone, label);
}

function pickupStatus(order) {
  return order.atRisk ? badge("Short " + (order.units - order.available), "risk") : badge("Covered", "covered");
}

function listing(items, emptyText) {
  if (!items.length) return el("p", "empty", emptyText);
  return el("ul", "ledger", ...items.map(item => el("li", "", ...item)));
}

function heading(title, info, control) {
  return el("div", "page-heading", el("div", "", el("h1", "", title), el("p", "muted", info)), ...(control ? [control] : []));
}

function selector(id, options, value) {
  const select = el("select", "", ...options.map(({ id, name }) => {
    const option = el("option", "", name);
    option.value = id;
    return option;
  }));
  select.id = id;
  select.value = value;
  return select;
}

function field(caption, control) {
  const label = el("label", "", caption);
  label.htmlFor = control.id;
  return el("div", "field", label, control);
}

function shortageTimeline(scenario, shops, board) {
  const days = timelineDays(scenario, board);
  const headers = ["Shop", ...days.map(value => {
    const stamp = localDate(value);
    return el("div", "day-label", el("span", "", day.format(stamp)), el("strong", "", date.format(stamp)));
  })];
  const rows = shops.map(shop => {
    const orders = board.filter(order => order.location === shop.id);
    const location = el("th", "location", shop.name);
    location.scope = "row";
    return el("tr", "", location, ...days.map(value => {
      const pickups = orders.filter(order => order.due.slice(0, 10) === value);
      return el("td", "day-cell", ...pickups.map(order => el("div", "slot " + (order.atRisk ? "risk" : "covered"),
        el("div", "slot-id", el("strong", "", order.id), el("time", "", order.due.slice(11, 16))),
        el("span", "", order.atRisk ? (order.units - order.available) + " units short" : order.units + " units covered"),
      )));
    }));
  });
  return panel("Shortage timeline · before proposed recovery", table(headers, rows, "Shortage timeline by shop and date", "timeline"));
}

function purchasingView(context) {
  const { scenario, state, shops, name, board, perform } = context;
  const risks = board.filter(order => order.atRisk);
  const normal = pickupBoard(scenario, false, state.dispatches);
  const first = risks.find(order => normal.find(original => original.id === order.id && !original.atRisk)) ?? risks[0];
  const toggle = button(state.cancelled ? "Reset supplier status" : "Record supplier cancellation", "primary");
  toggle.id = "supplier-toggle";
  toggle.addEventListener("click", () => perform({ type: "toggle" }, toggle.id));

  const brief = el("div", "brief", el("strong", "brief-count", String(risks.length) + " / " + board.length),
    el("div", "", el("strong", "", "pickups at risk"),
      el("p", "", first ? "First shortage · " + name(first.location) + " · " + first.id + " · " + when(first.due) +
        " · " + (first.units - first.available) + " units short" : (board.length ? "All scheduled pickups are covered." : "No pickups scheduled."))));
  brief.classList.toggle("has-risk", Boolean(first));
  if (first) {
    const blocked = scenario.deliveries.filter(delivery => delivery.location === first.location &&
      delivery.eta <= first.due && deliveryCancelled(delivery, scenario, state.cancelled));
    brief.append(el("p", "brief-detail", first.units + " required · " + first.available + " available · " +
      (blocked.length ? "Cancelled inbound " + blocked.map(delivery => delivery.id).join(", ") : "Insufficient available stock by deadline")));
  } else {
    brief.append(el("p", "brief-detail", (board.length - risks.length) + " of " + board.length + " projected on-time pickups"));
  }

  const deliveries = scenario.deliveries.map(delivery => [
    el("div", "", el("strong", "code", delivery.id), el("small", "", name(delivery.location))),
    el("div", "ledger-end", badge(deliveryCancelled(delivery, scenario, state.cancelled) ? "Cancelled" : delivery.status,
      deliveryCancelled(delivery, scenario, state.cancelled) ? "risk" : "neutral"),
      el("small", "", delivery.units + " units · " + when(delivery.eta))),
  ]);
  const quotes = scenario.quotes.map(quote => [
    el("div", "", el("strong", "", name(quote.source)), el("small", "", quote.kind + " · " + quote.id),
      el("small", "", quote.destinations.map(name).join(" / "))),
    el("div", "ledger-end", el("strong", "", money.format(quote.costPerUnit) + " / unit"),
      el("small", "", quote.capacity + " total · " + when(quote.eta))),
  ]);

  return [
    heading("Purchasing", scenario.supplier + (state.cancelled ? " · " + scenario.days + "-day dispatch pause" : " · Dispatches scheduled"), toggle),
    brief,
    managerView(context, { el, button, panel, field, selector, when, money, badge }),
    staffTasks(context, "purchase"),
    shortageTimeline(scenario, shops, board),
    el("div", "columns",
      panel("Supplier deliveries", listing(deliveries, "No supplier deliveries.")),
      panel("Recovery quotes", el("p", "panel-note", money.format(scenario.budget) + " budget · " +
        money.format(dispatchSpend(state.dispatches)) + " dispatched"),
      listing(quotes, "No quotes available."))),
  ];
}

function shopView(context) {
  const { scenario, state, shops, board, name, refresh } = context;
  const shop = shops.find(location => location.id === state.shop);
  if (!shop) return [heading("Shop pickup queue", "No shops in this scenario.")];

  const select = selector("shop-location", shops, shop.id);
  select.addEventListener("change", () => {
    state.shop = select.value;
    refresh("", select.id);
  });
  const orders = board.filter(order => order.location === shop.id);
  const risks = orders.filter(order => order.atRisk).length;
  const rows = orders.map(order => el("tr", "",
    el("td", "code", order.id), el("td", "", when(order.due)),
    el("td", "number", String(order.units)), el("td", "number", String(order.available)),
    el("td", "", pickupStatus(order)),
  ));
  const receipts = state.dispatches.filter(dispatch => dispatch.location === shop.id);
  const incoming = receipts.map(dispatch => [
    el("div", "", el("strong", "code", dispatch.id), el("small", "", name(dispatch.source))),
    el("div", "ledger-end", el("strong", "", dispatch.units + " units"), el("small", "", "ETA " + when(dispatch.eta) + " · " + dispatch.status)),
  ]);
  return [
    heading("Shop pickup queue", shop.name + " · " + shop.stock + " units at opening", el("div", "inline-field", field("Shop", select))),
    staffTasks(context, "shop", shop.id),
    panel("Simulated receipt status", el("p", "panel-note", receipts.filter(r => r.status === "received").reduce((n, r) => n + r.units, 0) + " units marked received · " +
      receipts.filter(r => r.status !== "received").reduce((n, r) => n + r.units, 0) + " units still expected. Pickup projections use each receipt's estimated ETA.")),
    panel("Pickup commitments", el("p", "panel-note", (orders.length - risks) + " covered · " + risks + " at risk"),
      rows.length ? table(["Order", "Pickup deadline", "Units needed", "Available at deadline", "Stock check"],
        rows, shop.name + " pickup commitments") : el("p", "empty", "No pickups for this shop.")),
    panel("Warehouse transfers", listing(incoming, "No manual transfers to this shop.")),
  ];
}

function warehouseView(context) {
  const { scenario, state, warehouses, name } = context;
  const spend = dispatchSpend(state.dispatches);
  const stockRows = warehouses.map(warehouse => {
    const used = dispatchedUnits(state.dispatches, "source", warehouse.id);
    return el("tr", "", el("td", "", warehouse.name), el("td", "number", String(warehouse.stock)),
      el("td", "number", String(used)), el("td", "number available", String(warehouse.stock - used)));
  });

  const quotes = scenario.quotes.filter(quote => warehouses.some(warehouse => warehouse.id === quote.source) &&
    quote.destinations.length);
  const dispatch = quotes.length
    ? dispatchForm(context, quotes)
    : el("p", "empty", "No warehouse routes available.");
  const history = state.dispatches.filter(item => warehouses.some(w => w.id === item.source)).map(item => el("tr", "", el("td", "code", item.id),
    el("td", "", name(item.source)), el("td", "", name(item.location)), el("td", "", when(item.eta)),
    el("td", "number", String(item.units)), el("td", "number", money.format(item.cost)), el("td", "", item.status)));

  return [
    heading("Warehouse dispatch", scenario.product + " · " + money.format(scenario.budget - spend) + " budget remaining"),
    staffTasks(context, "transfer"),
    el("div", "columns warehouse-columns",
      panel("Warehouse stock", table(["Warehouse", "Opening", "Committed", "Available"], stockRows, "Warehouse stock")),
      panel("Manual dispatch", dispatch)),
    panel("Dispatch log", history.length
      ? table(["Receipt", "Source", "Receiving shop", "Estimated arrival", "Units", "Cost", "Status"], history, "Dispatch log")
      : el("p", "empty", "No manual dispatches this shift.")),
  ];
}

function dispatchForm({ scenario, state, name, refresh, feedback, perform }, quotes) {
  const quote = quotes.find(item => item.id === state.quote) ?? quotes[0];
  state.quote = quote.id;
  if (!quote.destinations.includes(state.destination)) state.destination = quote.destinations[0];
  const route = selector("route", quotes.map(item => ({ id: item.id, name: name(item.source) + " · " + item.id })), quote.id);
  const destination = selector("destination", quote.destinations.map(id => ({ id, name: name(id) })), state.destination);
  route.addEventListener("change", () => {
    state.quote = route.value;
    refresh("", route.id);
  });
  destination.addEventListener("change", () => { state.destination = destination.value; });

  const limit = dispatchLimit(scenario, state.dispatches, quote);
  const units = el("input", "");
  units.id = "dispatch-units";
  units.type = "number";
  units.min = "1";
  units.max = String(limit);
  units.step = "1";
  units.required = true;
  units.disabled = limit === 0;
  const submit = button("Record dispatch", "primary");
  submit.id = "dispatch-submit";
  submit.type = "submit";
  submit.disabled = limit === 0;

  const form = el("form", "dispatch-form", el("div", "form-fields", field("Route", route),
    field("Receiving shop", destination), field("Units", units)),
  el("p", "muted", "ETA " + when(quote.eta) + " · " + money.format(quote.costPerUnit) + " / unit · " +
    (limit ? "Up to " + limit + " units" : "No units available")), submit);
  form.addEventListener("submit", async event => {
    event.preventDefault();
    try {
      recordDispatch(scenario, state.dispatches, quote, destination.value, units.valueAsNumber);
      await perform({ type: "manual", quote: quote.id, location: destination.value, units: units.valueAsNumber }, route.id);
    } catch (error) {
      feedback.textContent = error.message;
    }
  });
  return form;
}

function staffTasks({ state, name, perform }, role, location) {
  const tasks = state.tasks.filter(t => role === "shop"
    ? ["receive", "call"].includes(t.type) && t.location === location : t.type === role);
  const rows = tasks.map(task => {
    const receipt = state.dispatches.find(r => r.id === task.receiptId);
    const status = taskStatus(task, state);
    const title = task.type === "call" ? "Call customer · " + task.orderId
      : (task.type === "transfer" ? "Transfer slip" : task.type === "purchase" ? "Backup booking" : "Expected receipt") + " · " + receipt.quote;
    const detail = task.type === "call" ? "Revised pickup time pending confirmation."
      : receipt.units + " units · " + name(receipt.source) + " → " + name(receipt.location) + " · Estimated arrival " + when(receipt.eta) + " IST";
    const action = task.type === "transfer" ? ["Mark dispatched", "dispatched"]
      : task.type === "purchase" ? ["Mark booked", "booked"] : task.type === "receive" ? ["Mark received", "received"] : ["Mark call completed", "completed"];
    const control = button(action[0], "secondary");
    control.disabled = status === "completed" || status === "awaiting source action";
    control.addEventListener("click", () => perform({ type: "task", taskId: task.id, next: action[1] }, "staff-tasks"));
    return el("article", "staff-task", el("div", "", el("strong", "", title), el("p", "", detail),
      el("small", "muted", task.decisionId + " · " + (receipt?.id || task.id) + " · " + status +
        (receipt ? " · Receipt status: " + receipt.status : ""))), control);
  });
  const section = panel("Simulated staff tasks", ...(rows.length ? rows : [el("p", "empty", "No simulated tasks for this workspace.")]));
  section.id = "staff-tasks";
  section.tabIndex = -1;
  return section;
}

async function start() {
  const feedback = document.querySelector("#feedback");
  const workspace = document.querySelector("#workspace");
  const switcher = document.querySelector("#switch");
  try {
    const response = await fetch("./api/state", { cache: "no-store" });
    if (!response.ok) throw new Error("Start the durable desk server with python desk_server.py.");
    const persisted = (await response.json()).state;
    const scenario = persisted.scenario;
    const shops = scenario.locations.filter(location => location.kind === "shop");
    const warehouses = scenario.locations.filter(location => location.kind === "warehouse");
    const names = new Map(scenario.locations.map(location => [location.id, location.name]));
    const name = id => names.get(id) ?? id;
    const state = { ...persisted, shop: shops[0]?.id, policy: "cheapest", busy: false };
    const views = { purchasing: purchasingView, shop: shopView, warehouse: warehouseView };

    document.querySelector("#scenario").textContent = scenario.name;
    document.querySelector("#product").textContent = scenario.product;
    const days = timelineDays(scenario, scenario.orders);
    document.querySelector("#date-range").textContent = days.length
      ? date.format(localDate(days[0])) + " – " + date.format(localDate(days.at(-1))) : "";

    function openWorkspace(role, shop, focusId) {
      if (shop) state.shop = shop;
      switcher.value = role;
      refresh("", focusId);
    }

    function accept(next) {
      Object.assign(scenario, next.scenario);
      Object.assign(state, next, { scenario, decision: undefined, policy: "cheapest" });
    }

    async function perform(action, focusId) {
      if (state.busy) return false;
      state.busy = true;
      switcher.disabled = true;
      workspace.inert = true;
      feedback.textContent = "Saving simulated action…";
      try {
        const response = await fetch("./api/action", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ revision: state.revision, ...action }),
        });
        const reply = await response.json();
        if (!response.ok || !reply.ok) {
          if (reply.state && reply.state.revision !== state.revision) {
            accept(reply.state);
            workspace.inert = false;
            refresh(reply.error + " Latest state loaded.", "workspace");
          } else feedback.textContent = reply.error || "Save failed. Retry the action.";
          return false;
        }
        accept(reply.state);
        // A focused descendant of an inert workspace cannot receive focus.
        // Clear inert before replacing controls and restoring the intended focus.
        workspace.inert = false;
        refresh(reply.message, focusId);
        return true;
      } catch (error) {
        feedback.textContent = "Save response unavailable. Retry the same action or refresh to recover the latest state.";
        return false;
      } finally {
        state.busy = false;
        workspace.inert = false;
        switcher.disabled = false;
      }
    }

    function refresh(message = "", focusId) {
      const board = pickupBoard(scenario, state.cancelled, state.dispatches);
      const view = views[switcher.value];
      const reset = button("Reset full demo…", "secondary");
      reset.id = "full-reset";
      reset.addEventListener("click", () => {
        const confirm = button("Confirm full demo reset", "secondary");
        const cancel = button("Cancel reset", "secondary");
        confirm.addEventListener("click", () => perform({ type: "reset" }, "full-reset"));
        cancel.addEventListener("click", () => refresh("", reset.id));
        reset.parentNode.replaceChildren(el("span", "", "Clear all simulated decisions, receipts and tasks?"), confirm, cancel);
        confirm.focus();
      });
      workspace.replaceChildren(...view({ scenario, state, shops, warehouses, name, board, refresh, feedback, perform, openWorkspace }),
        el("div", "manager-actions", reset));
      feedback.textContent = message;
      if (focusId) document.getElementById(focusId)?.focus();
    }

    switcher.value = "purchasing";
    refresh();
    document.querySelector("#context").hidden = false;
    switcher.disabled = false;
    switcher.addEventListener("change", () => refresh());
  } catch (error) {
    feedback.textContent = "Durable desk unavailable. Run python desk_server.py and open the loopback address.";
    feedback.classList.add("error");
    console.error(error);
  }
}

if (typeof document !== "undefined") start();
