import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  UpdateDateColumn,
  Unique,
  CreateDateColumn,
} from 'typeorm';

@Entity('unread_states')
@Unique(['userId', 'scopeType', 'scopeId'])
export class UnreadState {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column()
  userId!: string;

  @Column({ type: 'varchar' })
  scopeType!: 'conversation' | 'channel';

  @Column()
  scopeId!: string;

  @Column({ default: 0 })
  unreadCount!: number;

  @Column({ default: false })
  muted!: boolean;

  @Column({ type: 'datetime', nullable: true })
  lastReadAt?: Date;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
