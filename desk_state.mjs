import { computeRecovery } from "./recovery.mjs";
import { recordDispatch } from "./operations.mjs";

export function planScenario(scenario, state, priority = state.priority) {
  const snapshot = { ...scenario, revision: state.revision, cancelled: state.cancelled,
    dispatches: state.dispatches, protectedOrderId: priority || null };
  const initial = computeRecovery(snapshot);
  const automatic = !priority && initial.cheapest?.missedOrderIds[0];
  return automatic ? computeRecovery({ ...snapshot, protectedOrderId: automatic }) : initial;
}

export function initialState(scenario, revision = 0) {
  return { scenario, revision, cancelled: false, priority: "", dispatches: [], decisions: [], tasks: [] };
}

export class Conflict extends Error {}
const require = (condition, message) => { if (!condition) throw new Conflict(message); };
const taskId = (decision, suffix) => decision + "-" + suffix;

function createReceiptTasks(state, receipt, decisionId, manual = false) {
  const transfer = state.scenario.quotes.find(q => q.id === receipt.quote).kind === "warehouse transfer";
  if (!manual) state.tasks.push({ id: taskId(decisionId, receipt.id + "-source"),
    decisionId, receiptId: receipt.id, type: transfer ? "transfer" : "purchase", location: receipt.location });
  state.tasks.push({ id: taskId(decisionId, receipt.id + "-receive"),
    decisionId, receiptId: receipt.id, type: "receive", location: receipt.location });
}

export function taskStatus(task, state) {
  if (task.type === "call") return task.completed ? "completed" : "pending";
  const receipt = state.dispatches.find(r => r.id === task.receiptId);
  if (task.type === "receive") return receipt.status === "received" ? "completed"
    : receipt.status === "approved" ? "awaiting source action" : "ready to receive";
  return receipt.status === "approved" ? "pending" : "completed";
}

export function decisionStatus(decision, state) {
  if (decision.status === "rejected") return "rejected";
  return state.tasks.filter(task => task.decisionId === decision.id).every(task => taskStatus(task, state) === "completed")
    ? "completed" : "approved";
}

// All writes are applied to a copy under the server's SQLite write transaction.
// A proposal carries only a plan ID/policy, never authoritative price or stock.
export function applyAction(previous, action, originalScenario) {
  const state = structuredClone(previous);
  require(action && typeof action === "object", "Action required.");
  if (action.type === "approve" || action.type === "reject") {
    const duplicate = state.decisions.find(d => d.planId === action.planId && d.revision === action.revision);
    if (duplicate) {
      require(duplicate.status === (action.type === "approve" ? "approved" : "rejected"), "This proposal already has a different decision.");
      return { state, decision: duplicate, message: duplicate.id + " already recorded." };
    }
  }
  require(Number.isSafeInteger(action.revision) && action.revision === state.revision, "The scenario changed. Review the latest plan before retrying.");
  const scenario = state.scenario;
  let decision;
  let message;
  switch (action.type) {
    case "inputs": {
      require(action.priority === "" || scenario.orders.some(o => o.id === action.priority), "Invalid pickup priority.");
      require(action.etas && Object.keys(action.etas).length === scenario.quotes.length &&
        scenario.quotes.every(q => Object.hasOwn(action.etas, q.id)), "Supply an ETA for every quote.");
      const next = { ...scenario, budget: action.budget, quotes: scenario.quotes.map(q => ({ ...q, eta: action.etas[q.id] })) };
      // The same solver validates dates, exact paise and committed resources.
      planScenario(next, { ...state, revision: state.revision + 1 }, action.priority);
      state.scenario = next;
      state.priority = action.priority;
      message = "Inputs applied.";
      break;
    }
    case "toggle":
      state.cancelled = !state.cancelled;
      message = state.cancelled ? "Supplier cancellation recorded." : "Original supplier schedule restored.";
      break;
    case "approve":
    case "reject": {
      const result = planScenario(scenario, state);
      const option = result.options.find(o => o.policy === action.policy && o.plan.id === action.planId);
      require(option, "The proposed plan is no longer feasible or does not match the current calculation.");
      const plan = option.plan;
      const approved = action.type === "approve";
      const id = "D-" + (state.revision + 1);
      decision = { id, revision: state.revision, planId: plan.id, policy: option.policy,
        protectedOrderId: option.policy === "protect" ? result.protection.orderId : null,
        status: approved ? "approved" : "rejected", plan };
      state.decisions.push(decision);
      if (approved) {
        for (const [index, line] of plan.allocations.entries()) {
          const receipt = { ...line, id: id + "-R" + (index + 1), decisionId: id, status: "approved" };
          receipt.receiptId = receipt.id;
          state.dispatches.push(receipt);
          createReceiptTasks(state, receipt, id);
        }
        for (const orderId of plan.missedOrderIds) {
          const order = scenario.orders.find(o => o.id === orderId);
          state.tasks.push({ id: taskId(id, "call-" + orderId), decisionId: id,
            type: "call", orderId, location: order.location, completed: false });
        }
      }
      message = id + (approved ? " approved. Simulated staff tasks created." : " rejected. No resources reserved.");
      break;
    }
    case "manual": {
      const quote = scenario.quotes.find(q => q.id === action.quote);
      require(quote?.kind === "warehouse transfer" && scenario.locations.some(l => l.id === quote.source && l.kind === "warehouse"), "Invalid warehouse route.");
      const line = recordDispatch(scenario, state.dispatches, quote, action.location, action.units);
      const id = "M-" + (state.revision + 1);
      state.decisions.push({ id, status: "approved", type: "manual", revision: state.revision });
      const receipt = { ...line, receiptId: line.id, decisionId: id, status: "dispatched" };
      state.dispatches.push(receipt);
      createReceiptTasks(state, receipt, id, true);
      message = line.id + " recorded · " + line.units + " units to " + scenario.locations.find(l => l.id === line.location).name + ".";
      break;
    }
    case "task": {
      const task = state.tasks.find(t => t.id === action.taskId);
      require(task, "Unknown staff task.");
      if (task.type === "call") {
        require(!task.completed && action.next === "completed", "Call task has already been completed or is invalid.");
        task.completed = true;
      } else {
        const receipt = state.dispatches.find(r => r.id === task.receiptId);
        const expected = task.type === "transfer" ? "dispatched" : task.type === "purchase" ? "booked" : "received";
        const valid = task.type === "receive" ? ["booked", "dispatched"].includes(receipt.status) : receipt.status === "approved";
        require(valid && action.next === expected, "This receipt cannot advance to that status.");
        receipt.status = expected;
      }
      message = "Simulated staff action recorded.";
      break;
    }
    case "reset":
      return { state: initialState(structuredClone(originalScenario), state.revision + 1), message: "Full demo reset. New scenario ready." };
    default:
      throw new Conflict("Unknown action.");
  }
  state.revision++;
  return { state, decision, message };
}
