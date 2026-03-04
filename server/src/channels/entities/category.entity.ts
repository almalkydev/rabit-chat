import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  OneToMany,
  JoinColumn,
} from 'typeorm';
import { Server } from '../../servers/entities/server.entity';
import { Channel } from './channel.entity';

@Entity('categories')
export class Category {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ length: 80 })
  name!: string;

  @Column({ default: 0 })
  position!: number;

  @Column()
  serverId!: string;

  @ManyToOne(() => Server, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'serverId' })
  server!: Server;

  @OneToMany(() => Channel, (ch) => ch.category)
  channels!: Channel[];

  @CreateDateColumn()
  createdAt!: Date;
}
