import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User } from './entities/user.entity';
import { Server } from '../servers/entities/server.entity';
import { ServerMember } from '../servers/entities/server-member.entity';
import { Channel } from '../channels/entities/channel.entity';
import { ChannelMember } from '../channels/entities/channel-member.entity';
import { Conversation } from '../chat/entities/conversation.entity';
import { UnreadState } from '../notifications/entities/unread-state.entity';
import { Friendship } from '../friends/entities/friendship.entity';

@Module({
  imports: [TypeOrmModule.forFeature([
    User,
    Server,
    ServerMember,
    Channel,
    ChannelMember,
    Conversation,
    UnreadState,
    Friendship,
  ])],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
