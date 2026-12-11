import { pickupBoard as project, dispatchLimit as limit, deliveryCancelled as cancelled } from '../../operations.mjs';
import { planScenario as plan, taskStatus as status, decisionStatus as decision } from '../../desk_state.mjs';

export interface Location { id: string; name: string; stock: number; kind: string }
export interface Order { id: string; location: string; units: number; due: string; available: number; atRisk: boolean; shortage?: number }
export interface Quote { id: string; kind: string; source: string; destinations: string[]; capacity: number; eta: string; costPerUnit: number }
export interface Receipt { id: string; quote: string; source: string; location: string; units: number; eta: string; cost: number; status: string; decisionId?: string }
export interface Delivery { id: string; location: string; units: number; dispatch: string; eta: string; status: string; supplier: string }
export interface Scenario { name: string; start: string; days: number; product: string; supplier: string; budget: number; locations: Location[]; orders: Order[]; quotes: Quote[]; deliveries: Delivery[] }
export interface Task { id: string; type: string; location: string; receiptId?: string; orderId?: string; decisionId: string; completed?: boolean }
export interface Plan {
  id: string; revision: number; allocations: Receipt[]; orders: Order[]; coveredCount: number; totalOrders: number;
  coveredOrderIds: string[]; missedOrderIds: string[]; unitsOnTime: number; unitsAllocated: number;
  spend: number; committedSpend: number; totalSpend: number; budgetRemaining: number;
  firstFailure: { orderId: string; location: string; due: string; required: number; available: number; shortage: number } | null;
}
export interface Decision { id: string; status: string; type?: string; revision: number; policy?: string; protectedOrderId?: string; plan?: Plan }
export interface State { scenario: Scenario; revision: number; cancelled: boolean; priority: string; dispatches: Receipt[]; decisions: Decision[]; tasks: Task[] }
export interface Recovery {
  baseline: { orders: Order[]; coveredCount: number }; options: { policy: string; plan: Plan }[]; cheapest: Plan | null; protected: Plan | null;
  protection: { orderId: string; covered: boolean; reason?: string; extraBudgetNeeded?: number } | null;
  fullRescue: { feasible: boolean; minimumTotalSpend: number | null; minimumAdditionalSpend: number | null; extraBudgetNeeded: number | null; reason: string | null };
  budgetReason?: string;
}
export const pickupBoard = project as (scenario: Scenario, cancelled: boolean, receipts?: Receipt[]) => Order[];
export const dispatchLimit = limit as (scenario: Scenario, receipts: Receipt[], quote: Quote) => number;
export const deliveryCancelled = cancelled as (delivery: Delivery, scenario: Scenario, value: boolean) => boolean;
export const planScenario = plan as (scenario: Scenario, state: State) => Recovery;
export const taskStatus = status as (task: Task, state: State) => string;
export const decisionStatus = decision as (decision: Decision, state: State) => string;
export const money = (n: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);
export const date = (value: string, time = false) => new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', ...(time ? { hour: '2-digit', minute: '2-digit' } : {}), timeZone: 'Asia/Kolkata' }).format(new Date(value + (value.includes('T') ? '+05:30' : 'T00:00+05:30')));
