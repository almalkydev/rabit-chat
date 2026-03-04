import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
  Index,
} from 'typeorm';
import { Conversation } from './conversation.entity';
import { Reaction } from './reaction.entity';
import { User } from '../../users/entities/user.entity';

@Entity('messages')
@Index('idx_message_channel_created', ['channelId', 'createdAt'])
@Index('idx_message_conversation_created', ['conversationId', 'createdAt'])
@Index('idx_message_sender', ['senderId'])
export class Message {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  /* ── Belongs to a conversation (DM/group) OR a channel ── */

  @Column({ nullable: true })
  conversationId?: string;

  @ManyToOne(() => Conversation, (c) => c.messages, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'conversationId' })
  conversation?: Conversation;

  @Column({ nullable: true })
  channelId?: string;

  @ManyToOne('Channel', 'messages', { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'channelId' })
  channel?: any;

  @Column()
  senderId!: string;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'senderId' })
  sender!: User;

  @Column({ type: 'text', nullable: true })
  text?: string;

  @Column({ nullable: true })
  imageUrl?: string;

  @Column({ nullable: true })
  fileName?: string;

  @Column({ nullable: true })
  fileSize?: string;

  @Column({ nullable: true })
  fileUrl?: string;

  @Column({ nullable: true })
  fileThumbnail?: string;

  /* ── Threads ── */

  @Column({ nullable: true })
  parentId?: string;

  @ManyToOne(() => Message, (m) => m.replies, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'parentId' })
  parent?: Message;

  @OneToMany(() => Message, (m) => m.parent)
  replies!: Message[];

  @Column({ type: 'integer', default: 0 })
  replyCount!: number;

  /* ── Inline reply ── */

  @Column({ nullable: true })
  replyToId?: string;

  @ManyToOne(() => Message, { nullable: true, onDelete: 'SET NULL', eager: false })
  @JoinColumn({ name: 'replyToId' })
  replyTo?: Message;

  /* ── Reactions ── */

  @OneToMany(() => Reaction, (r) => r.message, { cascade: true })
  reactions!: Reaction[];

  /* ── Editing / Deletion ── */

  @Column({ default: false })
  edited!: boolean;

  @Column({ type: 'datetime', nullable: true })
  editedAt?: Date;

  @Column({ default: false })
  deleted!: boolean;

  /* ── Pinned messages ── */

  @Column({ default: false })
  isPinned!: boolean;

  @Column({ type: 'datetime', nullable: true })
  pinnedAt?: Date;

  @Column({ nullable: true })
  pinnedById?: string;

  @ManyToOne(() => User, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'pinnedById' })
  pinnedBy?: User;

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
