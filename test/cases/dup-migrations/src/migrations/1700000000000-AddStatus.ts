enum OrderStatus {
  New = 'new',
  Paid = 'paid',
  Shipped = 'shipped',
  Cancelled = 'cancelled',
}
export class AddStatus1700000000000 {
  async up(q: { query(s: string): Promise<void> }) {
    await q.query(`ALTER TABLE orders ADD status varchar(16) DEFAULT '${OrderStatus.New}'`);
  }
}
