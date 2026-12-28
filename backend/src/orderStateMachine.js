export const ORDER_STATUS = {
  PLACED: 'PLACED',
  STORE_ACCEPTED: 'STORE_ACCEPTED',
  PACKED: 'PACKED',
  OUT_FOR_DELIVERY: 'OUT_FOR_DELIVERY',
  DELIVERED: 'DELIVERED',
  CANCELLED: 'CANCELLED',
};

const VALID_TRANSITIONS = {
  PLACED: ['STORE_ACCEPTED', 'CANCELLED'],
  STORE_ACCEPTED: ['PACKED', 'CANCELLED'],
  PACKED: ['OUT_FOR_DELIVERY'],
  OUT_FOR_DELIVERY: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
};

const ROLE_ALLOWED_TRANSITIONS = {
  store: ['STORE_ACCEPTED', 'PACKED', 'CANCELLED'],
  agent: ['OUT_FOR_DELIVERY', 'DELIVERED'],
  customer: ['CANCELLED'],
};

export function canTransition(fromStatus, toStatus, role) {
  const allowedNext = VALID_TRANSITIONS[fromStatus] || [];
  if (!allowedNext.includes(toStatus)) {
    return {
      ok: false,
      reason: `Invalid transition from ${fromStatus} to ${toStatus}`,
    };
  }
  if (role) {
    const roleAllowed = ROLE_ALLOWED_TRANSITIONS[role] || [];
    if (!roleAllowed.includes(toStatus)) {
      return {
        ok: false,
        reason: `Role '${role}' cannot transition order to ${toStatus}`,
      };
    }
  }
  return { ok: true };
}
