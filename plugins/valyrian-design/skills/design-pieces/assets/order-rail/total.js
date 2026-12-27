/** Adds up a ticket in whole pence or cents, so that 0.1 + 0.2 stays 0.30. */
export function total(items) {
  return (items ?? []).reduce((n, i) => n + Math.round(i.qty * i.price * 100), 0) / 100;
}
