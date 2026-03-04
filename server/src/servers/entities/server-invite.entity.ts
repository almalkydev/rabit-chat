import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { Server } from './server.entity';
import { User } from '../../users/entities/user.entity';

@Entity('server_invites')
export class ServerInvite {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index({ unique: true })
  @Column({ length: 12 })
  code!: string;

  @Column()
  serverId!: string;

  @ManyToOne(() => Server, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'serverId' })
  server!: Server;

  @Column()
  createdById!: string;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'createdById' })
  createdBy!: User;

  @Column({ type: 'datetime', nullable: true })
  expiresAt!: Date | null;

  @Column({ default: 0 })
  maxUses!: number;

  @Column({ default: 0 })
  uses!: number;

  @CreateDateColumn()
  createdAt!: Date;

  get isExpired(): boolean {
    if (!this.expiresAt) return false;
    return new Date() > new Date(this.expiresAt);
  }

  get isExhausted(): boolean {
    if (this.maxUses === 0) return false; // unlimited
    return this.uses >= this.maxUses;
  }
}
