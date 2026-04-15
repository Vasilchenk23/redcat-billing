import { Entity, PrimaryColumn, Column, CreateDateColumn } from 'typeorm';

@Entity('idempotency_records')
export class IdempotencyRecord {
  @PrimaryColumn()
  key: string;

  @Column({ type: 'json' })
  response: any;

  @CreateDateColumn()
  createdAt: Date;
}
