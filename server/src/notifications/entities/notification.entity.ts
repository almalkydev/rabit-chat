import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('notifications')
export class Notification {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Index()
  @Column()
  userId!: string;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'userId' })
  user!: User;

  @Column({ type: 'varchar' })
  type!: 'message' | 'mention';

  @Column({ nullable: true })
  messageId?: string;

  @Column({ nullable: true })
  conversationId?: string;

  @Column({ nullable: true })
  channelId?: string;

  @Column({ nullable: true })
  serverId?: string;

  @Column({ type: 'text', nullable: true })
  preview?: string;

  @Column({ default: false })
  read!: boolean;

  @CreateDateColumn()
  createdAt!: Date;
}
