enum OrderStatus {
  New = 'new',
  Paid = 'paid',
  Shipped = 'shipped',
  Cancelled = 'cancelled',
}
export class BackfillStatus1710000000000 {
  async up(q: { query(s: string): Promise<void> }) {
    await q.query(`UPDATE orders SET status = '${OrderStatus.Paid}' WHERE paid_at IS NOT NULL`);
  }
}
