import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DebugController } from './debug.controller';
import { DebugService } from './debug.service';
import { User } from '../users/entities/user.entity';
import { Conversation } from '../chat/entities/conversation.entity';
import { Message } from '../chat/entities/message.entity';
import { Reaction } from '../chat/entities/reaction.entity';
import { Channel } from '../channels/entities/channel.entity';
import { ChannelMember } from '../channels/entities/channel-member.entity';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Conversation, Message, Reaction, Channel, ChannelMember]),
    AuthModule,
  ],
  controllers: [DebugController],
  providers: [DebugService],
})
export class DebugModule {}
