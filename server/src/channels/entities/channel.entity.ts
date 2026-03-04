import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToMany,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { ChannelMember } from './channel-member.entity';
import { Message } from '../../chat/entities/message.entity';
import { Server } from '../../servers/entities/server.entity';
import { Category } from './category.entity';

@Entity('channels')
export class Channel {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 80 })
  name!: string;

  @Column({ type: 'text', nullable: true })
  description?: string;

  @Column({ type: 'text', nullable: true })
  topic?: string;

  @Column({ type: 'varchar', default: 'public' })
  type!: 'public' | 'private';

  @Column({ type: 'varchar', default: 'text' })
  kind!: 'text' | 'voice';

  @Column({ default: false })
  archived!: boolean;

  @Column({ nullable: true })
  serverId?: string;

  @ManyToOne(() => Server, { nullable: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'serverId' })
  server?: Server;

  @Column({ nullable: true })
  categoryId?: string;

  @ManyToOne(() => Category, (cat) => cat.channels, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'categoryId' })
  category?: Category;

  @Column({ default: 0 })
  position!: number;

  @Column()
  createdById!: string;

  @ManyToOne(() => User, { eager: true, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'createdById' })
  createdBy!: User;

  @OneToMany(() => ChannelMember, (m) => m.channel)
  members!: ChannelMember[];

  @OneToMany(() => Message, (m) => m.channel)
  messages!: Message[];

  @CreateDateColumn()
  createdAt!: Date;

  @UpdateDateColumn()
  updatedAt!: Date;
}
